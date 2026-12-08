// Run only after explicit approval to migrate the isolated test database. Azure mocked.
import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it, vi } from 'vitest';
import { db, getDatabase } from '../../prisma/db';
import { hashPassword, verifyPassword } from './password';
import { preparePasswordReset, resetPassword } from './password-reset';
import { authenticateUser } from './authenticate-user';
import { createSession } from './create-session';
import { getSessionUser } from './get-session-user';
import { requestPasswordReset } from './password-reset-email';
import { sendEmail } from '../email/send-email';
import { StaleCredentialsError, UnverifiedEmailError } from './errors';
vi.mock('../email/send-email', () => ({ sendEmail: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
async function fixture(run: (user: { userId: number; email: string; passwordHash: string }) => Promise<void>, verified = true) {
  const passwordHash = await hashPassword('OriginalPassword123!');
  const user = await db.orm.public.User.create({ email: `recovery-${randomUUID()}@example.invalid`, passwordHash,
    emailVerifiedAt: verified ? new Date().toISOString() : null });
  try { await run({ ...user, passwordHash }); }
  finally {
    await db.orm.public.Session.where({ userId: user.userId }).delete();
    await db.orm.public.User.where({ userId: user.userId }).delete();
  }
}
it('changes only the target password, revokes target sessions, preserves verification and guest/other sessions', async () => fixture(async user => {
  await fixture(async other => {
    const session = await createSession(user.userId, user.passwordHash);
    const secondSession = await createSession(user.userId, user.passwordHash);
    const otherSession = await createSession(other.userId, other.passwordHash);
    const guest = await db.orm.public.Session.create({ expiresAt: new Date(Date.now() + 60_000).toISOString() });
    try {
      const before = await db.orm.public.User.where({ userId: user.userId }).first();
      const reset = await preparePasswordReset(user.email);
      const stored = await db.orm.public.PasswordResetToken.where({ userId: user.userId }).first();
      expect(stored?.tokenHash === reset!.token).toBe(false);
      expect(new Date(stored!.expiresAt).getTime() - new Date(stored!.createdAt).getTime()).toBe(30 * 60 * 1000);
      expect(await resetPassword(reset!.token, 'ChangedPassword123!')).toBe(true);
      expect(await resetPassword(reset!.token, 'AnotherPassword123!')).toBe(false);
      expect(await authenticateUser(user.email, 'OriginalPassword123!')).toBeNull();
      expect(await authenticateUser(user.email, 'ChangedPassword123!')).toMatchObject({ userId: user.userId });
      expect(await getSessionUser(session.token)).toBeNull();
      expect(await getSessionUser(secondSession.token)).toBeNull();
      expect(await getSessionUser(otherSession.token)).not.toBeNull();
      expect(await db.orm.public.Session.where({ sessionId: guest.sessionId }).first()).not.toBeNull();
      expect((await db.orm.public.User.where({ userId: user.userId }).first())?.emailVerifiedAt).toBe(before?.emailVerifiedAt);
    } finally { await db.orm.public.Session.where({ sessionId: guest.sessionId }).delete(); }
  });
}));
it('rolls back password update, token consumption and session revocation after a transaction failure', async () => fixture(async user => {
  const session = await createSession(user.userId, user.passwordHash);
  const reset = await preparePasswordReset(user.email);
  const beforeUser = await db.orm.public.User.where({ userId: user.userId }).first();
  const beforeToken = await db.orm.public.PasswordResetToken.where({ userId: user.userId }).first();
  const database = getDatabase();
  const originalTransaction = database.transaction.bind(database);
  // Real PostgreSQL transaction: fail after the callback made every reset mutation.
  const injected = vi.spyOn(database, 'transaction').mockImplementation(callback => originalTransaction(async tx => {
    await callback(tx);
    throw new Error('injected rollback fixture');
  }));
  try { await expect(resetPassword(reset!.token, 'ChangedPassword123!')).rejects.toThrow('injected rollback fixture'); }
  finally { injected.mockRestore(); }
  expect(JSON.stringify(await db.orm.public.User.where({ userId: user.userId }).first()) === JSON.stringify(beforeUser)).toBe(true);
  expect(JSON.stringify(await db.orm.public.PasswordResetToken.where({ userId: user.userId }).first()) === JSON.stringify(beforeToken)).toBe(true);
  expect(await getSessionUser(session.token)).not.toBeNull();
  expect(await resetPassword(reset!.token, 'ChangedPassword123!')).toBe(true);
}));
it('preserves unverified status after recovery and excludes passwordless accounts', async () => fixture(async user => {
  const reset = await preparePasswordReset(user.email);
  expect(await resetPassword(reset!.token, 'ChangedPassword123!')).toBe(true);
  await expect(authenticateUser(user.email, 'ChangedPassword123!')).rejects.toBeInstanceOf(UnverifiedEmailError);
  expect((await db.orm.public.User.where({ userId: user.userId }).first())?.emailVerifiedAt).toBeNull();
  await db.orm.public.User.where({ userId: user.userId }).update({ passwordHash: null });
  expect(await preparePasswordReset(user.email)).toBeNull();
}, false));
it('replaces prior tokens and enforces database expiry', async () => fixture(async user => {
  const old = await preparePasswordReset(user.email), current = await preparePasswordReset(user.email);
  expect(await resetPassword(old!.token, 'ChangedPassword123!')).toBe(false);
  await db.orm.public.PasswordResetToken.where({ userId: user.userId }).update({
    createdAt: new Date(Date.now() - 60_000).toISOString(), expiresAt: new Date(Date.now() - 1000).toISOString(),
  });
  expect(await resetPassword(current!.token, 'ChangedPassword123!')).toBe(false);
  expect(await verifyPassword('OriginalPassword123!', (await db.orm.public.User.where({ userId: user.userId }).first())!.passwordHash!)).toBe(true);
}));
it('allows exactly one winner for concurrent consumption', async () => fixture(async user => {
  const reset = await preparePasswordReset(user.email);
  const outcomes = await Promise.all([resetPassword(reset!.token, 'FirstPassword123!'), resetPassword(reset!.token, 'SecondPassword123!')]);
  expect(outcomes.filter(Boolean)).toHaveLength(1);
}));
it('serializes concurrent issuance so only one replacement token survives', async () => fixture(async user => {
  const tokens = await Promise.all([preparePasswordReset(user.email), preparePasswordReset(user.email)]);
  const outcomes = await Promise.all(tokens.map(token => resetPassword(token!.token, 'ChangedPassword123!')));
  expect(outcomes.filter(Boolean)).toHaveLength(1);
}));
it('serializes reset against replacement requests without deadlock or stale token reuse', async () => fixture(async user => {
  const initial = await preparePasswordReset(user.email);
  const [consumed, replacement] = await Promise.all([
    resetPassword(initial!.token, 'IntermediatePassword123!'), preparePasswordReset(user.email),
  ]);
  expect(typeof consumed).toBe('boolean');
  expect(await resetPassword(initial!.token, 'StalePassword123!')).toBe(false);
  expect(await resetPassword(replacement!.token, 'FinalPassword123!')).toBe(true);
  expect(await authenticateUser(user.email, 'FinalPassword123!')).toMatchObject({ userId: user.userId });
}));
it('rejects login authenticated before reset and removes sessions created before reset', async () => fixture(async user => {
  const authenticated = await authenticateUser(user.email, 'OriginalPassword123!');
  const reset = await preparePasswordReset(user.email);
  await resetPassword(reset!.token, 'ChangedPassword123!');
  await expect(createSession(user.userId, authenticated!.passwordHash)).rejects.toBeInstanceOf(StaleCredentialsError);
}));
it('coordinates concurrent login/session insertion with reset without a surviving old-password session', async () => fixture(async user => {
  const reset = await preparePasswordReset(user.email);
  const outcomes = await Promise.allSettled([createSession(user.userId, user.passwordHash), resetPassword(reset!.token, 'ChangedPassword123!')]);
  expect(outcomes[1]).toEqual({ status: 'fulfilled', value: true });
  expect(await db.orm.public.Session.where({ userId: user.userId }).all()).toHaveLength(0);
}));
it('allows recovery after mocked Azure failure without changing password on request', async () => fixture(async user => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const previousOrigin = process.env.APP_ORIGIN;
  process.env.APP_ORIGIN = 'https://groceries.example';
  try {
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error('fixture delivery failure'));
    await requestPasswordReset(user.email);
    expect((await db.orm.public.User.where({ userId: user.userId }).first())?.passwordHash).toBe(user.passwordHash);
    await requestPasswordReset(user.email);
    const message = vi.mocked(sendEmail).mock.calls[1][0].plainText;
    const url = new URL(message.match(/https:\/\/\S+/)![0]);
    const token = new URLSearchParams(url.hash.slice(1)).get('token')!;
    expect(await resetPassword(token, 'ChangedPassword123!')).toBe(true);
  } finally { warn.mockRestore(); if (previousOrigin === undefined) delete process.env.APP_ORIGIN; else process.env.APP_ORIGIN = previousOrigin; }
}));
