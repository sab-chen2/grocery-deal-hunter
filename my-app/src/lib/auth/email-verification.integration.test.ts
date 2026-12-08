import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '../../prisma/db';
import { registerUnverifiedUser, consumeVerificationToken, hashVerificationToken, prepareVerificationEmail } from './email-verification';
import { authenticateUser } from './authenticate-user';
import { createSession } from './create-session';
import { getSessionUser } from './get-session-user';
import { hashPassword } from './password';
import { UnverifiedEmailError } from './errors';
import { deliverVerificationEmail, resendVerificationEmail } from './verification-email';
import { sendEmail } from '../email/send-email';
import { generateSessionToken, hashSessionToken } from './session-token';

vi.mock('../email/send-email', () => ({ sendEmail: vi.fn() }));
beforeEach(() => { vi.resetAllMocks(); vi.stubEnv('APP_ORIGIN', 'https://groceries.example'); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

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
  await expect(createSession(userId, (await db.orm.public.User.where({ userId }).first())!.passwordHash!)).rejects.toBeInstanceOf(UnverifiedEmailError);
  expect(await consumeVerificationToken(token)).toBe(true);
  expect(await consumeVerificationToken(token)).toBe(false);
  expect(await authenticateUser(email, 'FixturePassword123!')).toMatchObject({ userId, email });
  const session = await createSession(userId, (await db.orm.public.User.where({ userId }).first())!.passwordHash!);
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

it('preserves an unverified account after Azure failure and recovers through real DB-backed resend', async () => fixture(async (email, token, userId) => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(sendEmail).mockRejectedValueOnce(new Error('fixture provider failure'));
  await expect(deliverVerificationEmail({ email, token })).resolves.toBeUndefined();
  expect(warn).toHaveBeenCalledExactlyOnceWith('[auth] Verification email delivery failed; resend is available.');
  const failed = await db.orm.public.EmailVerificationToken.where({ userId }).first();
  expect(failed?.tokenHash === hashVerificationToken(token)).toBe(true);
  expect((await db.orm.public.User.where({ userId }).first())?.emailVerifiedAt).toBeNull();
  await resendVerificationEmail(email);
  expect(sendEmail).toHaveBeenCalledTimes(2);
  const text = vi.mocked(sendEmail).mock.calls[1][0].plainText;
  const link = text.match(/https:\/\/\S+/)?.[0];
  if (!link) throw new Error('Mock email did not contain a link.');
  const replacement = new URLSearchParams(new URL(link).hash.slice(1)).get('token');
  if (!replacement) throw new Error('Mock link did not contain a token.');
  expect(replacement === token).toBe(false);
  expect(await consumeVerificationToken(token)).toBe(false);
  expect(await consumeVerificationToken(replacement)).toBe(true);
}));

it('rejects an unverified account cookie while preserving its session row', async () => fixture(async (_email, _token, userId) => {
  const token = generateSessionToken();
  const session = await db.orm.public.Session.create({ userId, tokenHash: hashSessionToken(token),
    expiresAt: new Date(Date.now() + 60_000).toISOString() });
  expect(await getSessionUser(token)).toBeNull();
  expect(await db.orm.public.Session.where({ sessionId: session.sessionId }).first()).not.toBeNull();
}));

it('enforces token primary/unique keys, foreign key, expiry check and cascade', async () => fixture(async (_email, token, userId) => {
  const stored = await db.orm.public.EmailVerificationToken.where({ userId }).first();
  await expect(db.orm.public.EmailVerificationToken.create({ userId, tokenHash: 'f'.repeat(64),
    expiresAt: new Date(Date.now() + 30 * 60_000).toISOString() })).rejects.toMatchObject({ sqlState: '23505' });
  await expect(db.orm.public.EmailVerificationToken.create({ userId: -999999, tokenHash: 'e'.repeat(64),
    expiresAt: new Date(Date.now() + 30 * 60_000).toISOString() })).rejects.toMatchObject({ sqlState: '23503' });
  await expect(db.orm.public.EmailVerificationToken.where({ userId }).update({
    expiresAt: new Date(new Date(stored!.createdAt).getTime() - 1000).toISOString(),
  })).rejects.toMatchObject({ sqlState: '23514' });
  await fixture(async (_secondEmail, _secondToken, secondUserId) => {
    await expect(db.orm.public.EmailVerificationToken.where({ userId: secondUserId }).update({
      tokenHash: hashVerificationToken(token),
    })).rejects.toMatchObject({ sqlState: '23505' });
    await db.orm.public.User.where({ userId: secondUserId }).delete();
    expect(await db.orm.public.EmailVerificationToken.where({ userId: secondUserId }).first()).toBeNull();
  });
}));
