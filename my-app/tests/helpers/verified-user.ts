// Integration fixtures only. Production registration always leaves users unverified.
import { createUser } from '../../src/lib/auth/register-user';
import { db } from '../../src/prisma/db';

export async function createVerifiedUser(email: string, passwordHash: string) {
  const user = await createUser(email, passwordHash);
  await db.orm.public.User.where({ userId: user.userId }).update({ emailVerifiedAt: new Date().toISOString() });
  return user;
}
