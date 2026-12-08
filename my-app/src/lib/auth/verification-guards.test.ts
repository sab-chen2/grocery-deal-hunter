import { beforeEach, expect, it, vi } from 'vitest';
import { authenticateUser } from './authenticate-user';
import { createSession } from './create-session';
import { getSessionUser } from './get-session-user';
import { findUserByEmail } from './find-user';
import { verifyPassword } from './password';
import { findSessionByToken } from './find-session';
import { UnverifiedEmailError } from './errors';

const mock = vi.hoisted(() => ({ user: vi.fn(), session: vi.fn() }));
vi.mock('../../prisma/db', async importOriginal => {
  const original = await importOriginal<typeof import('../../prisma/db')>();
  const builder = original.createDatabase('postgresql://test:test@127.0.0.1:1/blocked_test');
  return { getDatabase: () => ({ raw: builder.raw, transaction: async (callback: (tx: unknown) => unknown) => callback({
    query: async () => { const user = await mock.user(); return user ? [{ ...user, verified: !!user.emailVerifiedAt }] : []; },
    orm: { public: { Session: { select: () => ({ create: mock.session }) } } },
  }) }), db: { orm: { public: {
  User: { select: () => ({ where: () => ({ first: mock.user }) }) },
  Session: { select: () => ({ create: mock.session }) },
} } } }; });
vi.mock('./find-user', () => ({ findUserByEmail: vi.fn() }));
vi.mock('./find-session', () => ({ findSessionByToken: vi.fn() }));
vi.mock('./password', () => ({ verifyPassword: vi.fn(), hashPassword: vi.fn(async () => 'fixture-dummy-hash') }));
const user = { userId: 1, email: 'fixture@example.invalid', passwordHash: 'fixture-hash', emailVerifiedAt: null };
beforeEach(() => { vi.clearAllMocks(); vi.mocked(verifyPassword).mockResolvedValue(true); });

it('reveals unverified status only after a correct password', async () => {
  vi.mocked(findUserByEmail).mockResolvedValue(user);
  await expect(authenticateUser(user.email, 'fixture-password')).rejects.toBeInstanceOf(UnverifiedEmailError);
  vi.mocked(verifyPassword).mockResolvedValue(false);
  expect(await authenticateUser(user.email, 'wrong-password')).toBeNull();
});
it('uses the normal verified login result after verification', async () => {
  vi.mocked(findUserByEmail).mockResolvedValue({ ...user, emailVerifiedAt: new Date().toISOString() });
  expect(await authenticateUser(user.email, 'fixture-password')).toEqual({ userId: 1, email: user.email, passwordHash: user.passwordHash });
});
it('keeps absent account failures generic', async () => {
  vi.mocked(findUserByEmail).mockResolvedValue(null);
  expect(await authenticateUser(user.email, 'fixture-password')).toBeNull();
  expect(verifyPassword).toHaveBeenCalled();
});
it('prevents direct creation of a session for an unverified user', async () => {
  mock.user.mockResolvedValue(user);
  await expect(createSession(1, user.passwordHash)).rejects.toBeInstanceOf(UnverifiedEmailError);
  expect(mock.session).not.toHaveBeenCalled();
});
it('rejects existing session cookies for an unverified account without deleting data', async () => {
  vi.mocked(findSessionByToken).mockResolvedValue({ userId: 1, sessionId: 2 });
  mock.user.mockResolvedValue(user);
  expect(await getSessionUser('fixture-existing-token')).toBeNull();
});
