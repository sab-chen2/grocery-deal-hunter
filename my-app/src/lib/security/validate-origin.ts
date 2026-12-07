import "server-only";
import type { NextRequest } from "next/server";

export function validateOrigin(request: NextRequest): boolean {
  const configuredOrigin = process.env.APP_ORIGIN;
  const requestOrigin = request.headers.get("origin");

  function reject(reason: string): false {
    if (process.env.NODE_ENV === "development") {
      // Classify local failures without logging origins, credentials, cookies or request bodies.
      console.warn("[auth] Origin validation rejected", {
        reason,
        originPresent: !!requestOrigin,
        localhostOrigin: requestOrigin === "http://localhost:3000",
        loopbackOrigin: requestOrigin === "http://127.0.0.1:3000",
      });
    }
    return false;
  }

  // Fail closed if the trusted origin is not configured.
  if (!configuredOrigin) {
    return reject("configuration-missing");
  }

  // Reject requests without an Origin header.
  if (!requestOrigin) {
    return reject("origin-missing");
  }

  try {
    const trustedOrigin = new URL(configuredOrigin);
    const suppliedOrigin = new URL(requestOrigin);

    // Require a complete, canonical origin rather than a URL
    // containing a path, query string, or credentials.
    if (
      configuredOrigin !== trustedOrigin.origin ||
      requestOrigin !== suppliedOrigin.origin
    ) {
      return reject("noncanonical-origin");
    }

    // Compare the complete origin: scheme, hostname, and port.
    return suppliedOrigin.origin === trustedOrigin.origin || reject("origin-mismatch");
  } catch {
    // Reject malformed origin values.
    return reject("malformed-origin");
  }
}
