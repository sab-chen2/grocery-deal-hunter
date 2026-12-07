import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { db } from '../../prisma/db';
import { registerUnverifiedUser, consumeVerificationToken, hashVerificationToken, prepareVerificationEmail } from './email-verification';
import { authenticateUser } from './authenticate-user';
import { createSession } from './create-session';
import { getSessionUser } from './get-session-user';
import { hashPassword } from './password';
import { UnverifiedEmailError } from './errors';

// Requires an explicitly approved, migrated isolated DB. Never configure an app DB.
async function fixture(run: (email: string, token: string, userId: number) => Promise<void>) {
  const email = `verify-${randomUUID()}@example.invalid`;
  try {
    const { token } = await registerUnverifiedUser(email, await hashPassword('FixturePassword123!'));
    const user = await db.orm.public.User.where({ email }).first();
    if (!user) throw new Error('Fixture creation failed.');
    await run(email, token, user.userId);
  } finally {
    const user = await db.orm.public.User.where({ email }).first();
    if (user) {
      await db.orm.public.Session.where({ userId: user.userId }).delete();
      await db.orm.public.User.where({ userId: user.userId }).delete();
    }
  }
}

it('stores only a hash for 30 minutes and allows auth only after single-use verification', async () => fixture(async (email, token, userId) => {
  const stored = await db.orm.public.EmailVerificationToken.where({ userId }).first();
  expect(stored?.tokenHash === token).toBe(false);
  expect(stored?.tokenHash === hashVerificationToken(token)).toBe(true);
  expect(new Date(stored!.expiresAt).getTime() - new Date(stored!.createdAt).getTime()).toBe(30 * 60 * 1000);
  expect((await db.orm.public.User.where({ userId }).first())?.emailVerifiedAt).toBeNull();
  await expect(authenticateUser(email, 'FixturePassword123!')).rejects.toBeInstanceOf(UnverifiedEmailError);
  await expect(createSession(userId)).rejects.toBeInstanceOf(UnverifiedEmailError);
  expect(await consumeVerificationToken(token)).toBe(true);
  expect(await consumeVerificationToken(token)).toBe(false);
  expect(await authenticateUser(email, 'FixturePassword123!')).toEqual({ userId, email });
  const session = await createSession(userId);
  expect(await getSessionUser(session.token)).toEqual({ userId, email });
}));

it('rejects expiry and replaces tokens on resend so the account can recover', async () => fixture(async (email, token, userId) => {
  await db.orm.public.EmailVerificationToken.where({ userId }).update({
    createdAt: new Date(Date.now() - 31 * 60_000).toISOString(),
    expiresAt: new Date(Date.now() - 60_000).toISOString(),
  });
  expect(await consumeVerificationToken(token)).toBe(false);
  const replacement = await prepareVerificationEmail(email);
  expect(replacement?.token === token).toBe(false);
  expect(await consumeVerificationToken(token)).toBe(false);
  expect(await consumeVerificationToken(replacement!.token)).toBe(true);
  expect(await prepareVerificationEmail(email)).toBeNull();
}));

it('has exactly one winner under concurrent token consumption', async () => fixture(async (_email, token) => {
  const results = await Promise.all([consumeVerificationToken(token), consumeVerificationToken(token)]);
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await consumeVerificationToken(token)).toBe(false);
}));

it('serializes resend against consumption without leaving a superseded token usable', async () => fixture(async (email, token) => {
  const [replacement, consumed] = await Promise.all([prepareVerificationEmail(email), consumeVerificationToken(token)]);
  if (consumed) expect(replacement).toBeNull();
  else {
    expect(replacement).not.toBeNull();
    expect(await consumeVerificationToken(replacement!.token)).toBe(true);
  }
  expect(await consumeVerificationToken(token)).toBe(false);
}));

it('does not replace the password or current token on duplicate registration', async () => fixture(async (email, token, userId) => {
  const original = await db.orm.public.User.where({ userId }).first();
  await expect(registerUnverifiedUser(email, 'different-hash')).rejects.toMatchObject({ sqlState: '23505' });
  const current = await db.orm.public.User.where({ userId }).first();
  expect(current?.passwordHash === original?.passwordHash).toBe(true);
  expect((await db.orm.public.EmailVerificationToken.where({ userId }).first())?.tokenHash === hashVerificationToken(token)).toBe(true);
}));
