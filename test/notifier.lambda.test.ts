import { LocalDurableTestRunner } from '@aws/durable-execution-sdk-js-testing';
import {
  CodePipelineClient,
  GetPipelineExecutionCommand,
  ListTagsForResourceCommand,
  PipelineExecutionStatus,
} from '@aws-sdk/client-codepipeline';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import type { EventBridgeEvent } from 'aws-lambda';
import { mockClient } from 'aws-sdk-client-mock';
import 'aws-sdk-client-mock-jest';
import { notificationSummary } from '../src/funcs/core/notification-message';
import { handler } from '../src/funcs/notifier.lambda';

const snsMock = mockClient(SNSClient);
const codepipelineMock = mockClient(CodePipelineClient);

type CodePipelineExecutionStartedDetail = {
  'pipeline'?: string;
  'state'?: string;
  'version'?: string;
  'execution-id'?: string;
};

type CodePipelineExecutionStartedEvent = EventBridgeEvent<
  'CodePipeline Pipeline Execution State Change',
  CodePipelineExecutionStartedDetail
>;

const TOPIC_ARN = 'arn:aws:sns:us-east-1:123456789012:pipeline-events';
const PIPELINE_ARN = 'arn:aws:codepipeline:us-east-1:123456789012:my-pipeline';
const PIPELINE_NAME = 'my-pipeline';
const EXECUTION_ID = 'exec-1';
const TARGET_PIPELINE_TAGS = JSON.stringify([
  { tagKey: 'Notify', tagValues: ['true'] },
]);

const makeEvent = (
  detail: CodePipelineExecutionStartedDetail = {
    'pipeline': PIPELINE_NAME,
    'state': 'STARTED',
    'execution-id': EXECUTION_ID,
  },
  resources: string[] = [PIPELINE_ARN],
): CodePipelineExecutionStartedEvent => ({
  'version': '0',
  'id': 'event-1',
  'detail-type': 'CodePipeline Pipeline Execution State Change',
  'source': 'aws.codepipeline',
  'account': '123456789012',
  'time': '2026-01-01T00:00:00Z',
  'region': 'us-east-1',
  resources,
  detail,
});

type PublishedEmail = {
  readonly subject: string;
  readonly message: string;
};

const publishedEmails = (): PublishedEmail[] =>
  snsMock.commandCalls(PublishCommand).map((call) => {
    const subject = call.args[0].input.Subject;
    const message = call.args[0].input.Message;
    if (typeof subject !== 'string' || typeof message !== 'string') {
      throw new Error('PublishCommand Subject and Message must be strings');
    }
    return { subject, message };
  });

