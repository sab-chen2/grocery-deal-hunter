import { beforeEach, expect, it, vi } from 'vitest';
import { createDatabase, getDatabase } from '../../prisma/db';
import { createSession } from './create-session';
import { StaleCredentialsError, UnverifiedEmailError } from './errors';
vi.mock('../../prisma/db', async original => ({ ...await original<typeof import('../../prisma/db')>(), getDatabase: vi.fn() }));
const builder = createDatabase('postgresql://test:test@127.0.0.1:1/blocked_test');
const query = vi.fn(), create = vi.fn();
const transaction = vi.fn(async callback => callback({ query, orm: { public: { Session: { select: () => ({ create }) } } } }));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getDatabase).mockReturnValue({ raw: builder.raw, transaction } as unknown as ReturnType<typeof getDatabase>);
});
it('rejects stale authenticated passwords after locking the user, without inserting a session', async () => {
  query.mockResolvedValue([{ verified: true, passwordHash: 'changed-by-reset' }]);
  await expect(createSession(7, 'old-hash')).rejects.toBeInstanceOf(StaleCredentialsError);
  expect(create).not.toHaveBeenCalled(); expect(JSON.stringify(query.mock.calls[0][0])).toContain('FOR UPDATE');
});
it('rejects unverified/passwordless/missing users without inserting a session', async () => {
  query.mockResolvedValue([{ verified: false, passwordHash: 'old-hash' }]);
  await expect(createSession(7, 'old-hash')).rejects.toBeInstanceOf(UnverifiedEmailError);
  query.mockResolvedValue([{ verified: true, passwordHash: null }]);
  await expect(createSession(7, 'old-hash')).rejects.toBeInstanceOf(StaleCredentialsError);
  query.mockResolvedValue([]);
  await expect(createSession(7, 'old-hash')).rejects.toBeInstanceOf(UnverifiedEmailError);
  expect(create).not.toHaveBeenCalled();
});
it('inserts the session under the same transaction only after password recheck', async () => {
  query.mockResolvedValue([{ verified: true, passwordHash: 'current-hash' }]);
  create.mockResolvedValue({ sessionId: 1, expiresAt: new Date().toISOString() });
  await createSession(7, 'current-hash');
  expect(transaction).toHaveBeenCalledOnce(); expect(create).toHaveBeenCalledOnce();
  expect(query.mock.invocationCallOrder[0]).toBeLessThan(create.mock.invocationCallOrder[0]);
  const input = create.mock.calls[0][0]; expect(input.userId).toBe(7); expect(input.tokenHash).toHaveLength(64);
});
