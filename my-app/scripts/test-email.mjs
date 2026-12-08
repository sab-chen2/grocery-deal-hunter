import nextEnv from '@next/env';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { z } from 'zod';

async function main() {
  process.env.NODE_ENV ??= 'development';
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Test email is available only in development.');
  }
  nextEnv.loadEnvConfig(fileURLToPath(new URL('..', import.meta.url)), true);
  const [flag, recipient, ...extra] = process.argv.slice(2);
  if (flag !== '--to' || !z.email().safeParse(recipient).success || extra.length) {
    throw new Error('Usage: npm run email:test -- --to recipient@example.com');
  }
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('Interactive approval is required.');

  const prompt = createInterface({ input: stdin, output: stdout });
  let approval;
  try {
    approval = await prompt.question(`Send one real GroceryHunter test email to ${recipient}? Type SEND to approve: `);
  } finally {
    prompt.close();
  }
  if (approval !== 'SEND') {
    console.log('Cancelled; no email sent.');
    return;
  }
  const { sendEmail } = await import('../src/lib/email/send-email.ts');
  await sendEmail({
    recipient,
    subject: 'GroceryHunter Azure email test',
    plainText: 'This is an approved development test of GroceryHunter transactional email.',
    html: '<p>This is an approved development test of GroceryHunter transactional email.</p>',
  });
  console.log('Azure accepted the email. Check the recipient inbox and spam folder to confirm delivery.');
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Test email failed.');
  process.exitCode = 1;
});
