import 'server-only';
import { getDatabase } from "../../prisma/db";
import { StaleCredentialsError, UnverifiedEmailError } from './errors';
import {
  generateSessionToken,
  hashSessionToken,
} from "./session-token";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export async function createSession(userId: number, expectedPasswordHash: string) {
  const db = getDatabase();
  return db.transaction(async tx => {
    const [user] = await tx.query(db.raw.sql`
      SELECT "passwordHash", ("emailVerifiedAt" IS NOT NULL) AS verified
      FROM "public"."User" WHERE "userId" = ${userId} FOR UPDATE
    `.returnsRow({ passwordHash: 'pg/text@1', verified: 'pg/bool@1' }).build());
    if (!user?.verified) throw new UnverifiedEmailError();
    if (!expectedPasswordHash || user.passwordHash !== expectedPasswordHash) throw new StaleCredentialsError();
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);

    const expiresAt = new Date(
      Date.now() + SESSION_DURATION_MS
    ).toISOString();

    const session = await tx.orm.public.Session
      .select("sessionId", "expiresAt")
      .create({
        userId,
        tokenHash,
        expiresAt,
      });

    return {
      token,
      sessionId: session.sessionId,
      expiresAt: session.expiresAt,
    };
  });
}

export type CreatedSession = Awaited<
  ReturnType<typeof createSession>
>;
