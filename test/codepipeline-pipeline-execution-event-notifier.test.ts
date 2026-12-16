import { App, Duration, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { Topic } from 'aws-cdk-lib/aws-sns';
import { CodePipelinePipelineExecutionEventNotifier, type CodePipelinePipelineExecutionEventNotifierProps } from '../src';
import { expectDurableNotifierWiring } from './expect-durable-notifier-wiring';

const defaultTargetPipeline = {
  tags: [
    {
      tagKey: 'Notify',
      tagValues: ['true'],
    },
  ],
};

describe('CodePipelinePipelineExecutionEventNotifier', () => {
  it('uses defaults when optional props are omitted', () => {
    const stack = new Stack(new App(), 'Defaults');
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
    });

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::SNS::Topic', 1);
    expectDurableNotifierWiring(template);
    template.hasResourceProperties('AWS::Lambda::Function', {
      Timeout: 300,
      DurableConfig: {
        ExecutionTimeout: 840,
        RetentionPeriodInDays: 14,
      },
      Environment: {
        Variables: Match.objectLike({
          WAIT_INTERVAL_SECONDS: '10',
          MAX_WAIT_MINUTES: '14',
          TARGET_PIPELINE_TAGS: JSON.stringify(defaultTargetPipeline.tags),
        }),
      },
    });
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: Match.objectLike({
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: [
              'codepipeline:GetPipelineExecution',
              'codepipeline:ListTagsForResource',
            ],
            Effect: 'Allow',
            Resource: {
              'Fn::Join': [
                '',
                [
                  'arn:',
                  { Ref: 'AWS::Partition' },
                  ':codepipeline:',
                  { Ref: 'AWS::Region' },
                  ':',
                  { Ref: 'AWS::AccountId' },
                  ':*',
                ],
              ],
            },
          }),
        ]),
      }),
    });
    template.hasResourceProperties('AWS::Events::Rule', {
      EventPattern: {
        'source': ['aws.codepipeline'],
        'detail-type': ['CodePipeline Pipeline Execution State Change'],
        'detail': {
          state: ['STARTED'],
        },
      },
    });
  });

  it('reuses an existing topic and applies custom props', () => {
    const stack = new Stack(new App(), 'Custom');
    const topic = new Topic(stack, 'ExistingTopic');

    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      topic,
      waitInterval: Duration.seconds(30),
      maxWaitDuration: Duration.minutes(10),
      timeout: Duration.minutes(12),
      durableRetentionPeriod: Duration.days(7),
      targetPipeline: {
        tags: [
          {
            tagKey: 'Team',
            tagValues: ['platform', 'infra'],
          },
        ],
      },
      eventPattern: {
        source: ['aws.codepipeline'],
        detailType: ['CodePipeline Pipeline Execution State Change'],
        detail: {
          state: ['STARTED'],
          pipeline: ['my-pipeline'],
        },
      },
    });

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::SNS::Topic', 1);
    expectDurableNotifierWiring(template);
    template.hasResourceProperties('AWS::Lambda::Function', {
      Timeout: 720,
      DurableConfig: {
        ExecutionTimeout: 600,
        RetentionPeriodInDays: 7,
      },
      Environment: {
        Variables: Match.objectLike({
          WAIT_INTERVAL_SECONDS: '30',
          MAX_WAIT_MINUTES: '10',
          TARGET_PIPELINE_TAGS: JSON.stringify([
            { tagKey: 'Team', tagValues: ['platform', 'infra'] },
          ]),
        }),
      },
    });
    template.hasResourceProperties('AWS::Events::Rule', {
      EventPattern: {
        'source': ['aws.codepipeline'],
        'detail-type': ['CodePipeline Pipeline Execution State Change'],
        'detail': {
          state: ['STARTED'],
          pipeline: ['my-pipeline'],
        },
      },
    });
  });

  it('scopes IAM and Lambda allowlist to targetPipeline.arns', () => {
    const stack = new Stack(new App(), 'Arns');
    const pipelineArns = [
      'arn:aws:codepipeline:us-east-1:123456789012:my-pipeline',
      'arn:aws:codepipeline:us-east-1:123456789012:other-pipeline',
    ];

    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: {
        tags: defaultTargetPipeline.tags,
        arns: pipelineArns,
      },
    });

    const template = Template.fromStack(stack);
    template.hasResourceProperties('AWS::Lambda::Function', {
      Environment: {
        Variables: Match.objectLike({
          TARGET_PIPELINE_ARNS: JSON.stringify(pipelineArns),
        }),
      },
    });
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: Match.objectLike({
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: [
              'codepipeline:GetPipelineExecution',
              'codepipeline:ListTagsForResource',
            ],
            Effect: 'Allow',
            Resource: pipelineArns,
          }),
        ]),
      }),
    });
  });

  it('rejects an empty tag list', () => {
    const stack = new Stack(new App(), 'Invalid');

    expect(() => new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: { tags: [] },
    })).toThrow('targetPipeline.tags must contain at least one value.');
  });

  it.each([
    {
      name: 'blank tagKey',
      tags: [{ tagKey: '', tagValues: ['true'] }],
      message: 'targetPipeline.tags[0].tagKey must be a non-blank string.',
    },
    {
      name: 'empty tagValues',
      tags: [{ tagKey: 'Notify', tagValues: [] }],
      message: 'targetPipeline.tags[0].tagValues must contain at least one value.',
    },
    {
      name: 'blank tag value',
      tags: [{ tagKey: 'Notify', tagValues: [''] }],
      message: 'targetPipeline.tags[0].tagValues must not contain blank strings.',
    },
  ])('rejects $name', ({ tags, message }) => {
    const stack = new Stack(new App(), 'Invalid');

    expect(() => new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: { tags },
    })).toThrow(message);
  });

  it('rejects duplicate tag keys', () => {
    const stack = new Stack(new App(), 'Duplicate');

    expect(() => new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: {
        tags: [
          { tagKey: 'Notify', tagValues: ['true'] },
          { tagKey: 'Notify', tagValues: ['false'] },
        ],
      },
    })).toThrow('targetPipeline.tags contains duplicate tagKey: Notify');
  });

  it.each([
    {
      name: 'empty arns',
      arns: [] as string[],
    },
    {
      name: 'empty ARN string',
      arns: [''],
    },
  ])('rejects $name', ({ arns }) => {
    const stack = new Stack(new App(), 'InvalidArns');

    expect(() => new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: {
        tags: defaultTargetPipeline.tags,
        arns,
      },
    })).toThrow('targetPipeline.arns must be a non-empty array of ARNs');
  });

  it('rejects duplicate pipeline ARNs', () => {
    const stack = new Stack(new App(), 'DuplicateArns');
    const pipelineArn = 'arn:aws:codepipeline:us-east-1:123456789012:my-pipeline';

    expect(() => new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: {
        tags: defaultTargetPipeline.tags,
        arns: [pipelineArn, pipelineArn],
      },
    })).toThrow('targetPipeline.arns contains a duplicate ARN');
  });

  it('trims pipeline ARNs before storing them', () => {
    const stack = new Stack(new App(), 'Trim');
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: {
        tags: defaultTargetPipeline.tags,
        arns: [
          ' arn:aws:codepipeline:us-east-1:123456789012:my-pipeline ',
        ],
      },
    });

    const template = Template.fromStack(stack);
    template.hasResourceProperties('AWS::Lambda::Function', {
      Environment: {
        Variables: Match.objectLike({
          TARGET_PIPELINE_TAGS: JSON.stringify(defaultTargetPipeline.tags),
          TARGET_PIPELINE_ARNS: JSON.stringify([
            'arn:aws:codepipeline:us-east-1:123456789012:my-pipeline',
          ]),
        }),
      },
    });
  });
});

