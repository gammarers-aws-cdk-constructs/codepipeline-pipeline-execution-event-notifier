# API Reference <a name="API Reference" id="api-reference"></a>

## Constructs <a name="Constructs" id="Constructs"></a>

### CodePipelinePipelineExecutionEventNotifier <a name="CodePipelinePipelineExecutionEventNotifier" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier"></a>

- *Implements:* constructs.IConstruct, constructs.IDependable

Provisions an EventBridge rule that listens for CodePipeline execution STARTED events, then invokes a durable notifier Lambda which publishes each execution status to an SNS topic as an email subject and a text body.

#### Initializers <a name="Initializers" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.Initializer"></a>

```typescript
import { CodePipelinePipelineExecutionEventNotifier } from 'codepipeline-pipeline-execution-event-notifier'

new CodePipelinePipelineExecutionEventNotifier(scope: Construct, id: string, props: CodePipelinePipelineExecutionEventNotifierProps)
```

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.Initializer.parameter.scope">scope</a></code> | <code>constructs.Construct</code> | the construct scope. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.Initializer.parameter.id">id</a></code> | <code>string</code> | the construct id. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.Initializer.parameter.props">props</a></code> | <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps">CodePipelinePipelineExecutionEventNotifierProps</a></code> | construct properties. |

---

##### `scope`<sup>Required</sup> <a name="scope" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.Initializer.parameter.scope"></a>

- *Type:* constructs.Construct

the construct scope.

---

##### `id`<sup>Required</sup> <a name="id" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.Initializer.parameter.id"></a>

- *Type:* string

the construct id.

---

##### `props`<sup>Required</sup> <a name="props" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.Initializer.parameter.props"></a>

- *Type:* <a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps">CodePipelinePipelineExecutionEventNotifierProps</a>

construct properties.

---

#### Methods <a name="Methods" id="Methods"></a>

| **Name** | **Description** |
| --- | --- |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.toString">toString</a></code> | Returns a string representation of this construct. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.with">with</a></code> | Applies one or more mixins to this construct. |

---

##### `toString` <a name="toString" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.toString"></a>

```typescript
public toString(): string
```

Returns a string representation of this construct.

##### `with` <a name="with" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.with"></a>

```typescript
public with(mixins: ...IMixin[]): IConstruct
```

Applies one or more mixins to this construct.

Mixins are applied in order. The list of constructs is captured at the
start of the call, so constructs added by a mixin will not be visited.
Use multiple `with()` calls if subsequent mixins should apply to added
constructs.

###### `mixins`<sup>Required</sup> <a name="mixins" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.with.parameter.mixins"></a>

- *Type:* ...constructs.IMixin[]

The mixins to apply.

---

#### Static Functions <a name="Static Functions" id="Static Functions"></a>

| **Name** | **Description** |
| --- | --- |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.isConstruct">isConstruct</a></code> | Checks if `x` is a construct. |

---

##### `isConstruct` <a name="isConstruct" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.isConstruct"></a>

```typescript
import { CodePipelinePipelineExecutionEventNotifier } from 'codepipeline-pipeline-execution-event-notifier'

CodePipelinePipelineExecutionEventNotifier.isConstruct(x: any)
```

Checks if `x` is a construct.

Use this method instead of `instanceof` to properly detect `Construct`
instances, even when the construct library is symlinked.

Explanation: in JavaScript, multiple copies of the `constructs` library on
disk are seen as independent, completely different libraries. As a
consequence, the class `Construct` in each copy of the `constructs` library
is seen as a different class, and an instance of one class will not test as
`instanceof` the other class. `npm install` will not create installations
like this, but users may manually symlink construct libraries together or
use a monorepo tool: in those cases, multiple copies of the `constructs`
library can be accidentally installed, and `instanceof` will behave
unpredictably. It is safest to avoid using `instanceof`, and using
this type-testing method instead.

###### `x`<sup>Required</sup> <a name="x" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.isConstruct.parameter.x"></a>

- *Type:* any

Any object.

