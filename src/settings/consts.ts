/**
 * Shared environment variable and default values used by the construct and notifier Lambda.
 */

/**
 * SNS topic ARN environment variable name.
 */
export const ENV_SNS_TOPIC_ARN = 'SNS_TOPIC_ARN';

/**
 * Wait interval (seconds) environment variable name.
 */
export const ENV_WAIT_INTERVAL_SECONDS = 'WAIT_INTERVAL_SECONDS';

/**
 * Maximum wait duration (minutes) environment variable name.
 */
export const ENV_MAX_WAIT_MINUTES = 'MAX_WAIT_MINUTES';

/**
 * Target pipeline tag filters environment variable name.
 */
export const ENV_TARGET_PIPELINE_TAGS = 'TARGET_PIPELINE_TAGS';

/**
 * Optional pipeline ARN allowlist environment variable name.
 */
export const ENV_TARGET_PIPELINE_ARNS = 'TARGET_PIPELINE_ARNS';

/**
 * Default interval between GetPipelineExecution checks, in seconds.
 */
export const DEFAULT_WAIT_INTERVAL_SECONDS = 10;

/**
 * Default maximum wait duration for a pipeline execution, in minutes.
 */
export const DEFAULT_MAX_WAIT_MINUTES = 14;

/**
 * Structured log event emitted when a pipeline execution wait ends without a terminal status.
 * The construct's log metric filter matches this token.
 */
export const PIPELINE_EXECUTION_WAIT_TIMED_OUT_EVENT = 'PipelineExecutionWaitTimedOut';

/**
 * Structured log event emitted when the notifier throws.
 * The construct's log metric filter matches this token.
 */
export const PIPELINE_EXECUTION_NOTIFIER_FAILED_EVENT = 'PipelineExecutionNotifierFailed';

/**
 * `action` values placed in the SNS email subject.
 */
export const NOTIFICATION_ACTION = Object.freeze({
  STARTED: 'started',
  STATUS_CHANGED: 'status-changed',
  TIMED_OUT: 'timed-out',
  MISSING_IDENTITY: 'missing-identity',
} as const);