describe('CodePipelinePipelineExecutionEventNotifier failure detection', () => {
  it('creates no alarms when failure detection is omitted', () => {
    const stack = new Stack(new App(), 'NoFailureDetection');
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
    });

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::CloudWatch::Alarm', 0);
    template.resourceCountIs('AWS::Logs::MetricFilter', 0);
  });

  it('alarms on Lambda errors, throttles, and the wait-timeout log without an alarm topic', () => {
    const stack = new Stack(new App(), 'FailureDetection');
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
      failureDetection: {
        enabled: true,
      },
    });

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::CloudWatch::Alarm', 4);
    template.resourceCountIs('AWS::Logs::MetricFilter', 2);
    template.hasResourceProperties('AWS::Logs::MetricFilter', {
      FilterPattern: '"PipelineExecutionWaitTimedOut"',
      MetricTransformations: [
        Match.objectLike({
          MetricNamespace: 'CodePipelinePipelineExecutionEventNotifier',
          MetricName: 'PipelineExecutionWaitTimedOut',
        }),
      ],
    });
    template.hasResourceProperties('AWS::CloudWatch::Alarm', {
      Namespace: 'AWS/Lambda',
      MetricName: 'Errors',
    });
    template.hasResourceProperties('AWS::CloudWatch::Alarm', {
      Namespace: 'AWS/Lambda',
      MetricName: 'Throttles',
    });
    const alarms = template.findResources('AWS::CloudWatch::Alarm');
    for (const alarm of Object.values(alarms)) {
      expect(alarm.Properties.AlarmActions).toBeUndefined();
    }
  });

  it('notifies the caller topic when alarmTopic is set', () => {
    const stack = new Stack(new App(), 'FailureDetectionTopic');
    const alarmTopic = new Topic(stack, 'AlarmTopic');
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
      failureDetection: {
        enabled: true,
        alarmTopic,
      },
    });

    const template = Template.fromStack(stack);
    const topicLogicalId = Object.keys(template.findResources('AWS::SNS::Topic')).find((id) => id.startsWith('AlarmTopic'));
    expect(topicLogicalId).toBeDefined();
    const alarms = template.findResources('AWS::CloudWatch::Alarm');
    expect(Object.keys(alarms)).toHaveLength(4);
    for (const alarm of Object.values(alarms)) {
      expect(alarm.Properties.AlarmActions).toEqual([{ Ref: topicLogicalId }]);
    }
  });
});

