import { withDurableExecution, type DurableContext } from '@aws/durable-execution-sdk-js';
import { CodePipelineClient, GetPipelineExecutionCommand, ListTagsForResourceCommand } from '@aws-sdk/client-codepipeline';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import type { EventBridgeEvent } from 'aws-lambda';
import { StrictEnvResolver, StrictEnvType } from 'strict-env-resolver';
import {
  notificationBody,
  notificationSubject,
  type NotificationAction,
  type NotificationContent,
} from './core/notification-message';
import {
  hasMoreWaitAttempts,
  isTerminalExecutionStatus,
  normalizeExecutionStatus,
  resolveMaxAttempts,
  resolvePipelineExecutionIdentity,
} from './core/notifier-predicates';
import {
  isAllowedPipelineArn,
  matchesTargetPipelineTags,
  parseAllowedPipelineArns,
  parseTargetPipelineTags,
  resolvePipelineArn,
  toPipelineTagMap,
} from './core/target-pipeline-predicates';
import {
  DEFAULT_MAX_WAIT_MINUTES,
  DEFAULT_WAIT_INTERVAL_SECONDS,
  ENV_MAX_WAIT_MINUTES,
  ENV_SNS_TOPIC_ARN,
  ENV_TARGET_PIPELINE_ARNS,
  ENV_TARGET_PIPELINE_TAGS,
  ENV_WAIT_INTERVAL_SECONDS,
  NOTIFICATION_ACTION,
  PIPELINE_EXECUTION_NOTIFIER_FAILED_EVENT,
  PIPELINE_EXECUTION_WAIT_TIMED_OUT_EVENT,
} from '../settings/consts';

/**
 * EventBridge detail payload for CodePipeline execution state-change events.
 */
type CodePipelineExecutionStartedDetail = {
  'pipeline'?: string;
  'state'?: string;
  'version'?: string;
  'execution-id'?: string;
};

/**
 * EventBridge event for CodePipeline execution state-change notifications.
 */
type CodePipelineExecutionStartedEvent = EventBridgeEvent<
  'CodePipeline Pipeline Execution State Change',
  CodePipelineExecutionStartedDetail
>;

/**
 * Execution identity returned from a notification step.
 * The topic ARN stays out of this object so durable history does not store the notification destination.
 */
type NotificationCheckpoint = {
  readonly pipeline: string;
  readonly executionId: string;
  readonly status: string;
  readonly action: NotificationAction;
};

/**
 * Per-attempt HTTP limits. The handler does not add its own retry loop.
 */
const sdkHttpHandler = (): NodeHttpHandler => new NodeHttpHandler({
  connectionTimeout: 5_000,
  requestTimeout: 30_000,
});

/**
 * SNS client used to publish notifications.
 * Region comes from the Lambda environment.
 */
const sns = new SNSClient({
  requestHandler: sdkHttpHandler(),
});

/**
 * CodePipeline client used to wait for execution state changes.
 * Region comes from the Lambda environment.
 */
const codepipeline = new CodePipelineClient({
  requestHandler: sdkHttpHandler(),
});

/**
 * Reads a required environment variable.
 */
const mustEnv = (name: string): string => StrictEnvResolver.resolve(name, StrictEnvType.String, { trim: true });

/**
 * Builds a notification with the time it is sent.
 */
const notificationContent = (
  content: Omit<NotificationContent, 'observedAt'>,
): NotificationContent => ({
  ...content,
  observedAt: new Date().toISOString(),
});

/**
 * Publishes one email to the SNS topic.
 * Step names that call this stay `publish-*` so an in-flight execution can replay.
 *
 * @param topicArn SNS topic ARN
 * @param content email fields
 * @returns execution identity stored in the durable checkpoint
 */
const publishNotification = async (
  topicArn: string,
  content: NotificationContent,
): Promise<NotificationCheckpoint> => {
  await sns.send(new PublishCommand({
    TopicArn: topicArn,
    Subject: notificationSubject(content),
    Message: notificationBody(content),
  }));
  return {
    pipeline: content.pipeline,
    executionId: content.executionId,
    status: content.status,
    action: content.action,
  };
};

/**
 * Waits on a CodePipeline execution with durable steps/waits and publishes SNS on status changes.
 */
const waitPipelineExecution = async (params: {
  durable: DurableContext;
  topicArn: string;
  pipelineName: string;
  executionId: string;
  waitIntervalSeconds: number;
  maxWaitMinutes: number;
  startEvent: CodePipelineExecutionStartedEvent;
}): Promise<void> => {
  const {
    durable,
    topicArn,
    pipelineName,
    executionId,
    waitIntervalSeconds,
    maxWaitMinutes,
    startEvent,
  } = params;

  const maxAttempts = resolveMaxAttempts(waitIntervalSeconds, maxWaitMinutes);
  let lastStatus: string | undefined;

  await durable.step('publish-started', async () => {
    return publishNotification(topicArn, notificationContent({
      account: startEvent.account,
      region: startEvent.region,
      status: startEvent.detail?.state ?? 'STARTED',
      action: NOTIFICATION_ACTION.STARTED,
      pipeline: pipelineName,
      executionId,
    }));
  });

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const status = await durable.step(`get-status-${attempt}`, async () => {
      const res = await codepipeline.send(new GetPipelineExecutionCommand({
        pipelineName,
        pipelineExecutionId: executionId,
      }));
      return normalizeExecutionStatus(res.pipelineExecution?.status);
    });

    if (status !== lastStatus) {
      lastStatus = status;
      await durable.step(`publish-status-${attempt}`, async () => {
        return publishNotification(topicArn, notificationContent({
          account: startEvent.account,
          region: startEvent.region,
          status,
          action: NOTIFICATION_ACTION.STATUS_CHANGED,
          pipeline: pipelineName,
          executionId,
        }));
      });
    }

    if (isTerminalExecutionStatus(status)) {
      return;
    }

    if (!hasMoreWaitAttempts(attempt, maxAttempts)) {
      await durable.step('publish-timeout', async () => {
        // Lambda Errors stays at zero because the invocation still completes after the timeout email.
        console.error(JSON.stringify({
          level: 'ERROR',
          event: PIPELINE_EXECUTION_WAIT_TIMED_OUT_EVENT,
          pipelineName,
          executionId,
          observedState: status,
        }));
        return publishNotification(topicArn, notificationContent({
          account: startEvent.account,
          region: startEvent.region,
          status,
          action: NOTIFICATION_ACTION.TIMED_OUT,
          pipeline: pipelineName,
          executionId,
        }));
      });
      return;
    }

    await durable.wait(`wait-${attempt}`, { seconds: waitIntervalSeconds });
  }
};