const expectEmail = (
  email: PublishedEmail,
  fields: {
    account: string;
    region: string;
    status: string;
    action: 'started' | 'status-changed' | 'timed-out' | 'missing-identity';
    pipeline: string;
    executionId: string;
  },
): void => {
  const title = `[${fields.account}] ${fields.pipeline} ${fields.status} ${fields.action}`;
  const lines = email.message.split('\n');
  expect(email.subject).toBe(title);
  expect(lines).toEqual([
    title,
    '',
    notificationSummary(fields),
    '',
    `🚦 Status: ${fields.status}`,
    expect.stringMatching(/^🕐 ObservedAt: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
    `🆔 ExecutionId: ${fields.executionId}`,
    `📦 Pipeline: ${fields.pipeline}`,
    `🌐 Region: ${fields.region}`,
    `👤 Account: ${fields.account}`,
  ]);
};

const expectPublishedToTopic = (times: number): void => {
  expect(snsMock).toHaveReceivedCommandTimes(PublishCommand, times);
  expect(snsMock).toHaveReceivedCommandWith(PublishCommand, {
    TopicArn: TOPIC_ARN,
  });
};

const expectPipelineLookup = (): void => {
  expect(codepipelineMock).toHaveReceivedCommandWith(ListTagsForResourceCommand, {
    resourceArn: PIPELINE_ARN,
  });
  expect(codepipelineMock).toHaveReceivedCommandWith(GetPipelineExecutionCommand, {
    pipelineName: PIPELINE_NAME,
    pipelineExecutionId: EXECUTION_ID,
  });
};

const NOTIFIER_FAILED_EVENT = 'PipelineExecutionNotifierFailed';

let runner: LocalDurableTestRunner;
let errorLog: jest.SpiedFunction<typeof console.error>;

const runHandler = (event: CodePipelineExecutionStartedEvent) => runner.run({ payload: event });

const failureLogLines = (): string[] => errorLog.mock.calls.map((call) => String(call[0]));

const expectNoThrownFailureLog = (): void => {
  expect(failureLogLines().some((line) => line.includes(NOTIFIER_FAILED_EVENT))).toBe(false);
};

const expectSucceeded = (execution: Awaited<ReturnType<typeof runHandler>>): void => {
  expect(execution.getStatus()).toBe('SUCCEEDED');
  expect(execution.getResult()).toBeUndefined();
  expectNoThrownFailureLog();
};

describe('notifier.lambda handler', () => {
  beforeAll(async () => {
    await LocalDurableTestRunner.setupTestEnvironment({
      skipTime: true,
    });
    runner = new LocalDurableTestRunner({
      handlerFunction: handler,
    });
  });

  afterAll(async () => {
    await LocalDurableTestRunner.teardownTestEnvironment();
  });

  beforeEach(() => {
    runner.reset();
    errorLog = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    snsMock.reset();
    codepipelineMock.reset();
    snsMock.on(PublishCommand).resolves({});
    codepipelineMock.on(ListTagsForResourceCommand).resolves({
      tags: [{ key: 'Notify', value: 'true' }],
    });
    process.env.SNS_TOPIC_ARN = TOPIC_ARN;
    process.env.WAIT_INTERVAL_SECONDS = '1';
    process.env.MAX_WAIT_MINUTES = '1';
    process.env.TARGET_PIPELINE_TAGS = TARGET_PIPELINE_TAGS;
  });

  afterEach(() => {
    errorLog.mockRestore();
    delete process.env.SNS_TOPIC_ARN;
    delete process.env.WAIT_INTERVAL_SECONDS;
    delete process.env.MAX_WAIT_MINUTES;
    delete process.env.TARGET_PIPELINE_TAGS;
    delete process.env.TARGET_PIPELINE_ARNS;
  });

  it.each([
    {
      name: 'empty detail',
      detail: {},
    },
    {
      name: 'missing execution-id',
      detail: { pipeline: PIPELINE_NAME, state: 'STARTED' },
    },
    {
      name: 'missing pipeline',
      detail: { 'state': 'STARTED', 'execution-id': EXECUTION_ID },
    },
  ])('publishes a missing-identity email when $name', async ({ detail }) => {
    const execution = await runHandler(makeEvent(detail));

    expectSucceeded(execution);
    expect(codepipelineMock).not.toHaveReceivedCommand(ListTagsForResourceCommand);
    expect(codepipelineMock).not.toHaveReceivedCommand(GetPipelineExecutionCommand);
    expectPublishedToTopic(1);
    expectEmail(publishedEmails()[0], {
      account: '123456789012',
      region: 'us-east-1',
      status: detail.state ?? '',
      action: 'missing-identity',
      pipeline: detail.pipeline ?? '',
      executionId: detail['execution-id'] ?? '',
    });
  });

  it('ignores executions when the pipeline ARN is not allowlisted', async () => {
    process.env.TARGET_PIPELINE_ARNS = JSON.stringify([
      'arn:aws:codepipeline:us-east-1:123456789012:other-pipeline',
    ]);

    const execution = await runHandler(makeEvent());

    expectSucceeded(execution);
    expect(codepipelineMock).not.toHaveReceivedCommand(ListTagsForResourceCommand);
    expect(codepipelineMock).not.toHaveReceivedCommand(GetPipelineExecutionCommand);
    expect(snsMock).not.toHaveReceivedCommand(PublishCommand);
  });

  it('looks up tags when the pipeline ARN is allowlisted', async () => {
    process.env.TARGET_PIPELINE_ARNS = JSON.stringify([PIPELINE_ARN]);
    codepipelineMock.on(GetPipelineExecutionCommand).resolvesOnce({
      pipelineExecution: { status: 'Succeeded' },
    });

    const execution = await runHandler(makeEvent());

    expectSucceeded(execution);
    expect(codepipelineMock).toHaveReceivedCommandTimes(ListTagsForResourceCommand, 1);
    expect(codepipelineMock).toHaveReceivedCommandTimes(GetPipelineExecutionCommand, 1);
    expectPipelineLookup();
  });

  it('ignores executions when pipeline tags do not match', async () => {
    codepipelineMock.on(ListTagsForResourceCommand).resolvesOnce({
      tags: [{ key: 'Notify', value: 'false' }],
    });

    const execution = await runHandler(makeEvent());

    expectSucceeded(execution);
    expect(codepipelineMock).toHaveReceivedCommandTimes(ListTagsForResourceCommand, 1);
    expect(codepipelineMock).toHaveReceivedCommandWith(ListTagsForResourceCommand, {
      resourceArn: PIPELINE_ARN,
    });
    expect(codepipelineMock).not.toHaveReceivedCommand(GetPipelineExecutionCommand);
    expect(snsMock).not.toHaveReceivedCommand(PublishCommand);
  });

  it('looks up tags with the EventBridge resource ARN', async () => {
    codepipelineMock.on(GetPipelineExecutionCommand).resolvesOnce({
      pipelineExecution: { status: 'Succeeded' },
    });

    const execution = await runHandler(makeEvent());

    expectSucceeded(execution);
    expect(codepipelineMock).toHaveReceivedCommandWith(ListTagsForResourceCommand, {
      resourceArn: PIPELINE_ARN,
    });
  });

  it('falls back to a constructed pipeline ARN when resources are empty', async () => {
    codepipelineMock.on(GetPipelineExecutionCommand).resolvesOnce({
      pipelineExecution: { status: 'Succeeded' },
    });

    const execution = await runHandler(makeEvent(undefined, []));

    expectSucceeded(execution);
    expect(codepipelineMock).toHaveReceivedCommandWith(ListTagsForResourceCommand, {
      resourceArn: PIPELINE_ARN,
    });
  });

  it('fails when the pipeline ARN cannot be resolved', async () => {
    const event = makeEvent(undefined, []);
    const execution = await runHandler({
      ...event,
      region: '',
      account: '',
    });

    expect(execution.getStatus()).toBe('FAILED');
    expect(execution.getError().errorMessage).toContain(
      `Unable to resolve pipeline ARN for ${PIPELINE_NAME}: region is , account is , resources are [], `
      + 'expected an EventBridge pipeline ARN or both region and account.',
    );
    const failureLog = failureLogLines().find((line) => line.includes(NOTIFIER_FAILED_EVENT));
    expect(failureLog).toEqual(expect.stringContaining(PIPELINE_NAME));
    expect(failureLog).toEqual(expect.stringContaining(EXECUTION_ID));
    expect(failureLog).toEqual(expect.not.stringContaining(TOPIC_ARN));
    expect(codepipelineMock).not.toHaveReceivedCommand(ListTagsForResourceCommand);
    expect(codepipelineMock).not.toHaveReceivedCommand(GetPipelineExecutionCommand);
    expect(snsMock).not.toHaveReceivedCommand(PublishCommand);
  });

  it.each([
    { status: 'Succeeded', observedState: 'SUCCEEDED' },
    { status: 'Failed', observedState: 'FAILED' },
    { status: 'Stopped', observedState: 'STOPPED' },
    { status: 'Superseded', observedState: 'SUPERSEDED' },
  ])('stops waiting when status becomes $status', async ({ status, observedState }) => {
    codepipelineMock.on(GetPipelineExecutionCommand).resolvesOnce({
      pipelineExecution: { status: status as unknown as PipelineExecutionStatus },
    });

    const execution = await runHandler(makeEvent());

    expectSucceeded(execution);
    expect(codepipelineMock).toHaveReceivedCommandTimes(GetPipelineExecutionCommand, 1);
    expectPipelineLookup();
    expectPublishedToTopic(2);
    const emails = publishedEmails();
    expectEmail(emails[0], {
      account: '123456789012',
      region: 'us-east-1',
      status: 'STARTED',
      action: 'started',
      pipeline: PIPELINE_NAME,
      executionId: EXECUTION_ID,
    });
    expectEmail(emails[1], {
      account: '123456789012',
      region: 'us-east-1',
      status: observedState,
      action: 'status-changed',
      pipeline: PIPELINE_NAME,
      executionId: EXECUTION_ID,
    });
    expect(emails.some((email) => email.subject.endsWith(' timed-out'))).toBe(false);
    const history = JSON.stringify(execution.getHistoryEvents());
    expect(history).toContain(PIPELINE_NAME);
    expect(history).toContain(EXECUTION_ID);
    expect(history).not.toContain(TOPIC_ARN);
    expect(execution.getOperations().map((operation) => operation.getName())).toEqual([
      'resolve-target-pipeline',
      'publish-started',
      'get-status-0',
      'publish-status-0',
    ]);
  });

  it('publishes status transitions until a terminal state', async () => {
    codepipelineMock
      .on(GetPipelineExecutionCommand)
      .resolvesOnce({ pipelineExecution: { status: 'InProgress' } })
      .resolvesOnce({ pipelineExecution: { status: 'InProgress' } })
      .resolvesOnce({ pipelineExecution: { status: 'Succeeded' } });

    const execution = await runHandler(makeEvent());

    expectSucceeded(execution);
    expect(codepipelineMock).toHaveReceivedCommandTimes(GetPipelineExecutionCommand, 3);
    expectPipelineLookup();
    expectPublishedToTopic(3);
    const emails = publishedEmails();
    expect(emails.map((email) => email.subject)).toEqual([
      `[123456789012] ${PIPELINE_NAME} STARTED started`,
      `[123456789012] ${PIPELINE_NAME} INPROGRESS status-changed`,
      `[123456789012] ${PIPELINE_NAME} SUCCEEDED status-changed`,
    ]);
  });

  it('publishes a timeout note when the wait attempt budget elapses', async () => {
    process.env.WAIT_INTERVAL_SECONDS = '30';
    process.env.MAX_WAIT_MINUTES = '1';
    codepipelineMock.on(GetPipelineExecutionCommand).resolves({
      pipelineExecution: { status: 'InProgress' },
    });

    const execution = await runHandler(makeEvent());

    expectSucceeded(execution);
    expect(errorLog).toHaveBeenCalledWith(expect.stringContaining('PipelineExecutionWaitTimedOut'));
    expect(codepipelineMock).toHaveReceivedCommandTimes(GetPipelineExecutionCommand, 2);
    expectPipelineLookup();
    const emails = publishedEmails();
    expectPublishedToTopic(emails.length);
    expect(emails[0].subject).toBe(`[123456789012] ${PIPELINE_NAME} STARTED started`);
    expect(emails[1].subject).toBe(`[123456789012] ${PIPELINE_NAME} INPROGRESS status-changed`);
    expect(emails[emails.length - 1].subject).toBe(`[123456789012] ${PIPELINE_NAME} INPROGRESS timed-out`);
  });

  it('defaults observedState to STARTED when detail.state is absent', async () => {
    codepipelineMock.on(GetPipelineExecutionCommand).resolvesOnce({
      pipelineExecution: { status: 'Succeeded' },
    });

    const execution = await runHandler(makeEvent({
      'pipeline': PIPELINE_NAME,
      'execution-id': EXECUTION_ID,
    }));

    expectSucceeded(execution);
    expectPublishedToTopic(2);
    expect(publishedEmails()[0].subject).toBe(`[123456789012] ${PIPELINE_NAME} STARTED started`);
  });

  it.each([
    { waitIntervalSeconds: '0', maxWaitMinutes: '0' },
    { waitIntervalSeconds: '-1', maxWaitMinutes: '-5' },
  ])('falls back to default wait settings when env values are $waitIntervalSeconds / $maxWaitMinutes', async ({
    waitIntervalSeconds,
    maxWaitMinutes,
  }) => {
    process.env.WAIT_INTERVAL_SECONDS = waitIntervalSeconds;
    process.env.MAX_WAIT_MINUTES = maxWaitMinutes;
    codepipelineMock.on(GetPipelineExecutionCommand).resolvesOnce({
      pipelineExecution: { status: 'Succeeded' },
    });

    const execution = await runHandler(makeEvent());

    expectSucceeded(execution);
    expect(codepipelineMock).toHaveReceivedCommandTimes(GetPipelineExecutionCommand, 1);
    expectPipelineLookup();
    expectPublishedToTopic(2);
  });
});
