import 'server-only';
import { randomBytes, createHash } from 'node:crypto';
import { getDatabase } from '../../prisma/db';

export type VerificationEmail = { email: string; token: string };
type Database = ReturnType<typeof getDatabase>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export function generateVerificationToken() { return randomBytes(32).toString('base64url'); }
export function hashVerificationToken(token: string) { return createHash('sha256').update(token).digest('hex'); }
export function isVerificationToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);
}

async function writeToken(db: Database, tx: Transaction, userId: number, token: string) {
  await tx.execute(db.raw.sql`
    INSERT INTO "public"."EmailVerificationToken" ("userId", "tokenHash", "createdAt", "expiresAt")
    VALUES (${userId}, ${hashVerificationToken(token)}, statement_timestamp(), statement_timestamp() + INTERVAL '30 minutes')
    ON CONFLICT ("userId") DO UPDATE SET
      "tokenHash" = EXCLUDED."tokenHash", "createdAt" = EXCLUDED."createdAt", "expiresAt" = EXCLUDED."expiresAt"
  `.affectedCount().build());
}

export async function registerUnverifiedUser(email: string, passwordHash: string): Promise<VerificationEmail> {
  const db = getDatabase();
  const token = generateVerificationToken();
  return db.transaction(async tx => {
    const user = await tx.orm.public.User.select('userId', 'email').create({ email, passwordHash });
    await writeToken(db, tx, user.userId, token);
    return { email: user.email, token };
  });
}

export async function prepareVerificationEmail(email: string): Promise<VerificationEmail | null> {
  const db = getDatabase();
  return db.transaction(async tx => {
    const [user] = await tx.query(db.raw.sql`
      SELECT "userId", "email", ("emailVerifiedAt" IS NOT NULL) AS verified
      FROM "public"."User" WHERE "email" = ${email} FOR UPDATE
    `.returnsRow({ userId: 'pg/int4@1', email: 'pg/text@1', verified: 'pg/bool@1' }).build());
    if (!user || user.verified) return null;
    const token = generateVerificationToken();
    await writeToken(db, tx, user.userId, token);
    return { email: user.email, token };
  });
}

export async function consumeVerificationToken(token: string): Promise<boolean> {
  if (!isVerificationToken(token)) return false;
  const db = getDatabase();
  const tokenHash = hashVerificationToken(token);
  const current = await db.orm.public.EmailVerificationToken.select('userId').where({ tokenHash }).first();
  if (!current) return false;
  return db.transaction(async tx => {
    // Resend and consumption lock User first, then touch its token, in the same order.
    const [user] = await tx.query(db.raw.sql`
      SELECT "userId", ("emailVerifiedAt" IS NOT NULL) AS verified
      FROM "public"."User" WHERE "userId" = ${current.userId} FOR UPDATE
    `.returnsRow({ userId: 'pg/int4@1', verified: 'pg/bool@1' }).build());
    if (!user || user.verified) return false;
    const consumed = await tx.query(db.raw.sql`
      DELETE FROM "public"."EmailVerificationToken" WHERE "userId" = ${user.userId}
      AND "tokenHash" = ${tokenHash} AND "expiresAt" > clock_timestamp() RETURNING "userId"
    `.returnsRow({ userId: 'pg/int4@1' }).build());
    if (consumed.length !== 1) return false;
    const updated = await tx.execute(db.raw.sql`
      UPDATE "public"."User" SET "emailVerifiedAt" = clock_timestamp(), "updatedAt" = clock_timestamp()
      WHERE "userId" = ${user.userId}
    `.affectedCount().build());
    if (updated.affectedRows !== 1) throw new Error('Verification update failed.');
    return true;
  });
}
