import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { validateOrigin } from "./validate-origin";

describe("validateOrigin", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("diagnoses a local hostname mismatch without exposing configuration or request secrets", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const request = new NextRequest("http://127.0.0.1:3000/api/auth/register", {
      method: "POST",
      headers: { Origin: "http://127.0.0.1:3000", Cookie: "session=private-cookie" },
      body: JSON.stringify({ password: "private-password" }),
    });
    expect(validateOrigin(request)).toBe(false);
    expect(warn).toHaveBeenCalledExactlyOnceWith("[auth] Origin validation rejected", {
      reason: "origin-mismatch", originPresent: true, localhostOrigin: false, loopbackOrigin: true,
    });
  });

  it("does not emit origin diagnostics in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(validateOrigin(new NextRequest("http://localhost:3000/api/auth/register", { method: "POST" }))).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it("accepts requests from the configured origin", () => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");

    const request = new NextRequest(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
        },
      }
    );

    expect(validateOrigin(request)).toBe(true);
  });

  it("rejects requests from a different origin", () => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");

    const request = new NextRequest(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
        headers: {
          Origin: "https://attacker.example",
        },
      }
    );

    expect(validateOrigin(request)).toBe(false);
  });

  it("rejects requests without an Origin header", () => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");

    const request = new NextRequest(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
      }
    );

    expect(validateOrigin(request)).toBe(false);
  });

  it("rejects requests when APP_ORIGIN is missing", () => {
    vi.stubEnv("APP_ORIGIN", "");

    const request = new NextRequest(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
        },
      }
    );

    expect(validateOrigin(request)).toBe(false);
  });

  it("rejects malformed Origin headers", () => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");

    const request = new NextRequest(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
        headers: {
          Origin: "not-a-valid-origin",
        },
      }
    );

    expect(validateOrigin(request)).toBe(false);
  });

  it("rejects origins containing paths", () => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");

    const request = new NextRequest(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000/malicious",
        },
      }
    );

    expect(validateOrigin(request)).toBe(false);
  });

  it("rejects requests from a different port", () => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");

    const request = new NextRequest(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
        headers: {
          Origin: "http://localhost:3001",
        },
      }
    );

    expect(validateOrigin(request)).toBe(false);
  });
});
