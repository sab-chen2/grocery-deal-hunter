import 'server-only';
import { EmailClient } from '@azure/communication-email';
import { z } from 'zod';

const messageSchema = z.object({
  recipient: z.email(),
  subject: z.string().trim().min(1),
  plainText: z.string().trim().min(1),
  html: z.string().trim().min(1),
});

export type EmailMessage = z.infer<typeof messageSchema>;

export async function sendEmail(message: EmailMessage): Promise<void> {
  const connectionString = process.env.AZURE_COMMUNICATION_CONNECTION_STRING?.trim();
  const sender = process.env.AZURE_EMAIL_SENDER?.trim();
  if (!connectionString || !sender) {
    throw new Error('Email service is not configured.');
  }
  const input = messageSchema.safeParse(message);
  if (!input.success) throw new Error('Invalid email message.');

  let stage = 'client setup';
  try {
    const abortSignal = AbortSignal.timeout(60_000);
    const client = new EmailClient(connectionString);
    stage = 'starting send';
    const poller = await client.beginSend({
      senderAddress: sender,
      recipients: { to: [{ address: input.data.recipient }] },
      content: {
        subject: input.data.subject,
        plainText: input.data.plainText,
        html: input.data.html,
      },
    }, { abortSignal });
    stage = 'polling send status';
    const result = await poller.pollUntilDone({ abortSignal });
    if (result.status !== 'Succeeded') throw new Error('Unsuccessful email operation.');
  } catch (error) {
    // Provider errors can include credentials or message content; never propagate them.
    const status = error && typeof error === 'object' && 'statusCode' in error
      ? error.statusCode : undefined;
    const detail = typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599
      ? ` (HTTP ${status})`
      : error instanceof Error && error.name === 'AbortError' ? ' (operation timed out)' : '';
    const domainHint = error && typeof error === 'object' && 'code' in error && error.code === 'DomainNotLinked'
      ? ' Sender domain is not linked to this Communication Services resource.' : '';
    throw new Error(`Email submission failed${detail} during ${stage}; delivery may be unknown.${domainHint}`);
  }
}
