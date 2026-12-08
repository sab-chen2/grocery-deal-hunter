import "dotenv/config";
import { createHmac, randomUUID } from "node:crypto";
import { rateLimitDb } from "./db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit } from "./check-rate-limit";
import { NextRequest } from 'next/server';
import { getClientIdentifier } from './client-identifier';

afterEach(() => vi.unstubAllEnvs());

it('shares restrictive production counters despite spoofed client headers', async () => {
  vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('TRUSTED_CLIENT_IP_HEADER', '');
  const scope = `validation:${randomUUID()}:`;
  const identifiers: string[] = [];
  const allowed: boolean[] = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    const request = new NextRequest('https://groceries.example', { headers: {
      'x-real-ip': `192.0.2.${attempt + 1}`, 'x-forwarded-for': `198.51.100.${attempt + 1}`,
    } });
    const identifier = getClientIdentifier(request);
    identifiers.push(identifier);
    allowed.push((await checkRateLimit('resend-client', scope + identifier)).allowed);
  }
  expect(new Set(identifiers).size).toBe(1);
  expect(allowed).toEqual([true, true, true, true, true, false]);
});

it.each([
  ['resend-email', 3], ['verification-cooldown', 1], ['verify', 20],
] as const)('enforces the %s policy against PostgreSQL', async (policy, maximum) => {
  const identifier = `validation:${randomUUID()}`;
  for (let attempt = 0; attempt < maximum; attempt++) expect((await checkRateLimit(policy, identifier)).allowed).toBe(true);
  const blocked = await checkRateLimit(policy, identifier);
  expect(blocked.allowed).toBe(false); expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
});

describe("checkRateLimit", () => {
  it("allows five login attempts and blocks the sixth", async () => {
    const identifier = `test:${randomUUID()}`;

    for (let attempt = 1; attempt <= 5; attempt++) {
      const result = await checkRateLimit("login", identifier);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(5 - attempt);
      expect(result.retryAfterSeconds).toBe(0);
    }

    const blocked = await checkRateLimit("login", identifier);

    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
  it("handles concurrent login attempts atomically", async () => {
    const identifier = `concurrent-test:${randomUUID()}`;

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        checkRateLimit("login", identifier),
      ),
    );

    const allowed = results.filter((result) => result.allowed);
    const blocked = results.filter((result) => !result.allowed);

    expect(allowed).toHaveLength(5);
    expect(blocked).toHaveLength(15);

    const finalResult = await checkRateLimit("login", identifier);

    expect(finalResult.allowed).toBe(false);
    expect(finalResult.remaining).toBe(0);
  });
  it("resets the counter when the time window expires", async () => {
    const identifier = `expiration-test:${randomUUID()}`;

    // Create the initial rate-limit record.
    const first = await checkRateLimit("login", identifier);

    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(4);

    // Calculate the same hash used by checkRateLimit.
    const keyHash = createHmac(
      "sha256",
      process.env.RATE_LIMIT_SECRET!,
    )
      .update(identifier)
      .digest("hex");

    // Simulate an expired time window.
    await rateLimitDb`
      UPDATE "RateLimit"
      SET "expiresAt" = NOW() - INTERVAL '1 second'
      WHERE "keyHash" = ${keyHash}
        AND "policy" = 'login'
    `;

    // The next attempt should start a fresh window.
    const result = await checkRateLimit("login", identifier);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
    expect(result.retryAfterSeconds).toBe(0);
  });
});
