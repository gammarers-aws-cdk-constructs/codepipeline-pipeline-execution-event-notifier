# CodePipeline Pipeline Execution Event Notifier (CDK v2)

[![npm version](https://img.shields.io/npm/v/codepipeline-pipeline-execution-event-notifier?style=flat-square)](https://www.npmjs.com/package/codepipeline-pipeline-execution-event-notifier)
[![license](https://img.shields.io/npm/l/codepipeline-pipeline-execution-event-notifier?style=flat-square)](https://www.npmjs.com/package/codepipeline-pipeline-execution-event-notifier)
[![Node.js](https://img.shields.io/node/v/codepipeline-pipeline-execution-event-notifier?style=flat-square)](https://www.npmjs.com/package/codepipeline-pipeline-execution-event-notifier)
[![build](https://img.shields.io/github/actions/workflow/status/gammarers-aws-cdk-constructs/codepipeline-pipeline-execution-event-notifier/build.yml?label=build&style=flat-square)](https://github.com/gammarers-aws-cdk-constructs/codepipeline-pipeline-execution-event-notifier/actions/workflows/build.yml)

[![View on Construct Hub](https://constructs.dev/badge?package=codepipeline-pipeline-execution-event-notifier)](https://constructs.dev/packages/codepipeline-pipeline-execution-event-notifier)

CDK construct that listens to **AWS CodePipeline execution STARTED** events via EventBridge, invokes a **durable** Lambda notifier, and publishes each execution status to an SNS topic as an email subject and text body.

## Features

- **EventBridge integration**: triggers on `CodePipeline Pipeline Execution State Change` with `state=STARTED` (customizable via `eventPattern`)
- **Tag-based pipeline selection**: required `targetPipeline.tags` (`ConstructResourceTagCriteria`) filters which pipelines are notified (`ListTagsForResource`; `tagKey` entries are AND, `tagValues` are OR)
- **Least-privilege IAM**: CodePipeline API access is scoped to this account and region, or to `targetPipeline.arns` when set
- **SNS notifications**: publishes each status as an email. The subject is `[account] pipeline status action`. The body places one sentence between the title and the field list. The list has status, observed time, execution id, pipeline, region, and account. `action` is `started`, `status-changed`, `timed-out`, or `missing-identity`
- **Durable execution waiting**: uses Lambda durable functions (`@aws/durable-execution-sdk-js`) so waits suspend between `GetPipelineExecution` checks instead of holding a long synchronous invocation
- **Configurable props**: reuse an existing SNS topic, adjust wait interval / max wait duration / per-invocation timeout / durable retention, and optionally refine the EventBridge pattern
- **Opt-in failure detection**: omitted by default. `failureDetection.enabled: true` creates CloudWatch alarms. Pass an existing topic as `alarmTopic` when those alarms should notify. This construct does not create an alarm topic
- **Opt-in saturation detection**: omitted by default. `saturationDetection.enabled: true` creates p95 and p99 Duration alarms from the function `timeout`. Pass an existing topic as `alarmTopic` when those alarms should notify. This construct does not create an alarm topic
- **No subscriptions by default**: the SNS topic is created (or reused), but subscriptions (email/HTTP/etc.) are intentionally not configured

## How it works

1. EventBridge matches a CodePipeline execution state-change event (default: `state=STARTED`) and invokes the notifier Lambda **alias** (`live`).
2. The durable Lambda resolves the pipeline ARN, then keeps the event only when `targetPipeline.tags` match (`ListTagsForResource`; `tagKey` entries are AND, `tagValues` are OR) and, if set, `targetPipeline.arns` includes the pipeline.
3. It publishes an email with `action` `started`, then uses durable steps and waits around `GetPipelineExecution` until a terminal status (`SUCCEEDED` / `FAILED` / `STOPPED` / `SUPERSEDED`) or `maxWaitDuration`. A STARTED event that lacks a pipeline name or execution id publishes `action` `missing-identity` and does not wait.
4. Each later status publishes `action` `status-changed`. A wait that ends without a terminal status publishes `action` `timed-out`. The subject is `[account] pipeline status action`. The body places one sentence between the title and the field list. Subscribe to `notifier.topic`; this construct does not add subscriptions.

CodePipeline and SNS calls retry inside the AWS SDK client. One attempt allows 5 seconds to connect and 30 seconds for the response. The handler does not add its own retry loop. The overall wait stops at `maxWaitDuration`.

A wait that ends without a terminal status logs `PipelineExecutionWaitTimedOut`, publishes an email with `action` `timed-out`, and still completes the invocation, so Lambda `Errors` stays at zero. A thrown failure logs `PipelineExecutionNotifierFailed` and is rethrown. Set `failureDetection.enabled` to alarm on those logs plus Lambda `Errors` and `Throttles`. Pass an existing SNS topic as `failureDetection.alarmTopic` when those alarms should notify. This construct does not create an alarm topic.

Set `saturationDetection.enabled` to alarm when a notifier invocation segment nears the function `timeout`. Those Duration alarms watch each segment that is not suspended in a durable wait. They do not measure the durable `executionTimeout`. The p95 alarm uses 0.8 of `timeout`, and the p99 alarm uses 0.9. Pass an existing SNS topic as `saturationDetection.alarmTopic` when those alarms should notify. This construct does not create an alarm topic.

Notifier logs go to a dedicated CloudWatch log group kept for 30 days. A failed first create deletes that group on rollback. After a successful create, deleting or replacing the stack keeps the logs.

## Installation

### npm

```bash
npm install codepipeline-pipeline-execution-event-notifier
```

### yarn

```bash
yarn add codepipeline-pipeline-execution-event-notifier
```

### pnpm

```bash
pnpm add codepipeline-pipeline-execution-event-notifier
```

## Usage

### Minimal deployable app

Use a thin stack when you want a dedicated stack you can deploy as-is. Tag each pipeline that should notify with `Notify=true`.

```ts
import { App, Stack, type StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { CodePipelinePipelineExecutionEventNotifier } from 'codepipeline-pipeline-execution-event-notifier';

class MyStack extends Stack {
  constructor(scope: Construct, id: string, props: StackProps) {
    super(scope, id, props);

    new CodePipelinePipelineExecutionEventNotifier(this, 'CodePipelinePipelineExecutionEventNotifier', {
      targetPipeline: {
        tags: [
          {
            tagKey: 'Notify',
            tagValues: ['true'],
          },
        ],
      },
    });
  }
}

const app = new App();

new MyStack(app, 'MyStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});

app.synth();
```

Deploy checklist:

1. Install this package and peers (`aws-cdk-lib`, `constructs`, `construct-resource-criteria`, `lambda-failure-detector`, `lambda-saturation-detector`) in your CDK app.
2. Tag each pipeline that should notify with `Notify=true`, or change `targetPipeline.tags` to match your pipelines.
3. From the CDK app: `npx cdk deploy MyStack`

### Add to an existing stack

Instantiate `CodePipelinePipelineExecutionEventNotifier` in your CDK stack:

```ts
import { Stack } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { CodePipelinePipelineExecutionEventNotifier } from 'codepipeline-pipeline-execution-event-notifier';

export class MyStack extends Stack {
  constructor(scope: Construct, id: string) {
    super(scope, id);

    const notifier = new CodePipelinePipelineExecutionEventNotifier(this, 'CodePipelinePipelineExecutionEventNotifier', {
      targetPipeline: {
        tags: [
          {
            tagKey: 'Notify',
            tagValues: ['true'],
          },
        ],
      },
    });

    // Optionally subscribe to the topic created by the construct
    // notifier.topic.addSubscription(...);
  }
}
```

### Customize with props

```ts
import { Duration, Stack } from 'aws-cdk-lib';
import { Topic } from 'aws-cdk-lib/aws-sns';
import { Construct } from 'constructs';
import { CodePipelinePipelineExecutionEventNotifier } from 'codepipeline-pipeline-execution-event-notifier';

export class MyStack extends Stack {
  constructor(scope: Construct, id: string) {
    super(scope, id);

    const topic = Topic.fromTopicArn(this, 'ExistingTopic', 'arn:aws:sns:...');

    new CodePipelinePipelineExecutionEventNotifier(this, 'CodePipelinePipelineExecutionEventNotifier', {
      topic,
      waitInterval: Duration.seconds(30),
      maxWaitDuration: Duration.minutes(10),
      timeout: Duration.minutes(3),
      durableRetentionPeriod: Duration.days(7),
      targetPipeline: {
        tags: [
          {
            tagKey: 'Team',
            tagValues: ['platform', 'infra'],
          },
        ],
        arns: [
          'arn:aws:codepipeline:us-east-1:123456789012:my-pipeline',
        ],
      },
      eventPattern: {
        source: ['aws.codepipeline'],
        detailType: ['CodePipeline Pipeline Execution State Change'],
        detail: {
          state: ['STARTED'],
        },
      },
    });
  }
}
```

### Failure detection

Failure detection is off unless `enabled` is `true`. Omitting `failureDetection`, or setting `enabled: false`, creates no alarms. `enabled: true` alarms on Lambda `Errors`, Lambda `Throttles`, `PipelineExecutionWaitTimedOut`, and `PipelineExecutionNotifierFailed`.

`alarmTopic` is an existing SNS topic. Omit it and the alarms have no actions. This construct does not create an alarm topic.

```ts
import { Stack } from 'aws-cdk-lib';
import { Topic } from 'aws-cdk-lib/aws-sns';
import { Construct } from 'constructs';
import { CodePipelinePipelineExecutionEventNotifier } from 'codepipeline-pipeline-execution-event-notifier';

export class MyStack extends Stack {
  constructor(scope: Construct, id: string) {
    super(scope, id);

    const alarmTopic = Topic.fromTopicArn(this, 'AlarmTopic', 'arn:aws:sns:...');

    new CodePipelinePipelineExecutionEventNotifier(this, 'CodePipelinePipelineExecutionEventNotifier', {
      targetPipeline: {
        tags: [
          {
            tagKey: 'Notify',
            tagValues: ['true'],
          },
        ],
      },
      failureDetection: {
        enabled: true,
        alarmTopic,
      },
    });
  }
}
```

### Saturation detection

Saturation detection is off unless `enabled` is `true`. Omitting `saturationDetection`, or setting `enabled: false`, creates no Duration alarms. `enabled: true` creates p95 and p99 Duration alarms at 0.8 and 0.9 of the function `timeout`.

The alarms watch each invocation segment that is not suspended in a durable wait. They do not measure the durable `executionTimeout`.

`alarmTopic` is an existing SNS topic. Omit it and the alarms have no actions. This construct does not create an alarm topic.

```ts
import { Stack } from 'aws-cdk-lib';
import { Topic } from 'aws-cdk-lib/aws-sns';
import { Construct } from 'constructs';
import { CodePipelinePipelineExecutionEventNotifier } from 'codepipeline-pipeline-execution-event-notifier';

export class MyStack extends Stack {
  constructor(scope: Construct, id: string) {
    super(scope, id);

    const alarmTopic = Topic.fromTopicArn(this, 'AlarmTopic', 'arn:aws:sns:...');

    new CodePipelinePipelineExecutionEventNotifier(this, 'CodePipelinePipelineExecutionEventNotifier', {
      targetPipeline: {
        tags: [
          {
            tagKey: 'Notify',
            tagValues: ['true'],
          },
        ],
      },
      saturationDetection: {
        enabled: true,
        alarmTopic,
      },
    });
  }
}
```

## Options

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `targetPipeline` | `TargetPipeline` | *(required)* | `tags` is `ConstructResourceTagCriteria[]` (`tagKey`, `tagValues`) for pipelines that should notify. Optional `arns` restrict IAM and skip other pipelines. Default IAM is this account and region |
| `topic` | `sns.ITopic` | new topic | SNS topic to publish notifications to (also exposed as `notifier.topic`) |
| `waitInterval` | `Duration` | `10 seconds` | Durable wait interval between `GetPipelineExecution` checks |
| `maxWaitDuration` | `Duration` | `14 minutes` | Maximum wait duration and durable `executionTimeout` |
| `timeout` | `Duration` | `5 minutes` | Per-invocation Lambda timeout (durable waits suspend between invocations) |
| `durableRetentionPeriod` | `Duration` | `14 days` | How long Lambda retains durable execution history |
| `eventPattern` | `events.EventPattern` | CodePipeline `STARTED` | EventBridge rule filter |
| `failureDetection` | `CodePipelinePipelineExecutionEventNotifierFailureDetectionProps` | omitted | Opt-in CloudWatch alarms. `enabled: true` alarms on Lambda `Errors`, `Throttles`, `PipelineExecutionWaitTimedOut`, and `PipelineExecutionNotifierFailed`. `alarmTopic` is an existing SNS topic |
| `saturationDetection` | `CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps` | omitted | Opt-in Duration alarms. `enabled: true` alarms at 0.8 and 0.9 of the function `timeout`. The alarms watch invocation segments that are not suspended in a durable wait. `alarmTopic` is an existing SNS topic |

The notifier Lambda uses these environment variables (set by the construct from props):

- `SNS_TOPIC_ARN` (**required**): SNS topic ARN to publish notifications to
- `TARGET_PIPELINE_TAGS` (**required**): JSON array of `{ tagKey, tagValues }` criteria
- `TARGET_PIPELINE_ARNS` (optional): JSON array of pipeline ARNs used as an allowlist when `targetPipeline.arns` is set
- `WAIT_INTERVAL_SECONDS` (default: `10`): wait interval in seconds
- `MAX_WAIT_MINUTES` (default: `14`): maximum wait duration in minutes

## API

See the [API reference](./API.md).

## Requirements

- Node.js `>= 20`
- AWS CDK `v2` (`aws-cdk-lib` `^2.232.0`)
- `constructs` `^10.5.1`
- `construct-resource-criteria` `^0.2.0`
- `lambda-failure-detector` `^0.2.3`
- `lambda-saturation-detector` `^0.2.3`

## License

This project is licensed under the Apache-2.0 License.
