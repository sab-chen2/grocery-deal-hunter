# Development Handoff

## Current mission and status

Auth Mission 2.1.1 — Live Azure Email Verification (2026-12-06).
IN PROGRESS: one explicitly approved agent-run diagnostic CLI attempt returned HTTP 404
with exact Azure DomainNotLinked code during starting send. No automatic send retry.
Earlier signed status probes returned HTTP 504; these did not explain the send failure.
User reports a separate Azure-side test delivered; app sender acceptance/delivery remain
unverified. Await connecting the sender domain to the configured resource and isolated
DB approval. User requested a local commit of current work; do not begin Mission 2.2,
push or merge.

## Email implementation

- @azure/communication-email 1.1.0; server-only src/lib/email/send-email.ts.
- Input: recipient, subject, plainText and html, with runtime validation and lazy
  configuration. A shared 60-second abort signal bounds submission and polling.
  Only Succeeded resolves. No signup/login/session, token or grocery behavior changes.
- Improved failures to include a validated HTTP status (100–599), a fixed timeout
  label, and fixed stage (client setup / starting send / polling send status).
  Exact DomainNotLinked code maps to a fixed domain-link explanation; arbitrary
  codes are suppressed. SDK beginSend can perform initial polling, so the starting
  stage does not establish that Azure never accepted a send. Raw messages, causes,
  responses, credentials and content are suppressed. Invalid statuses are suppressed.
- 27 SDK-mocked tests cover success, missing config, invalid inputs, provider failures,
  unsuccessful statuses, safe HTTP/stage diagnostics, domain-link hint and timeout.
- Four CLI guard tests cover production, absent/invalid recipient and noninteractive
  sending. No public email test endpoint. Automated tests do not send real emails.
- Exact command from my-app, after approval for a new real send:
  npm.cmd run email:test -- --to recipient@example.com
- CLI uses Next development environment precedence, preserving shell overrides and
  loading .env.local. Requires explicit recipient and interactive SEND confirmation.
  Subject is GroceryHunter Azure email test, with fixed development-test text/HTML.
- User explicitly approved one diagnostic email to the previously supplied recipient.
  Ran npm email:test in a network-enabled interactive terminal and entered SEND once.
  Exit 1: Email submission failed (HTTP 404) during starting send; delivery may be unknown.
  Fixed safe hint: Sender domain is not linked to this Communication Services resource.
  The hint is emitted ONLY for exact DomainNotLinked; root provider rejection is confirmed.
  User reports a separate successful Azure-side test reached their account. This does
  not establish CLI delivery. Its From address exactly matches local config; the Azure
  resource used for that successful test is not confirmed. Renew approval before
  any agent-run send. Never blindly retry an operation with unknown delivery.

## Environment and read-only Azure diagnostics

- Both Azure variables are present/nonblank; sender has email form and an Azure-managed
  domain suffix. Values were not printed. .env.local remains ignored and untracked.
- User supplied the successful Azure test's From address; exact comparison with the
  currently loaded AZURE_EMAIL_SENDER matched (including case and whitespace).
- Initial .env.local connection string began with a bare HTTPS endpoint, missing
  endpoint=. Added ONLY that prefix; verified endpoint, key and all other parsed
  environment values were preserved. SDK construction now succeeds.
- Endpoint is HTTPS, root path, default port, no query/fragment; expected groceryServices
  resource-name prefix and regional communication.azure.com host. This validates format,
  not correspondence with the live portal resource. Azure verbose logging is unset.
- Read-only network checks outside the sandbox: DNS resolves IPv4/IPv6; TCP 443 connects
  on both; TLS certificate verifies. Anonymous HEAD to the endpoint returns HTTP 404.
- Signed GET for a random nonexistent email operation reached the HTTP transport and
  returned HTTP 504 with API 2025-09-01. Earlier 15-second attempt aborted before a
  response; a 45-second probe received 504. Stable API 2023-03-31 also returned 504.
  A fresh default-version probe after the user's CLI 404 still returned 504.
  These probes made no email POST. The later approved CLI attempt is recorded above.
  No proxy environment setting or request proxy was found.
- This proves endpoint reachability and a gateway failure for the diagnostic request,
  not successful authentication, sender authorization or the cause of the user's sends.
  No production API-version override was added. Sandbox-only transport failures were
  not treated as Azure responses; network-enabled checks established the 504 result.
- Asked user to check groceryServices > Email > Domains for a connected groceryEmail
  domain, and compare the Keys endpoint with local configuration without sharing secrets.
  User subsequently reported successful Azure-side delivery; From address matches local.
  Approved CLI now confirms DomainNotLinked for the configured resource. Plugin search
  found no suitable Azure Communication Services management integration; no management
  access is available to inspect/connect the domain automatically.
- References: Microsoft Email Get Send Result REST API (2025-09-01 and 2023-03-31),
  and Connect a verified email domain to send email. Connect via groceryServices >
  Email > Domains > Connect domain; choose groceryEmail and its verified managed domain.
  Both resources must have the same data geography. If already linked, verify the exact
  resource used by the successful portal test and copy its full connection string locally.

