# Development Handoff

## Current merge resolution

Develop fast-forwarded to origin/develop cf9c02d; main 57c443d merged locally with
--no-commit. Conflicts resolved in this handoff and package-lock.json; keep current
Vercel/auth handoff and main's deal-processing utilities/sample plus tsx dev dependency.
tslib remains a runtime dependency because Azure SDK needs it. No dependency versions
upgraded. Lint, generated-route typecheck, all 337 tests (118 frontend + 219 auth against
existing isolated DB), 24-route production build and merge diff checks PASS. Locked
dependency versions preserved; npm ci dry-run PASS with inherited Prisma peer warnings.
Deal smoke PASS: 6 valid/0 rejected/1 default-eligible, using in-memory TS transpilation.
Offline npm metadata check initially missed cached peer metadata; registry-backed dry-run
passed. No full dependency install, new database, migration, real email or browser tests.
No commit, push or PR merge performed; merge remains staged for review on develop.
Next: review staged resolution, obtain approval before commit/push. No open develop-to-main
PR existed at inspection; earlier integration PR #14 and auth PR #15 were already merged.
Historical mission information follows; its Git section describes the earlier session.

## Current mission

Vercel Integration assessment COMPLETE; implementation/provisioning NOT AUTHORIZED.
Azure App Service hosting blocked by user-reported subscription quota restrictions.
Proposed replacement is Vercel Next frontend/APIs + Azure PostgreSQL Flexible Server +
existing Azure Communication Services. No other DB/auth provider; Node 26 retained.
Only DEPLOYMENT_PLAN, HANDOFF and IMPLEMENTATION_PLAN edited this mission.

## Recommendation and deployment blockers

- Vercel Node26/Next preset, root my-app, npm ci/build, Fluid compute, single iad1 paired
  with Azure East US if available; native Next output, not prior standalone ZIP/startup.
- Confirm Azure PostgreSQL quota/capacity separately; changing app hosting does not solve it.
- Recommend Pro + Static IPs and Azure public TLS endpoint allowlisted only to egress pair.
  Hobby cannot supply fixed DB egress. Private-only Azure VNet needs a separate verified
  cross-cloud design; no automatic VNet attachment. No broad firewall bypass.
- B1ms low-load staging would use direct 5432 and bounded pools; built-in PgBouncer is
  unavailable on Burstable. General Purpose/pooler needs more budget and concurrency tests.
- Current ORM pg default max10 + limiter max5 per instance can exhaust DB as functions
  scale. Future max1-2/client and concurrency/lifecycle tests required, no Redis.
- Prisma rc.17 CLI/rc.12 runtime and Argon2 0.45.2 retained; native Vercel load/hash/verify,
  bundle size, transaction/reset/login races, pooling and TLS untested on platform.
- x-real-ip trust only after direct-ingress spoof/alias tests; current shared fallback safe
  but restrictive. Canonical HTTPS APP_ORIGIN and isolated stable staging origin recommended;
  arbitrary preview URLs are not compatible with current exact Origin/link configuration.
- Next after/90-second route and 60-second Azure abort fit Fluid limits but are best-effort,
  not durable email. Live delivery/auth/shopping/mobile, health raw-error logging, backup/
  restore and public TLS/cookie checks remain gates.
- Existing seed scripts refuse hosted targets; separately approved versioned pricing import
  is needed, preserving local guards and excluding accounts/sessions. Migration job must map
  protected direct secret to DATABASE_URL explicitly, never use automatic app build migration.
- GitHub read-only metadata: public personal sab-chen2/grocery-deal-hunter. Hobby commercial
  eligibility remains conditional. Pro/static/small-DB planning budget about $135-150+/month;
  costs/extra projects/pooler/usage require approval. Details/sources in DEPLOYMENT_PLAN.

## Prior implementation and verification (not Vercel proof)

Deployment Mission 2 added engines >=26.4.0 <27, standalone/native tracing, packaging/
relocated smoke scripts/test and Linux ZIP CI. .node-version remains 26.4.0; dependency
versions/resolutions unchanged. These code changes are preserved, not revised in assessment.
Prior local PASS: lint, generated-route typecheck, 24-route build, 118 frontend + 219 auth
tests (337 total), packaging/secret checks (1,875 files), workflow parse/lock comparison.
Linux CI not triggered/executed here; Windows artifact must not be deployed to Linux.
Isolated post-test data preserved except expected RateLimit counters; old byte-hash helper
failed on reconciled .env newline-only drift, not data loss. No new runtime tests run.

## Preserved database/auth state

Auth 3.4 applied ONLY 20261208T0214_add_password_reset. Prior read-only development checks:
OID16740 (isolated18400), head b85674f4f78135e35826ab4aab3197c9f57be6b256786052b4ddf0a5dd49c2a0,
no pending migrations, empty reset table with required constraints; all 18 counts/fingerprints
preserved (User2, Session1, Product16, PricingProfile20, SimulatedOffer285, RateLimit6; rest0).
Baseline kept in ignored node_modules/.cache/auth-m34-development-state.json.
Auth 3.4.1 reconciled newline-only .env formatting; .env.local byte-identical. Both ignored/
untracked; Next/Prisma prefer local file, bare dotenv uses shell then .env.
Auth 3.5 blocked: recipient already belongs to existing user, unused dedicated alias needed;
Chrome control rejected. No account/password/session changes or real emails (0/6).
No database read/write, migration or seed performed this assessment.

## Git and next action

Branch feature/auth-integration; HEAD ce54bfb. Interrupted commit did NOT create a commit.
Earlier 11-file Mission2/auth-doc changes remain staged; this assessment adds unstaged
changes ONLY to the three requested documents. No staging/index operation this mission.
No secrets exposed, dependency/environment/schema changes, resources, costs, commits,
pushes, merges, remote workflows, emails or deployment.
Verification: source/config inspection, official current docs, read-only GitHub metadata;
documentation diff check. No tests/build repeated for documentation-only assessment.
Next: obtain approval for network model/budget/database availability and scoped adaptation;
then validate on Vercel before any production deployment. Do not resume auth automatically.