---

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.property.node">node</a></code> | <code>constructs.Node</code> | The tree node. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.property.topic">topic</a></code> | <code>aws-cdk-lib.aws_sns.ITopic</code> | SNS topic that receives CodePipeline execution notification emails. |

---

##### `node`<sup>Required</sup> <a name="node" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.property.node"></a>

```typescript
public readonly node: Node;
```

- *Type:* constructs.Node

The tree node.

---

##### `topic`<sup>Required</sup> <a name="topic" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifier.property.topic"></a>

```typescript
public readonly topic: ITopic;
```

- *Type:* aws-cdk-lib.aws_sns.ITopic

SNS topic that receives CodePipeline execution notification emails.

---


## Structs <a name="Structs" id="Structs"></a>

### CodePipelinePipelineExecutionEventNotifierFailureDetectionProps <a name="CodePipelinePipelineExecutionEventNotifierFailureDetectionProps" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierFailureDetectionProps"></a>

Opt-in CloudWatch alarms for {@link CodePipelinePipelineExecutionEventNotifier}.

Alarms are created only when `enabled` is true.
This construct does not create an SNS topic for those alarms.

#### Initializer <a name="Initializer" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierFailureDetectionProps.Initializer"></a>

```typescript
import { CodePipelinePipelineExecutionEventNotifierFailureDetectionProps } from 'codepipeline-pipeline-execution-event-notifier'

const codePipelinePipelineExecutionEventNotifierFailureDetectionProps: CodePipelinePipelineExecutionEventNotifierFailureDetectionProps = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierFailureDetectionProps.property.alarmTopic">alarmTopic</a></code> | <code>aws-cdk-lib.aws_sns.ITopic</code> | SNS topic for alarm notifications. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierFailureDetectionProps.property.enabled">enabled</a></code> | <code>boolean</code> | When true, creates failure detection alarms and log-based metrics. |

---

##### `alarmTopic`<sup>Optional</sup> <a name="alarmTopic" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierFailureDetectionProps.property.alarmTopic"></a>

```typescript
public readonly alarmTopic: ITopic;
```

- *Type:* aws-cdk-lib.aws_sns.ITopic

SNS topic for alarm notifications.

When omitted, alarms are created without SNS actions.

---

##### `enabled`<sup>Optional</sup> <a name="enabled" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierFailureDetectionProps.property.enabled"></a>

```typescript
public readonly enabled: boolean;
```

- *Type:* boolean
- *Default:* false when omitted

When true, creates failure detection alarms and log-based metrics.

---

### CodePipelinePipelineExecutionEventNotifierProps <a name="CodePipelinePipelineExecutionEventNotifierProps" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps"></a>

Properties for {@link CodePipelinePipelineExecutionEventNotifier}.

#### Initializer <a name="Initializer" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.Initializer"></a>

```typescript
import { CodePipelinePipelineExecutionEventNotifierProps } from 'codepipeline-pipeline-execution-event-notifier'

const codePipelinePipelineExecutionEventNotifierProps: CodePipelinePipelineExecutionEventNotifierProps = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.targetPipeline">targetPipeline</a></code> | <code><a href="#codepipeline-pipeline-execution-event-notifier.TargetPipeline">TargetPipeline</a></code> | Pipelines that should produce notifications, selected by resource tags. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.durableRetentionPeriod">durableRetentionPeriod</a></code> | <code>aws-cdk-lib.Duration</code> | How long Lambda retains durable execution history after the execution closes. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.eventPattern">eventPattern</a></code> | <code>aws-cdk-lib.aws_events.EventPattern</code> | EventBridge event pattern that triggers the notifier. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.failureDetection">failureDetection</a></code> | <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierFailureDetectionProps">CodePipelinePipelineExecutionEventNotifierFailureDetectionProps</a></code> | Opt-in CloudWatch alarms for Lambda `Errors`, `Throttles`, and a wait-timeout log. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.maxWaitDuration">maxWaitDuration</a></code> | <code>aws-cdk-lib.Duration</code> | Maximum duration to wait for execution state changes. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.saturationDetection">saturationDetection</a></code> | <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps">CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps</a></code> | Opt-in Duration alarms for the notifier Lambda. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.timeout">timeout</a></code> | <code>aws-cdk-lib.Duration</code> | Timeout for a single notifier Lambda invocation. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.topic">topic</a></code> | <code>aws-cdk-lib.aws_sns.ITopic</code> | SNS topic that receives CodePipeline execution notification emails. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.waitInterval">waitInterval</a></code> | <code>aws-cdk-lib.Duration</code> | Interval between durable waits around `GetPipelineExecution` checks. |

