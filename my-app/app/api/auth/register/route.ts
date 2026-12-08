import { after, NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@/src/lib/validation/register";
import { hashPassword } from "@/src/lib/auth/password";
import { registerUnverifiedUser } from "@/src/lib/auth/email-verification";
import { deliverVerificationEmail, getVerificationOrigin } from "@/src/lib/auth/verification-email";
import { isDuplicateEmailError } from "@/src/lib/auth/errors";
import { checkRateLimit } from "@/src/lib/rate-limit/check-rate-limit";
import { getClientIdentifier } from "@/src/lib/rate-limit/client-identifier";
import { validateOrigin } from "@/src/lib/security/validate-origin";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};
export const maxDuration = 90;

const REGISTRATION_RESPONSE = {
  message:
    "Registration request processed. If eligible, check your email to verify your account.",
};

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) {
    return NextResponse.json(
      { error: "Forbidden origin" },
      {
        status: 403,
        headers: NO_STORE_HEADERS,
      }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      {
        status: 400,
        headers: NO_STORE_HEADERS,
      }
    );
  }

  const result = registerSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      {
        error: "Invalid registration data",
        details: result.error.flatten(),
      },
      {
        status: 400,
        headers: NO_STORE_HEADERS,
      }
    );
  }

  try {
    const clientIdentifier = getClientIdentifier(request);

    const rateLimit = await checkRateLimit(
      "register",
      clientIdentifier
    );

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many registration attempts. Please try again later.",
        },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        }
      );
    }

    getVerificationOrigin();
    const passwordHash = await hashPassword(result.data.password);

    const verification = await registerUnverifiedUser(result.data.email, passwordHash);
    after(() => deliverVerificationEmail(verification));

    return NextResponse.json(
      REGISTRATION_RESPONSE,
      {
        status: 200,
        headers: NO_STORE_HEADERS,
      }
    );
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      return NextResponse.json(
        REGISTRATION_RESPONSE,
        {
          status: 200,
          headers: NO_STORE_HEADERS,
        }
      );
    }

    return NextResponse.json(
      { error: "Registration failed" },
      {
        status: 500,
        headers: NO_STORE_HEADERS,
      }
    );
  }
}
