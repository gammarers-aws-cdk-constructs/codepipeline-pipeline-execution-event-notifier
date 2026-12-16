import {
  notificationBody,
  notificationSubject,
  notificationSummary,
  notificationTitle,
} from '../src/funcs/core/notification-message';

const content = {
  account: '123456789012',
  region: 'us-east-1',
  status: 'SUCCEEDED',
  action: 'status-changed' as const,
  pipeline: 'my-pipeline',
  executionId: 'exec-1',
  observedAt: '2026-01-01T00:00:00.000Z',
};

describe('notification message', () => {
  it('builds the title, subject, and body from the notification fields', () => {
    const title = '[123456789012] my-pipeline SUCCEEDED status-changed';

    expect(notificationTitle(content)).toBe(title);
    expect(notificationSubject(content)).toBe(title);
    expect(notificationSummary(content)).toBe('Pipeline execution status is SUCCEEDED.');
    expect(notificationBody(content)).toBe([
      title,
      '',
      'Pipeline execution status is SUCCEEDED.',
      '',
      '🚦 Status: SUCCEEDED',
      '🕐 ObservedAt: 2026-01-01T00:00:00.000Z',
      '🆔 ExecutionId: exec-1',
      '📦 Pipeline: my-pipeline',
      '🌐 Region: us-east-1',
      '👤 Account: 123456789012',
    ].join('\n'));
  });

  it('drops characters SNS rejects and cuts the subject at 100 characters', () => {
    const pipeline = `${'p'.repeat(120)}\n名前`;
    const subject = notificationSubject({
      ...content,
      pipeline,
    });

    expect(subject).toHaveLength(100);
    expect(subject.startsWith('[123456789012] p')).toBe(true);
    expect(subject).not.toContain('\n');
    expect(subject).not.toContain('名前');
    expect(notificationBody({
      ...content,
      pipeline,
    }).startsWith(
      `[123456789012] ${pipeline} SUCCEEDED status-changed\n\nPipeline execution status is SUCCEEDED.\n\n`,
    )).toBe(true);
  });

  it.each([
    { action: 'started' as const, status: 'STARTED', summary: 'Pipeline execution started.' },
    { action: 'timed-out' as const, status: 'INPROGRESS', summary: 'Waiting timed out before a terminal status.' },
    {
      action: 'missing-identity' as const,
      status: '',
      summary: 'The event is missing a pipeline name or execution id.',
    },
  ])('summarizes $action in one sentence', ({ action, status, summary }) => {
    expect(notificationSummary({ action, status })).toBe(summary);
  });
});