---

##### `targetPipeline`<sup>Required</sup> <a name="targetPipeline" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.targetPipeline"></a>

```typescript
public readonly targetPipeline: TargetPipeline;
```

- *Type:* <a href="#codepipeline-pipeline-execution-event-notifier.TargetPipeline">TargetPipeline</a>

Pipelines that should produce notifications, selected by resource tags.

---

##### `durableRetentionPeriod`<sup>Optional</sup> <a name="durableRetentionPeriod" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.durableRetentionPeriod"></a>

```typescript
public readonly durableRetentionPeriod: Duration;
```

- *Type:* aws-cdk-lib.Duration
- *Default:* Duration.days(14)

How long Lambda retains durable execution history after the execution closes.

---

##### `eventPattern`<sup>Optional</sup> <a name="eventPattern" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.eventPattern"></a>

```typescript
public readonly eventPattern: EventPattern;
```

- *Type:* aws-cdk-lib.aws_events.EventPattern
- *Default:* CodePipeline Pipeline Execution State Change with `state=STARTED`

EventBridge event pattern that triggers the notifier.

---

##### `failureDetection`<sup>Optional</sup> <a name="failureDetection" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.failureDetection"></a>

```typescript
public readonly failureDetection: CodePipelinePipelineExecutionEventNotifierFailureDetectionProps;
```

- *Type:* <a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierFailureDetectionProps">CodePipelinePipelineExecutionEventNotifierFailureDetectionProps</a>
- *Default:* failure detection is omitted and no alarms are created

Opt-in CloudWatch alarms for Lambda `Errors`, `Throttles`, and a wait-timeout log.

Pass an existing topic as `alarmTopic` when the alarms should notify.

---

##### `maxWaitDuration`<sup>Optional</sup> <a name="maxWaitDuration" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.maxWaitDuration"></a>

```typescript
public readonly maxWaitDuration: Duration;
```

- *Type:* aws-cdk-lib.Duration
- *Default:* Duration.minutes(14)

Maximum duration to wait for execution state changes.

Mapped to the notifier Lambda environment variable `MAX_WAIT_MINUTES`
and to the durable function `executionTimeout`.

---

##### `saturationDetection`<sup>Optional</sup> <a name="saturationDetection" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.saturationDetection"></a>

```typescript
public readonly saturationDetection: CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps;
```

- *Type:* <a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps">CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps</a>
- *Default:* saturation detection is omitted and no Duration alarms are created

Opt-in Duration alarms for the notifier Lambda.

The alarms use the same timeout as the function.
They watch each invocation segment that is not suspended in a durable wait, not the durable `executionTimeout`.
Pass an existing topic as `alarmTopic` when the alarms should notify.

---

##### `timeout`<sup>Optional</sup> <a name="timeout" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.timeout"></a>

```typescript
public readonly timeout: Duration;
```

- *Type:* aws-cdk-lib.Duration
- *Default:* Duration.minutes(5)

Timeout for a single notifier Lambda invocation.

Durable waits suspend between invocations, so this need not cover {@link maxWaitDuration}.

---

##### `topic`<sup>Optional</sup> <a name="topic" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.topic"></a>

```typescript
public readonly topic: ITopic;
```

- *Type:* aws-cdk-lib.aws_sns.ITopic
- *Default:* a new topic is created

SNS topic that receives CodePipeline execution notification emails.

The subject is `[account] pipeline status action`.
The body places one sentence between the title and the field list.
The list has status, observed time, execution id, pipeline, region, and account.
Subscriptions (email/HTTP/etc.) are intentionally not managed by this construct.