const durationAlarmThreshold = (timeout: Duration, ratio: number): number =>
  Math.round(timeout.toMilliseconds() * ratio);

describe('CodePipelinePipelineExecutionEventNotifier saturation detection', () => {
  it('creates no duration alarms when saturation detection is omitted', () => {
    const stack = new Stack(new App(), 'NoSaturationDetection');
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
    });

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::CloudWatch::Alarm', 0);
  });

  it('creates no duration alarms when saturation detection is disabled', () => {
    const stack = new Stack(new App(), 'SaturationDisabled');
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
      saturationDetection: {
        enabled: false,
      },
    });

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::CloudWatch::Alarm', 0);
  });

  it('alarms on duration near the function timeout without an alarm topic', () => {
    const stack = new Stack(new App(), 'SaturationDetection');
    const timeout = Duration.minutes(5);
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
      saturationDetection: {
        enabled: true,
      },
    });

    const template = Template.fromStack(stack);
    template.resourceCountIs('AWS::CloudWatch::Alarm', 2);
    template.resourceCountIs('AWS::SNS::Topic', 1);
    template.hasResourceProperties('AWS::CloudWatch::Alarm', {
      Namespace: 'AWS/Lambda',
      MetricName: 'Duration',
      ExtendedStatistic: 'p95',
      Threshold: durationAlarmThreshold(timeout, 0.8),
    });
    template.hasResourceProperties('AWS::CloudWatch::Alarm', {
      Namespace: 'AWS/Lambda',
      MetricName: 'Duration',
      ExtendedStatistic: 'p99',
      Threshold: durationAlarmThreshold(timeout, 0.9),
    });
    const alarms = template.findResources('AWS::CloudWatch::Alarm');
    for (const alarm of Object.values(alarms)) {
      expect(alarm.Properties.AlarmActions).toBeUndefined();
    }
  });

  it('uses the configured function timeout for duration thresholds', () => {
    const stack = new Stack(new App(), 'SaturationCustomTimeout');
    const timeout = Duration.minutes(3);
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
      timeout,
      saturationDetection: {
        enabled: true,
      },
    });

    const template = Template.fromStack(stack);
    template.hasResourceProperties('AWS::CloudWatch::Alarm', {
      Namespace: 'AWS/Lambda',
      MetricName: 'Duration',
      ExtendedStatistic: 'p95',
      Threshold: durationAlarmThreshold(timeout, 0.8),
    });
    template.hasResourceProperties('AWS::CloudWatch::Alarm', {
      Namespace: 'AWS/Lambda',
      MetricName: 'Duration',
      ExtendedStatistic: 'p99',
      Threshold: durationAlarmThreshold(timeout, 0.9),
    });
  });

  it('notifies the caller topic when alarmTopic is set', () => {
    const stack = new Stack(new App(), 'SaturationDetectionTopic');
    const alarmTopic = new Topic(stack, 'AlarmTopic');
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', {
      targetPipeline: defaultTargetPipeline,
      saturationDetection: {
        enabled: true,
        alarmTopic,
      },
    });

    const template = Template.fromStack(stack);
    const topicLogicalId = Object.keys(template.findResources('AWS::SNS::Topic')).find((id) => id.startsWith('AlarmTopic'));
    expect(topicLogicalId).toBeDefined();
    const alarms = template.findResources('AWS::CloudWatch::Alarm');
    expect(Object.keys(alarms)).toHaveLength(2);
    for (const alarm of Object.values(alarms)) {
      expect(alarm.Properties.AlarmActions).toEqual([{ Ref: topicLogicalId }]);
    }
  });
});