## Database investigation and approval boundary

- All 20 pre-existing failures resulted from the intentionally blocked localhost URL.
  Four explicitly show ECONNREFUSED 127.0.0.1:1; sixteen wrap it in Prisma's
  CONTRACT.MARKER_READ_FAILED. A direct runtime probe traced the nested connection cause,
  corroborating the original full error chains. Actual DB functionality remains unverified.
- Local PostgreSQL 18.3 is reachable. Read-only catalog queries excluded both configured
  application databases. An older Mission 1.2 verification database was not assumed safe
  and received no test writes. Docker is unavailable.
- Proposed fresh isolated DB grocery_auth_m211_20261206: confirmed absent; local role can
  create databases. Requested approval to create it, apply only committed migrations
  there, and run auth tests with child-process URL override. No approval received.
- No database created, reset, migrated or seeded; no schema source or migration changes.
  Keep .env/.env.local unchanged for test setup and never test against app/shared DBs.

## Read-only npm audit (previous results reused; no dependency changes)

| Scope | Critical | High | Moderate | Low/info | Total |
|---|---:|---:|---:|---:|---:|
| Full current tree | 0 | 15 | 10 | 0 | 25 |
| Production only (omit=dev) | 0 | 0 | 0 | 0 | 0 |
| Pre-Azure manifests at a6c62e8 | 0 | 15 | 10 | 0 | 25 |

Counts are affected-package findings, including inherited vulnerabilities, not unique CVEs.
All findings are development-only by lockfile flags and production audit; build/dev exposure
still matters. Direct: prisma 8.0.0-rc.17 (high). Transitive: 24 (14 high, 10 moderate).

- High transitive: @chevrotain/cst-dts-gen, @chevrotain/gast, @hono/node-server,
  @mrleebo/prisma-ast, @prisma/composer, @prisma/composer-cli, @prisma/dev, alchemy,
  chevrotain, hono, lodash, tar, undici, ws.
- Moderate transitive: @typescript-eslint/eslint-plugin, @typescript-eslint/parser,
  @typescript-eslint/type-utils, @typescript-eslint/typescript-estree,
  @typescript-eslint/utils, typescript-eslint, fast-xml-parser, glob, minimatch, valibot.
- Original manifests audited in a temporary directory without installation: identical
  flagged names/advisory sources. None of 15 Azure-added packages flagged; existing
  locked versions unchanged. Azure introduced no new known findings in that snapshot.
- Recommend compatible Prisma toolchain and ESLint parent updates in a separate task,
  followed by audit, lint, types, tests, build and isolated contract/migration checks.
  Do not blindly accept npm's Prisma 7.10.1 suggestion for this Prisma 8 RC architecture;
  do not force transitive major overrides. No audit fix or upgrade was performed.
- Example advisories: GHSA-37g9-w4hg-h9qr (ws), GHSA-wc8c-qw6v-h7f6 (Hono adapter),
  GHSA-2m5v-pch6-74hx (undici), all at https://github.com/advisories/<identifier>.

## Latest local verification after safe diagnostics change

- Node 26.4.0. Lint passed: one existing unused _request warning in
  src/lib/rate-limit/client-identifier.ts; zero errors. Typecheck passed.
- Last full npm test (before final stage-only diagnostics): 84 frontend passed.
  Vitest: 83 passed (including the then-24 mocked email tests),
  20 failed across eight existing database files against deliberately blocked port 1.
  Fixture-only DATABASE_URL, RATE_LIMIT_SECRET and APP_ORIGIN overrides protected app DBs.
  Full passing database suite is not claimed. No tests skipped or weakened.
- Final focused email run: all 27 mocked tests passed after adding stages and the
  exact-code domain hint. Unchanged frontend/blocked DB suite was not repeated again.
- Production build passed, 16 pages; existing parent-lockfile warning. Diff check passed.
- No hosted CI or successful CLI delivery claimed; Azure-side receipt is user-reported.

## Git status and exact next actions

- Branch feature/auth-integration; base a6c62e8. User requested a local commit containing
  .env.example, package files, README, HANDOFF, IMPLEMENTATION_PLAN, SYSTEM_DESIGN,
  scripts/test-email.mjs, src/lib/email/send-email.ts and send-email.test.ts,
  tests/test-email-script.test.mjs. No push or merge authorized.
- This follow-up changed safe email diagnostics/tests and HANDOFF; earlier ignored
  .env.local repair preserved credentials and remains untracked. Temporary audit/test
  reports are outside the repo in OS temp; no credentials included in documentation.
- Next: connect the sender domain to the exact configured resource (or correct resource
  configuration based on successful portal test), then request approval before a new send.
  Preserve the distinction between user-confirmed Azure-side delivery and unverified CLI delivery.
- Await separate isolated DB/migration approval before creating the proposed test target.
  Do not advance Mission 2.2 or remediate dependencies without further authorization.

Suggested implementation commit: feat: add server-only Azure transactional email service