---

##### `waitInterval`<sup>Optional</sup> <a name="waitInterval" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierProps.property.waitInterval"></a>

```typescript
public readonly waitInterval: Duration;
```

- *Type:* aws-cdk-lib.Duration
- *Default:* Duration.seconds(10)

Interval between durable waits around `GetPipelineExecution` checks.

---

### CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps <a name="CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps"></a>

Opt-in Duration alarms for {@link CodePipelinePipelineExecutionEventNotifier}.

Alarms are created only when `enabled` is true.
They watch each invocation segment that is not suspended in a durable wait.
This construct does not create an SNS topic for those alarms.

#### Initializer <a name="Initializer" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps.Initializer"></a>

```typescript
import { CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps } from 'codepipeline-pipeline-execution-event-notifier'

const codePipelinePipelineExecutionEventNotifierSaturationDetectionProps: CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps.property.alarmTopic">alarmTopic</a></code> | <code>aws-cdk-lib.aws_sns.ITopic</code> | Existing SNS topic notified when a Duration alarm enters ALARM. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps.property.enabled">enabled</a></code> | <code>boolean</code> | Create p95 and p99 Duration alarms when true. |

---

##### `alarmTopic`<sup>Optional</sup> <a name="alarmTopic" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps.property.alarmTopic"></a>

```typescript
public readonly alarmTopic: ITopic;
```

- *Type:* aws-cdk-lib.aws_sns.ITopic
- *Default:* no alarm action

Existing SNS topic notified when a Duration alarm enters ALARM.

Omit it to create the alarms without an action.

---

##### `enabled`<sup>Optional</sup> <a name="enabled" id="codepipeline-pipeline-execution-event-notifier.CodePipelinePipelineExecutionEventNotifierSaturationDetectionProps.property.enabled"></a>

```typescript
public readonly enabled: boolean;
```

- *Type:* boolean
- *Default:* false

Create p95 and p99 Duration alarms when true.

---

### TargetPipeline <a name="TargetPipeline" id="codepipeline-pipeline-execution-event-notifier.TargetPipeline"></a>

Selection criteria for pipelines that should trigger notifications.

#### Initializer <a name="Initializer" id="codepipeline-pipeline-execution-event-notifier.TargetPipeline.Initializer"></a>

```typescript
import { TargetPipeline } from 'codepipeline-pipeline-execution-event-notifier'

const targetPipeline: TargetPipeline = { ... }
```

#### Properties <a name="Properties" id="Properties"></a>

| **Name** | **Type** | **Description** |
| --- | --- | --- |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.TargetPipeline.property.tags">tags</a></code> | <code>construct-resource-criteria.ConstructResourceTagCriteria[]</code> | Tag criteria applied to CodePipeline resources. |
| <code><a href="#codepipeline-pipeline-execution-event-notifier.TargetPipeline.property.arns">arns</a></code> | <code>string[]</code> | Pipeline ARNs used as IAM resources for `GetPipelineExecution` and `ListTagsForResource`. |

---

##### `tags`<sup>Required</sup> <a name="tags" id="codepipeline-pipeline-execution-event-notifier.TargetPipeline.property.tags"></a>

```typescript
public readonly tags: ConstructResourceTagCriteria[];
```

- *Type:* construct-resource-criteria.ConstructResourceTagCriteria[]

Tag criteria applied to CodePipeline resources.

Entries are AND; {@link ConstructResourceTagCriteria.tagValues} within an entry are OR.

---

##### `arns`<sup>Optional</sup> <a name="arns" id="codepipeline-pipeline-execution-event-notifier.TargetPipeline.property.arns"></a>

```typescript
public readonly arns: string[];
```

- *Type:* string[]
- *Default:* all CodePipeline resources in this account and region

Pipeline ARNs used as IAM resources for `GetPipelineExecution` and `ListTagsForResource`.

When set, the notifier also ignores STARTED events whose pipeline ARN is not in this list.

---