describe('CodePipelinePipelineExecutionEventNotifier template snapshots for major props combinations', () => {
  it.each([
    {
      name: 'defaults',
      buildProps: (): CodePipelinePipelineExecutionEventNotifierProps => ({
        targetPipeline: defaultTargetPipeline,
      }),
    },
    {
      name: 'custom-timing',
      buildProps: (): CodePipelinePipelineExecutionEventNotifierProps => ({
        targetPipeline: defaultTargetPipeline,
        waitInterval: Duration.seconds(30),
        maxWaitDuration: Duration.minutes(10),
        timeout: Duration.minutes(3),
        durableRetentionPeriod: Duration.days(7),
      }),
    },
    {
      name: 'existing-topic-and-pattern',
      buildProps: (stack: Stack): CodePipelinePipelineExecutionEventNotifierProps => ({
        topic: new Topic(stack, 'ExistingTopic'),
        targetPipeline: {
          tags: [
            { tagKey: 'Team', tagValues: ['platform', 'infra'] },
          ],
        },
        eventPattern: {
          source: ['aws.codepipeline'],
          detailType: ['CodePipeline Pipeline Execution State Change'],
          detail: {
            state: ['STARTED'],
            pipeline: ['my-pipeline'],
          },
        },
      }),
    },
    {
      name: 'failure-detection',
      buildProps: (stack: Stack): CodePipelinePipelineExecutionEventNotifierProps => ({
        targetPipeline: defaultTargetPipeline,
        failureDetection: {
          enabled: true,
          alarmTopic: new Topic(stack, 'AlarmTopic'),
        },
      }),
    },
    {
      name: 'saturation-detection',
      buildProps: (stack: Stack): CodePipelinePipelineExecutionEventNotifierProps => ({
        targetPipeline: defaultTargetPipeline,
        saturationDetection: {
          enabled: true,
          alarmTopic: new Topic(stack, 'AlarmTopic'),
        },
      }),
    },
    {
      name: 'arns-allowlist',
      buildProps: (): CodePipelinePipelineExecutionEventNotifierProps => ({
        targetPipeline: {
          tags: defaultTargetPipeline.tags,
          arns: [
            'arn:aws:codepipeline:us-east-1:123456789012:my-pipeline',
          ],
        },
      }),
    },
  ])('matches snapshot for $name', ({ name, buildProps }) => {
    const stack = new Stack(new App(), `Snap-${name}`);
    new CodePipelinePipelineExecutionEventNotifier(stack, 'Notifier', buildProps(stack));

    expect(Template.fromStack(stack).toJSON()).toMatchSnapshot(name);
  });
});
