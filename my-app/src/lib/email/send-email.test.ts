import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendEmail } from './send-email';

const azure = vi.hoisted(() => ({
  construct: vi.fn(), beginSend: vi.fn(), pollUntilDone: vi.fn(),
}));
vi.mock('@azure/communication-email', () => ({
  EmailClient: class {
    constructor(connection: string) { azure.construct(connection); }
    beginSend = azure.beginSend;
  },
}));

const message = {
  recipient: 'recipient@example.invalid', subject: 'Test subject',
  plainText: 'Text body', html: '<p>HTML body</p>',
};

describe('sendEmail (mocked Azure; no network)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('AZURE_COMMUNICATION_CONNECTION_STRING', 'fixture-connection');
    vi.stubEnv('AZURE_EMAIL_SENDER', 'sender@example.invalid');
    azure.beginSend.mockResolvedValue({ pollUntilDone: azure.pollUntilDone });
    azure.pollUntilDone.mockResolvedValue({ status: 'Succeeded' });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('submits all content and waits for Azure success', async () => {
    await expect(sendEmail(message)).resolves.toBeUndefined();
    expect(azure.construct).toHaveBeenCalledWith('fixture-connection');
    expect(azure.beginSend).toHaveBeenCalledExactlyOnceWith({
      senderAddress: 'sender@example.invalid',
      recipients: { to: [{ address: message.recipient }] },
      content: { subject: message.subject, plainText: message.plainText, html: message.html },
    }, { abortSignal: expect.any(AbortSignal) });
    expect(azure.pollUntilDone).toHaveBeenCalledOnce();
    expect(azure.pollUntilDone).toHaveBeenCalledWith(azure.beginSend.mock.calls[0][1]);
  });

  it.each(['AZURE_COMMUNICATION_CONNECTION_STRING', 'AZURE_EMAIL_SENDER'])(
    'rejects missing or blank %s without calling Azure', async key => {
      for (const value of [undefined, '', '  ']) {
        vi.stubEnv(key, value);
        await expect(sendEmail(message)).rejects.toThrow('Email service is not configured.');
      }
      expect(azure.construct).not.toHaveBeenCalled();
    },
  );

  it.each(['construct', 'beginSend', 'pollUntilDone'] as const)(
    'sanitizes provider failures from %s', async stage => {
      azure[stage].mockImplementation(() => { throw new Error('private-provider-details'); });
      const phase = { construct: 'client setup', beginSend: 'starting send', pollUntilDone: 'polling send status' }[stage];
      await expect(sendEmail(message)).rejects.toThrow(`Email submission failed during ${phase}; delivery may be unknown.`);
    },
  );

  it.each(['Failed', 'Canceled', 'Running', 'NotStarted', undefined])(
    'rejects unsuccessful or unexpected status %s', async status => {
      azure.pollUntilDone.mockResolvedValue({ status });
      await expect(sendEmail(message)).rejects.toThrow('Email submission failed');
    },
  );

  it.each([401, 403, 404, 429, 504])('reports only the safe HTTP status %s', async statusCode => {
    azure.beginSend.mockRejectedValue(Object.assign(new Error('private-connection-and-content'), {
      statusCode, code: 'private-provider-code', response: { body: 'private-body' },
    }));
    await expect(sendEmail(message)).rejects.toThrow(
      new RegExp(`^Email submission failed \\(HTTP ${statusCode}\\) during starting send; delivery may be unknown\\.$`),
    );
  });

  it.each(['private-status', NaN, 99, 600])('suppresses invalid status %s', async statusCode => {
    azure.beginSend.mockRejectedValue({ statusCode, message: 'private-provider-details' });
    await expect(sendEmail(message)).rejects.toThrow(/^Email submission failed during starting send; delivery may be unknown\.$/);
  });

  it('reports an operation timeout without the original error', async () => {
    azure.pollUntilDone.mockRejectedValue(Object.assign(new Error('private-timeout-details'), { name: 'AbortError' }));
    await expect(sendEmail(message)).rejects.toThrow(
      /^Email submission failed \(operation timed out\) during polling send status; delivery may be unknown\.$/,
    );
  });

  it('explains DomainNotLinked using a fixed safe message', async () => {
    azure.beginSend.mockRejectedValue({ statusCode: 404, code: 'DomainNotLinked', message: 'private-domain-and-key' });
    await expect(sendEmail(message)).rejects.toThrow(
      /^Email submission failed \(HTTP 404\) during starting send; delivery may be unknown\. Sender domain is not linked to this Communication Services resource\.$/,
    );
  });

  it('distinguishes a polling 404 from starting the send', async () => {
    azure.pollUntilDone.mockRejectedValue({ statusCode: 404, code: 'private-code', message: 'private-response' });
    await expect(sendEmail(message)).rejects.toThrow(
      /^Email submission failed \(HTTP 404\) during polling send status; delivery may be unknown\.$/,
    );
  });

  it.each([
    { ...message, recipient: 'not-an-email' }, { ...message, subject: '' },
    { ...message, plainText: '' }, { ...message, html: '' },
  ])('rejects invalid messages before Azure access', async input => {
    await expect(sendEmail(input)).rejects.toThrow('Invalid email message.');
    expect(azure.construct).not.toHaveBeenCalled();
  });
});
