import 'server-only';
import { randomBytes, createHash } from 'node:crypto';
import { getDatabase } from '../../prisma/db';
import { hashPassword } from './password';

export function generateResetToken() { return randomBytes(32).toString('base64url'); }
export function hashResetToken(token: string) { return createHash('sha256').update(token).digest('hex'); }
export function isResetToken(token: unknown): token is string { return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token); }

export async function preparePasswordReset(email: string) {
  const db = getDatabase();
  return db.transaction(async tx => {
    const [user] = await tx.query(db.raw.sql`
      SELECT "userId", "email", ("passwordHash" IS NOT NULL) AS eligible
      FROM "public"."User" WHERE "email" = ${email} FOR UPDATE
    `.returnsRow({ userId: 'pg/int4@1', email: 'pg/text@1', eligible: 'pg/bool@1' }).build());
    if (!user?.eligible) return null;
    const token = generateResetToken();
    await tx.execute(db.raw.sql`
      INSERT INTO "public"."PasswordResetToken" ("userId", "tokenHash", "createdAt", "expiresAt")
      VALUES (${user.userId}, ${hashResetToken(token)}, statement_timestamp(), statement_timestamp() + INTERVAL '30 minutes')
      ON CONFLICT ("userId") DO UPDATE SET "tokenHash" = EXCLUDED."tokenHash",
        "createdAt" = EXCLUDED."createdAt", "expiresAt" = EXCLUDED."expiresAt"
    `.affectedCount().build());
    return { email: user.email, token };
  });
}

export async function resetPassword(token: string, password: string): Promise<boolean> {
  if (!isResetToken(token)) return false;
  const db = getDatabase();
  const tokenHash = hashResetToken(token);
  const current = await db.orm.public.PasswordResetToken.select('userId').where({ tokenHash }).first();
  if (!current) return false;
  // Expensive hashing happens before acquiring locks. Recheck token/expiry under lock.
  const passwordHash = await hashPassword(password);
  return db.transaction(async tx => {
    const [user] = await tx.query(db.raw.sql`
      SELECT "userId", ("passwordHash" IS NOT NULL) AS eligible
      FROM "public"."User" WHERE "userId" = ${current.userId} FOR UPDATE
    `.returnsRow({ userId: 'pg/int4@1', eligible: 'pg/bool@1' }).build());
    if (!user?.eligible) return false;
    const consumed = await tx.query(db.raw.sql`
      DELETE FROM "public"."PasswordResetToken" WHERE "userId" = ${user.userId}
      AND "tokenHash" = ${tokenHash} AND "expiresAt" > clock_timestamp() RETURNING "userId"
    `.returnsRow({ userId: 'pg/int4@1' }).build());
    if (consumed.length !== 1) return false;
    const updated = await tx.execute(db.raw.sql`
      UPDATE "public"."User" SET "passwordHash" = ${passwordHash}, "updatedAt" = clock_timestamp()
      WHERE "userId" = ${user.userId}
    `.affectedCount().build());
    if (updated.affectedRows !== 1) throw new Error('Password reset failed.');
    await tx.execute(db.raw.sql`DELETE FROM "public"."Session" WHERE "userId" = ${user.userId}`.affectedCount().build());
    return true;
  });
}
