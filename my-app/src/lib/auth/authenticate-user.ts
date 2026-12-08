
import 'server-only';
import { findUserByEmail } from "./find-user";
import { verifyPassword } from "./password";
import { UnverifiedEmailError } from './errors';

// A valid Argon2id hash used when no account password hash exists.
const dummyHashPromise = import("./password").then(
  ({ hashPassword }) => hashPassword("dummy-password-for-timing")
);

export async function authenticateUser(
  email: string,
  password: string
) {
  const user = await findUserByEmail(email);

  const passwordHash =
    user?.passwordHash ?? (await dummyHashPromise);

  const passwordMatches = await verifyPassword(
    password,
    passwordHash
  );

  if (!user || !user.passwordHash || !passwordMatches) {
    return null;
  }

  if (!user.emailVerifiedAt) throw new UnverifiedEmailError();
  return {
    userId: user.userId,
    email: user.email,
    // Server-only evidence for the locked session-creation recheck. Never serialize.
    passwordHash: user.passwordHash,
  };
}

export type AuthenticatedUser = NonNullable<
  Awaited<ReturnType<typeof authenticateUser>>
>;
;