/**
 * Returns whether the pipeline in the event matches the configured tag filters.
 *
 * @param event EventBridge STARTED event
 * @param pipelineName pipeline name from the event detail
 * @returns true when the pipeline should be notified
 */
const isTargetPipelineEvent = async (
  event: CodePipelineExecutionStartedEvent,
  pipelineName: string,
): Promise<boolean> => {
  const tagFilters = parseTargetPipelineTags(mustEnv(ENV_TARGET_PIPELINE_TAGS));
  const pipelineArn = resolvePipelineArn(
    event.resources,
    event.region,
    event.account,
    pipelineName,
  );
  if (!pipelineArn) {
    const resources = String(JSON.stringify(event.resources));
    throw new Error(
      `Unable to resolve pipeline ARN for ${pipelineName}: region is ${event.region}, account is ${event.account}, `
      + `resources are ${resources}, expected an EventBridge pipeline ARN or both region and account.`,
    );
  }

  const targetPipelineArnsRaw = StrictEnvResolver.resolve(ENV_TARGET_PIPELINE_ARNS, StrictEnvType.String, {
    default: '',
    trim: true,
  });
  const allowedArns = parseAllowedPipelineArns(
    targetPipelineArnsRaw === '' ? undefined : targetPipelineArnsRaw,
  );
  if (!isAllowedPipelineArn(pipelineArn, allowedArns)) {
    return false;
  }

  const listed = await codepipeline.send(new ListTagsForResourceCommand({
    resourceArn: pipelineArn,
  }));

  return matchesTargetPipelineTags(toPipelineTagMap(listed.tags), tagFilters);
};

/**
 * Durable handler triggered by EventBridge when a pipeline execution transitions to STARTED.
 * It ignores pipelines that do not match `TARGET_PIPELINE_TAGS` (and optional `TARGET_PIPELINE_ARNS`),
 * then waits for a terminal state with durable waits between GetPipelineExecution calls.
 */
const handleEvent = async (
  event: CodePipelineExecutionStartedEvent,
  durable: DurableContext,
): Promise<void> => {
  try {
    await notifyPipelineExecution(event, durable);
  } catch (error) {
    const identity = resolvePipelineExecutionIdentity(
      event.detail?.pipeline,
      event.detail?.['execution-id'],
    );
    console.error(JSON.stringify({
      event: PIPELINE_EXECUTION_NOTIFIER_FAILED_EVENT,
      pipelineName: identity?.pipelineName,
      executionId: identity?.executionId,
      message: (error as Error).message,
    }));
    throw error;
  }
};

/**
 * Notifies one pipeline execution. Thrown failures are logged by {@link handleEvent}.
 */
const notifyPipelineExecution = async (
  event: CodePipelineExecutionStartedEvent,
  durable: DurableContext,
): Promise<void> => {
  const topicArn = mustEnv(ENV_SNS_TOPIC_ARN);
  const identity = resolvePipelineExecutionIdentity(
    event.detail?.pipeline,
    event.detail?.['execution-id'],
  );

  if (!identity) {
    await durable.step('publish-missing-identity', async () => {
      return publishNotification(topicArn, notificationContent({
        account: event.account,
        region: event.region,
        status: event.detail?.state ?? '',
        action: NOTIFICATION_ACTION.MISSING_IDENTITY,
        pipeline: event.detail?.pipeline ?? '',
        executionId: event.detail?.['execution-id'] ?? '',
      }));
    });
    return;
  }

  const isTarget = await durable.step('resolve-target-pipeline', async () => {
    return isTargetPipelineEvent(event, identity.pipelineName);
  });
  if (!isTarget) {
    return;
  }

  const waitIntervalSecondsRaw = StrictEnvResolver.resolve(ENV_WAIT_INTERVAL_SECONDS, StrictEnvType.Number, {
    default: DEFAULT_WAIT_INTERVAL_SECONDS,
  });
  const maxWaitMinutesRaw = StrictEnvResolver.resolve(ENV_MAX_WAIT_MINUTES, StrictEnvType.Number, {
    default: DEFAULT_MAX_WAIT_MINUTES,
  });

  await waitPipelineExecution({
    durable,
    topicArn,
    pipelineName: identity.pipelineName,
    executionId: identity.executionId,
    waitIntervalSeconds: waitIntervalSecondsRaw > 0 ? waitIntervalSecondsRaw : DEFAULT_WAIT_INTERVAL_SECONDS,
    maxWaitMinutes: maxWaitMinutesRaw > 0 ? maxWaitMinutesRaw : DEFAULT_MAX_WAIT_MINUTES,
    startEvent: event,
  });
};

/**
 * Lambda entrypoint wrapped for durable execution.
 */
export const handler = withDurableExecution(handleEvent);
