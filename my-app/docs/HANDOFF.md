# Development Handoff

## Current mission and authorization

Auth Mission 2.2 — Phase 2 backend implementation is present; offline checks pass.
User approved schema changes, migration-file generation and the existing-account policy.
STOP before applying migrations, creating a database, revoking sessions or sending real
emails; each still requires separate approval. Phase 3 UI is not started. User requested
a local commit; no push, merge, deployment, server restart or successful DB write.

## Implemented backend

- User.emailVerifiedAt is nullable; new/existing accounts default unverified. Preserve
  account IDs, passwords, supabaseAuthId and grocery/location data; no backfill.
- EmailVerificationToken: userId primary/FK with cascade, unique tokenHash, createdAt,
  expiresAt and expiry-after-creation check. One current token per user.
- src/lib/auth/email-verification.ts uses 32 random bytes, base64url links and SHA-256
  digests. Only hashes reach SQL/storage; raw tokens are not logged or returned by APIs.
- Registration creates user and token in one existing Prisma transaction, then schedules
  the existing Azure helper after response. Generic duplicate response; passwords retained.
- Resend locks User first, checks unverified status and rotates the sole token row.
  Consumption uses the same lock order, rechecks the current hash/expiry, conditionally
  deletes it and updates the User atomically. Failed/zero-row update rolls deletion back.
  Expiration uses database time and is exactly 30 minutes from issuance.
- New POST /api/auth/verify-email and POST /api/auth/resend-verification retain Origin
  checks, no-store responses, validation, rate limits and safe generic errors. GET cannot
  consume tokens. Verification does not create a session or return account/token data.
- Login returns EMAIL_UNVERIFIED only after correct credentials. Unknown/wrong credentials
  remain generic. createSession independently checks verification; getSessionUser rejects
  unverified accounts' existing cookies. Existing Argon2id/session/cookie/Origin behavior
  otherwise preserved. No Session rows deleted or users marked verified by rollout code.

## Delivery, scanner protection and remaining UI

- Links use canonical trusted APP_ORIGIN and /verify-email#token=..., never Host headers
  or URL query tokens. Production requires HTTPS; HTTP only for local development.
- Provider calls run through Next after, outside DB locks/response latency. Account/token
  state persists if email fails; resend recovers and invalidates old links. Failure logs
  are fixed messages with no raw errors, email addresses, credentials, tokens or URLs.
- after is best-effort, not durable. Register/resend maxDuration is 90 seconds, provider
  abort signal 60 seconds. Confirm host execution budget; process loss may drop delivery.
  No durable queue/plaintext-token outbox or automatic send retry was introduced.
- User reports DomainNotLinked fixed; no live email was sent to reverify during Phase 2.
- Phase 3 still must implement /verify-email frontend, strip token fragments from history,
  require explicit confirmation before POST, add check-inbox/resend/cooldown/success/
  expired views and distinguish EMAIL_UNVERIFIED from CSRF 403 in AuthForm. Current
  signup copy/UI remains unchanged. Do not deploy Phase 2 alone as a completed workflow.
- Token-consuming GET is unsupported, so simple email-link scanner GETs cannot verify.

## Production client identification and rate limits

- Removed the unconditional production throw. Without trusted ingress config, requests
  use production:shared, ignoring arbitrary forwarded headers. This is restrictive:
  ALL users share the configured limits until a trusted per-client identity is enabled.
- Optional TRUSTED_CLIENT_IP_HEADER=x-real-ip is safe ONLY when the deployment ingress
  overwrites that header and prevents direct app access. Validate a single IP with
  node:net; normalize IPv6. Missing/invalid IP or unsupported config uses shared fallback.
  x-forwarded-for chains are never trusted. Empty placeholder/documentation in .env.example;
  no real environment values or dependencies were modified.
- Registration remains five/hour/client. Resend: five/15 minutes/client, three/hour per
  normalized email and one/minute/email cooldown. Verification: 20/15 minutes/client.
  Existing HMAC-backed RateLimit table reused. Unknown/verified emails get the same
  counters/status before lookup, avoiding account-dependent response/cooldown information.

## Offline migration artifacts (NOT applied)

- Source: src/prisma/contract.prisma; regenerated contract.json and contract.d.ts.
- New package: migrations/app/20261207T0359_add_email_verification, plus generated snapshot.
- Origin: 98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3.
- New head: 290eb7c12ac283cb52db859844d2ed9f160c7b2698da4f6e599bf8dd3c9cefa9.
- Prisma contract emit succeeded. Default planning could not infer the origin; explicit
  --from <combined head> generated the correct edge. Four additive operations: new token
  table, nullable User column, unique hash constraint and cascading FK. No data DML.
- prisma migration check passed. All seven existing migration packages remain unchanged;
  both historical merge paths retained. CLI skill-sync warning was not acted on.
- No db migrate, db push, reset, schema infer, DB creation, session revocation or baseline
  application. Check actual target migration state and request target-specific approval.

## Verification (Node 26.4.0)

- Final focused auth/endpoint/token/client-ID suite: 66 passed across seven files.
- npm run lint: PASS, zero warnings/errors; old unused client identifier warning removed.
- npm run typecheck: PASS (fresh Next route type generation and TypeScript).
- npm run build: PASS, 18 pages/routes; existing parent-lockfile warning remains.
- npm test: all 84 frontend tests passed, including guest shopping regressions. Vitest:
  137 passed, 25 failed across nine database-dependent files. Full suite exit was 1.
  DATABASE_URL was deliberately overridden to unreachable localhost port 1 with test-only
  RATE_LIMIT_SECRET/APP_ORIGIN. No configured application DB was used or written.
- Twenty failures are existing DB tests; five new integration tests cover hash/30-minute
  lifetime/auth transition, expiry/resend, concurrent consumption, resend-versus-consume,
  and duplicates/password preservation. They cannot verify actual transactions without
  an approved migrated isolated test database. Mocked tests do not prove PostgreSQL races.
- Final focused checks were repeated after schema-qualifying raw SQL. Unchanged frontend
  and blocked DB suites were not repeated again. No skipped/weakened tests; existing
  auth fixtures now explicitly create verified users where appropriate.
- All Azure delivery is mocked in automated tests; no real send. Diff checks pass.

## Git and exact next actions

- Branch feature/auth-integration; base 38a3966. This user-requested local commit captures
  Phase 1 documentation and Phase 2 implementation. No push or merge is authorized.
- Changes span auth routes/helpers/session guards, rate-limit identity/policies,
  .env.example, schema/generated contract/new migration/snapshot, targeted tests/verified
  fixtures and HANDOFF/SYSTEM_DESIGN/IMPLEMENTATION_PLAN. No unrelated grocery changes.
- No database, credentials, real environment files or existing session rows changed.
- Await approval for an explicitly isolated test DB and migration execution there before
  live transaction/migration verification. Do not apply to an app/shared/production target.
- Keep named-target rollout and session revocation separate. Old session rows remain and
  could become usable after later verification until approved cutover cleanup occurs.
- Do not advance Phase 3 or send live mail automatically. Report these results and stop.

Commit title: feat: add email verification backend and secure rate limits
