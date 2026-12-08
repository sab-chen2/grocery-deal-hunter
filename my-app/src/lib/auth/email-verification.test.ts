import { beforeEach, expect, it, vi } from 'vitest';
import { createDatabase, getDatabase } from '../../prisma/db';
import { consumeVerificationToken, generateVerificationToken, hashVerificationToken,
  isVerificationToken, prepareVerificationEmail, registerUnverifiedUser } from './email-verification';

vi.mock('../../prisma/db', async importOriginal => ({
  ...await importOriginal<typeof import('../../prisma/db')>(), getDatabase: vi.fn(),
}));
// Real contract-bound SQL plans, mocked execution: no database connections or writes.
const builder = createDatabase('postgresql://test:test@127.0.0.1:1/blocked_test');
const query = vi.fn(); const execute = vi.fn(); const first = vi.fn(); const create = vi.fn();
const tx = { query, execute, orm: { public: { User: { select: () => ({ create }) } } } };
const database = { raw: builder.raw, transaction: vi.fn(async callback => callback(tx)),
  orm: { public: { EmailVerificationToken: { select: () => ({ where: () => ({ first }) }) } } } };
beforeEach(() => {
  vi.clearAllMocks(); query.mockReset(); execute.mockReset(); first.mockReset(); create.mockReset();
  execute.mockResolvedValue({ affectedRows: 1 });
  vi.mocked(getDatabase).mockReturnValue(database as unknown as ReturnType<typeof getDatabase>);
});

it('generates 256-bit tokens and hashes without storing plaintext', async () => {
  const a = generateVerificationToken(), b = generateVerificationToken();
  expect(isVerificationToken(a)).toBe(true); expect(a === b).toBe(false);
  expect(hashVerificationToken(a)).toHaveLength(64);
  create.mockResolvedValue({ userId: 7, email: 'fixture@example.invalid' });
  const result = await registerUnverifiedUser('fixture@example.invalid', 'password-hash');
  const plan = JSON.stringify(execute.mock.calls[0][0]);
  expect(plan.includes(result.token)).toBe(false);
  expect(plan.includes(hashVerificationToken(result.token))).toBe(true);
  expect(plan).toContain("INTERVAL '30 minutes'");
  expect(create).toHaveBeenCalledWith({ email: 'fixture@example.invalid', passwordHash: 'password-hash' });
});
it('propagates duplicate creation without writing a token or changing passwords', async () => {
  create.mockRejectedValue({ sqlState: '23505', constraint: 'User_email_key' });
  await expect(registerUnverifiedUser('fixture@example.invalid', 'hash')).rejects.toMatchObject({ sqlState: '23505' });
  expect(execute).not.toHaveBeenCalled();
});
it.each([null, { userId: 7, email: 'fixture@example.invalid', verified: true }])('does not issue for absent/verified users', async user => {
  query.mockResolvedValue(user ? [user] : []);
  expect(await prepareVerificationEmail('fixture@example.invalid')).toBeNull();
  expect(execute).not.toHaveBeenCalled();
});
it('locks before rotating the single stored token', async () => {
  query.mockResolvedValue([{ userId: 7, email: 'fixture@example.invalid', verified: false }]);
  await prepareVerificationEmail('fixture@example.invalid');
  expect(JSON.stringify(query.mock.calls[0][0])).toContain('FOR UPDATE');
  expect(JSON.stringify(execute.mock.calls[0][0])).toContain('ON CONFLICT');
  expect(query.mock.invocationCallOrder[0]).toBeLessThan(execute.mock.invocationCallOrder[0]);
});
it.each(['', 'bad', 'A'.repeat(44)])('rejects malformed token without DB access', async token => {
  expect(await consumeVerificationToken(token)).toBe(false);
  expect(getDatabase).not.toHaveBeenCalled();
});
it('rejects unknown/reused tokens without entering a mutation transaction', async () => {
  first.mockResolvedValue(null);
  expect(await consumeVerificationToken('A'.repeat(43))).toBe(false);
  expect(query).not.toHaveBeenCalled(); expect(execute).not.toHaveBeenCalled();
});
it('does not verify if token expired or was replaced while waiting for the user lock', async () => {
  first.mockResolvedValue({ userId: 7 });
  query.mockResolvedValueOnce([{ userId: 7, verified: false }]).mockResolvedValueOnce([]);
  expect(await consumeVerificationToken('A'.repeat(43))).toBe(false);
  expect(JSON.stringify(query.mock.calls[1][0])).toContain('clock_timestamp()');
  expect(execute).not.toHaveBeenCalled();
});
it('consumes and marks verified in the same transaction, after locking User', async () => {
  first.mockResolvedValue({ userId: 7 });
  query.mockResolvedValueOnce([{ userId: 7, verified: false }]).mockResolvedValueOnce([{ userId: 7 }]);
  expect(await consumeVerificationToken('A'.repeat(43))).toBe(true);
  expect(database.transaction).toHaveBeenCalledOnce();
  expect(JSON.stringify(query.mock.calls[0][0])).toContain('FOR UPDATE');
  expect(JSON.stringify(query.mock.calls[1][0])).toContain('DELETE');
  expect(JSON.stringify(execute.mock.calls[0][0])).toContain('emailVerifiedAt');
});
it('propagates a failed final update so the database transaction rolls back deletion', async () => {
  first.mockResolvedValue({ userId: 7 });
  query.mockResolvedValueOnce([{ userId: 7, verified: false }]).mockResolvedValueOnce([{ userId: 7 }]);
  execute.mockRejectedValue(new Error('fixture failure'));
  await expect(consumeVerificationToken('A'.repeat(43))).rejects.toThrow('fixture failure');
});

it('throws for a zero-row verification update so deletion is rolled back', async () => {
  first.mockResolvedValue({ userId: 7 });
  query.mockResolvedValueOnce([{ userId: 7, verified: false }]).mockResolvedValueOnce([{ userId: 7 }]);
  execute.mockResolvedValue({ affectedRows: 0 });
  await expect(consumeVerificationToken('A'.repeat(43))).rejects.toThrow('Verification update failed.');
});
