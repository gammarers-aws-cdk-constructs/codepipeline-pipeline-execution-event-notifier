import { NOTIFICATION_ACTION } from '../../settings/consts';

/**
 * `action` value shown in the SNS email subject.
 */
export type NotificationAction = typeof NOTIFICATION_ACTION[keyof typeof NOTIFICATION_ACTION];

/**
 * Fields rendered into one SNS email.
 */
export type NotificationContent = {
  readonly account: string;
  readonly region: string;
  readonly status: string;
  readonly action: NotificationAction;
  readonly pipeline: string;
  readonly executionId: string;
  readonly observedAt: string;
};

/**
 * SNS email subjects must be at most 100 characters.
 */
const SNS_SUBJECT_MAX_LENGTH = 100;

/**
 * Characters SNS rejects in an email subject. Printable ASCII stays.
 */
const NON_SNS_SUBJECT_CHARACTER = /[^\u0020-\u007E]/g;

/**
 * One-sentence summaries that do not include the execution status.
 */
const NOTIFICATION_SUMMARY = Object.freeze({
  [NOTIFICATION_ACTION.STARTED]: 'Pipeline execution started.',
  [NOTIFICATION_ACTION.TIMED_OUT]: 'Waiting timed out before a terminal status.',
  [NOTIFICATION_ACTION.MISSING_IDENTITY]: 'The event is missing a pipeline name or execution id.',
} as const);

/**
 * Concise sentence placed between the title and the field list.
 *
 * @param content action and, for a status change, the execution status
 * @returns one sentence
 */
export const notificationSummary = (
  content: Pick<NotificationContent, 'action' | 'status'>,
): string => {
  if (content.action === NOTIFICATION_ACTION.STATUS_CHANGED) {
    return `Pipeline execution status is ${content.status}.`;
  }
  return NOTIFICATION_SUMMARY[content.action];
};

/**
 * Full title used as the SNS subject before SNS limits are applied, and as the first body line.
 *
 * @param content account, pipeline, status, and action
 * @returns `[account] pipeline status action`
 */
export const notificationTitle = (
  content: Pick<NotificationContent, 'account' | 'pipeline' | 'status' | 'action'>,
): string => `[${content.account}] ${content.pipeline} ${content.status} ${content.action}`;

/**
 * SNS email subject. Control characters and non-ASCII text are removed, then the value is cut to 100 characters.
 *
 * @param content account, pipeline, status, and action
 * @returns subject safe for SNS Publish
 */
export const notificationSubject = (
  content: Pick<NotificationContent, 'account' | 'pipeline' | 'status' | 'action'>,
): string => notificationTitle(content).replace(NON_SNS_SUBJECT_CHARACTER, '').slice(0, SNS_SUBJECT_MAX_LENGTH);

/**
 * SNS email body. The first line is the full title, including text the subject had to drop.
 * A one-sentence summary follows, then the field list.
 *
 * @param content notification fields
 * @returns text body
 */
export const notificationBody = (content: NotificationContent): string => [
  notificationTitle(content),
  '',
  notificationSummary(content),
  '',
  `🚦 Status: ${content.status}`,
  `🕐 ObservedAt: ${content.observedAt}`,
  `🆔 ExecutionId: ${content.executionId}`,
  `📦 Pipeline: ${content.pipeline}`,
  `🌐 Region: ${content.region}`,
  `👤 Account: ${content.account}`,
].join('\n');
