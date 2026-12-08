import { beforeEach, expect, it, vi } from 'vitest';
import { createDatabase, getDatabase } from '../../prisma/db';
import { generateResetToken, hashResetToken, preparePasswordReset, resetPassword } from './password-reset';
import { hashPassword } from './password';

vi.mock('../../prisma/db', async original => ({ ...await original<typeof import('../../prisma/db')>(), getDatabase: vi.fn() }));
vi.mock('./password', () => ({ hashPassword: vi.fn(async () => 'new-password-hash') }));
const builder = createDatabase('postgresql://test:test@127.0.0.1:1/blocked_test');
const query = vi.fn(), execute = vi.fn(), first = vi.fn();
const transaction = vi.fn(async callback => callback({ query, execute }));
const database = { raw: builder.raw, transaction, orm: { public: { PasswordResetToken: { select: () => ({ where: () => ({ first }) }) } } } };
beforeEach(() => {
  vi.clearAllMocks(); query.mockReset(); execute.mockReset(); first.mockReset();
  execute.mockResolvedValue({ affectedRows: 1 });
  vi.mocked(getDatabase).mockReturnValue(database as unknown as ReturnType<typeof getDatabase>);
});
it('generates independent 256-bit reset tokens and persists only hashes with 30-minute expiry', async () => {
  const a = generateResetToken(), b = generateResetToken();
  expect(/^[A-Za-z0-9_-]{43}$/.test(a)).toBe(true); expect(a === b).toBe(false);
  expect(hashResetToken(a)).toHaveLength(64);
  query.mockResolvedValue([{ userId: 7, email: 'fixture@example.invalid', eligible: true }]);
  const result = await preparePasswordReset('fixture@example.invalid');
  const plan = JSON.stringify(execute.mock.calls[0][0]);
  expect(plan.includes(result!.token)).toBe(false); expect(plan.includes(hashResetToken(result!.token))).toBe(true);
  expect(plan).toContain("INTERVAL '30 minutes'"); expect(plan).toContain('ON CONFLICT');
  expect(JSON.stringify(query.mock.calls[0][0])).toContain('FOR UPDATE');
});
it.each([{ rows: [] }, { rows: [{ userId: 7, eligible: false }] }])('does not enroll unknown/passwordless accounts', async ({ rows }) => {
  query.mockResolvedValue(rows); expect(await preparePasswordReset('fixture@example.invalid')).toBeNull();
  expect(execute).not.toHaveBeenCalled();
});
it('does not require verified status to issue a password reset', async () => {
  query.mockResolvedValue([{ userId: 7, email: 'fixture@example.invalid', eligible: true }]);
  expect(await preparePasswordReset('fixture@example.invalid')).not.toBeNull();
  expect(JSON.stringify(query.mock.calls[0][0])).not.toContain('emailVerifiedAt');
});
it('rejects malformed and unknown tokens before hashing or mutation', async () => {
  expect(await resetPassword('bad', 'password')).toBe(false); expect(getDatabase).not.toHaveBeenCalled();
  first.mockResolvedValue(null); expect(await resetPassword('A'.repeat(43), 'password')).toBe(false);
  expect(hashPassword).not.toHaveBeenCalled(); expect(transaction).not.toHaveBeenCalled();
});
it.each(['expired', 'replaced', 'replayed'])('rejects %s token after acquiring lock', async () => {
  first.mockResolvedValue({ userId: 7 });
  query.mockResolvedValueOnce([{ userId: 7, eligible: true }]).mockResolvedValueOnce([]);
  expect(await resetPassword('A'.repeat(43), 'new-password')).toBe(false);
  expect(execute).not.toHaveBeenCalled();
  expect(JSON.stringify(query.mock.calls[1][0])).toContain('clock_timestamp()');
});
it('updates password, consumes token and revokes only affected sessions in one transaction', async () => {
  first.mockResolvedValue({ userId: 7 });
  query.mockResolvedValueOnce([{ userId: 7, eligible: true }]).mockResolvedValueOnce([{ userId: 7 }]);
  expect(await resetPassword('A'.repeat(43), 'new-password')).toBe(true);
  expect(transaction).toHaveBeenCalledOnce();
  expect(vi.mocked(hashPassword).mock.invocationCallOrder[0]).toBeLessThan(transaction.mock.invocationCallOrder[0]);
  expect(JSON.stringify(query.mock.calls[0][0])).toContain('FOR UPDATE');
  expect(JSON.stringify(query.mock.calls[1][0])).toContain('DELETE');
  expect(JSON.stringify(execute.mock.calls[0][0])).toContain('passwordHash');
  expect(JSON.stringify(execute.mock.calls[0][0])).not.toContain('emailVerifiedAt');
  expect(JSON.stringify(execute.mock.calls[1][0])).toContain('DELETE FROM');
  expect(JSON.stringify(execute.mock.calls[1][0])).toContain('Session');
  expect(JSON.stringify(execute.mock.calls[1][0])).toContain('WHERE');
  expect(JSON.stringify(execute.mock.calls[1][0])).toContain('userId');
});
it.each(['update', 'revocation'])('propagates %s failure to roll back the whole transaction', async stage => {
  first.mockResolvedValue({ userId: 7 });
  query.mockResolvedValueOnce([{ userId: 7, eligible: true }]).mockResolvedValueOnce([{ userId: 7 }]);
  if (stage === 'update') execute.mockResolvedValueOnce({ affectedRows: 0 });
  else execute.mockResolvedValueOnce({ affectedRows: 1 }).mockRejectedValueOnce(new Error('fixture failure'));
  await expect(resetPassword('A'.repeat(43), 'new-password')).rejects.toThrow();
});
