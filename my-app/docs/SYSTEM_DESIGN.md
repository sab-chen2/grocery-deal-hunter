# GroceryHunter — System Design

## Auth Mission 3 - Password recovery implementation

Status: approved schema, migration artifacts, backend and frontend implemented. Phase
3.3 applied only the reset migration to approved isolated grocery_auth_m211_20261206;
real DB validation passed. Phase 3.4 separately approved and applied the same migration
to active development; live recovery delivery/browser acceptance remain unverified.
No database creation/reset or actual session revocation.
User reports earlier live Azure delivery success; no recovery email has been sent.

Current reconfirmation caveat: the saved development validation guard now stops before
connecting because .env differs from its recorded baseline. .env.local matches the
migration baseline exactly; no shell DATABASE_URL override is present. Previously
recorded migration/data/smoke results below are historical, not a fresh verification.
Resolve configuration drift before database or HTTP checks; no migration replay,
environment edits, account creation, real sends or session revocation in this recheck.

### Reused infrastructure and additive schema

Reuse server-only sendEmail, trusted APP_ORIGIN validation, Argon2id password.ts,
12-128 character password policy, normalized email validation, HMAC-backed RateLimit,
Origin checks, transaction-capable getDatabase and existing responsive auth styles.
EmailVerificationToken is purpose-specific and must not accept password-reset tokens.
User already has nullable passwordHash/emailVerifiedAt; Session has nullable userId.
Recovery now has its own reset-token model and account-wide transactional revocation.

PasswordResetToken has userId Int primary key and cascading User foreign key,
tokenHash String unique/not null, createdAt timestamptz default now, expiresAt timestamptz
not null, and expiresAt > createdAt check. Add only a virtual optional User relation.
One current row per user enables atomic replacement. No new User/Session columns,
existing-account backfill, password changes or session deletion during migration.

Generated using installed Prisma 8 RC contract emit and migration plan from the
current combined head 290eb7c12ac283cb52db859844d2ed9f160c7b2698da4f6e599bf8dd3c9cefa9,
and migration graph/artifact checks. Migration 20261208T0214_add_password_reset has
three additive operations: create table (including primary/expiry checks), unique
token hash and cascading foreign key. New head:
b85674f4f78135e35826ab4aab3197c9f57be6b256786052b4ddf0a5dd49c2a0.
No historical migrations changed. Review actual pending path before any apply.
Applying to grocery_auth_m211_20261206 was explicitly approved and completed in Phase 3.3;
no pending migrations remain there. Development application was separately approved
and completed in Phase 3.4; live email still requires approval. No reset or shared/production changes.

### API and eligibility

| Endpoint | Contract |
|---|---|
| POST /api/auth/forgot-password | {email}; valid allowed request returns generic 202 and retryAfterSeconds:60, regardless of account existence/eligibility/delivery |
| POST /api/auth/reset-password | {token,password,confirmPassword}; 200 on committed reset, uniform 400 for invalid/expired/replaced/used token or invalid input; no auto-login |
| GET on either API | Unsupported, 405; no token consumption or issuance |

Both POSTs require existing canonical Origin protection, input validation, restrictive
client identification and no-store responses. Forbidden Origin is 403, throttling is
429 with Retry-After, infrastructure failure is generic 503. Reset field errors can
identify password-policy/mismatch failures without exposing account state.

Approved eligibility: existing passwordHash-non-null accounts, verified or unverified.
Unknown and passwordless legacy accounts get identical generic responses without a
reset email. Recovery must not silently enroll passwordless identities in password auth.
Never alter emailVerifiedAt; unverified accounts still require verification after reset.
Do not lock an account, alter its password or revoke sessions merely for a reset request.

### Token, delivery and rate limits

Generate randomBytes(32), transport base64url (43 characters), store only SHA-256 digest.
Keep reset and verification digests in separate tables/purposes. Under User FOR UPDATE,
recheck eligibility and replace the single reset row. Database time sets exactly
30 minutes; old links stop working on committed replacement. Account lookup/issuance
and Azure delivery run after the uniform request response, reusing Next after and fixed
sanitized errors; delivery failures permit a new request after cooldown. Do not claim
delivery from a 202. Best-effort hosting/delivery limits remain as documented below.

Separate rate-limit policy keys: requests five/15 minutes/client, three/hour
per normalized email, one/minute per email; reset submissions five/15 minutes/client.
Apply email counters before lookup even for unknown/ineligible accounts. Check the
submission counter before Argon2 work; a read-only token preflight may reject bad
tokens before hashing but never replaces transactional revalidation. Retain secure
production shared fallback and trusted-ingress requirements; no forwarding-header bypass.

Links use only APP_ORIGIN/reset-password#token=..., HTTPS in production. The browser
validates/scrubs the fragment on mount and keeps it only in memory. No query tokens,
storage, logs, analytics, third-party requests, automatic validation POST or GET side
effects. Use no-referrer/noindex/no-store protections and explicit new-password submit.

### Atomic reset and concurrent login

Compute Argon2id outside locks after validation/rate limiting. Resolve the token's user,
then lock User first, recheck eligibility and conditionally consume the exact matching
hash with expiresAt > clock_timestamp() after lock acquisition. In the SAME transaction,
update passwordHash/updatedAt and delete all Session rows WHERE userId = affected user.
Any failure rolls everything back, including consumption/session deletion. Never touch
guest (userId NULL) or other accounts' sessions. No cookie/session is issued on success.

Login calls authenticateUser then createSession in separate steps. Implemented
hardening covers the login caller and all session-creation callers/tests: verify
password outside the transaction; retain its checked hash only server-side; acquire
the same User lock, recheck current hash against that checked hash and verified status,
then insert the session under that lock. Do not expose this internal hash in login JSON.
A reset either deletes a preceding session or makes a stale-password session attempt
fail. Merely deleting sessions in the reset transaction without this coordination is
insufficient. No credential-version column is needed for this approach. Requests already
authorized before reset may finish; subsequent session checks reject revoked cookies.

authenticateUser is server-only and now returns passwordHash solely as internal evidence.
The login response explicitly selects userId/email; it never serializes that hash.
createSession requires the checked hash, locks/rechecks User and inserts under the lock.
Changed credentials return generic 401 with no cookie. Direct session callers/tests use
the same required argument; there is no unchecked optional fallback.

### Frontend and validation

Implemented login Forgot password link; /forgot-password form; /forgot-password/check-inbox
generic confirmation with submitted email, spam reminder and bounded resend countdown;
/reset-password explicit new/confirm password form and invalid-link recovery;
/reset-password/success with sign-in link. Reuse auth layout, show/hide controls,
accessible status/errors and synchronous duplicate guards. Keep passwords/tokens out of
storage; retain only optional email/cooldown tab state. No automatic sign-in or guest
shopping changes. An unverified user is directed through existing verification recovery.

Phase 3.3 full verification: 117 frontend + 219 Vitest tests pass (336 total). Covers mocked
Azure failure/retry, generic request scheduling, eligibility, Origin/rate limits,
expiry/replacement SQL conditions, mutation failure propagation, locked stale-credential
rejection, explicit submit, URL cleanup, form validation/loading/retries and auth/guest
regressions plus real PostgreSQL concurrency/rollback/session-isolation validation.

Ten recovery DB integration cases cover password/session isolation, verification/passwordless
policy, expiry/replacement/replay, concurrent consumption/issuance/reset-request/login,
and mocked Azure recovery, plus failure injection after all mutations inside a real
transaction. All 42 DB tests passed, including 32 existing tests. Token/password/session
state was restored after the injected failure. No tests skipped or excluded in the full run.
Lint, generated-route typecheck, migration graph checks and production build pass;
build generated 24 pages/routes using a blocked DB URL and blank Azure credentials.
All 18 pre-existing table counts/fingerprints were preserved by migration. After tests,
all 17 non-rate-limit tables still match exactly; seven test counter rows were added.
PricingProfile/SimulatedOffer were empty at baseline and remain empty; grocery/account/
session preservation fixtures remain intact. Phase 3.4 active development migration:
validated .env.local target/OID 16740 and sole pending migration; all 18 pre-existing
table counts/row fingerprints match before/after. Two accounts, one existing session,
16 products, 20 pricing profiles and 285 offers unchanged; new reset table empty with
required constraints. Both development and isolated targets now have no pending migrations.
No production/shared migration. Live/browser acceptance and production rollout gates remain.

### Mission 3.5 live acceptance preparation - NOT EXECUTED

Require explicit approval for one dedicated, previously unused user-controlled email
address/alias, account creation, up to six real verification/reset messages (normally
four), and revocation/logout of ONLY this account's test sessions. Existing users and
the preserved development session are excluded. Password entry stays in the browser;
never request passwords/tokens in chat, logs, reports or screenshots. Use existing Azure
resources; no resource creation. Respect cooldowns/hourly limits; do not weaken controls.

1. Establish guest list/compare behavior in a clean browser profile; record desktop,
   tablet and mobile layouts plus keyboard/form-label/status behavior.
2. Register dedicated account; confirm generic inbox page/address and real Azure message.
   Try correct-password login while unverified: recovery page and no session.
3. Request verification resend after cooldown. Old link must not work; newest link
   loads without consuming until explicit Verify My Account. Confirm success, single-use
   failure on replay, then verified login. Check inbox/spam arrival with the user.
4. Verify authenticated list/compare/navigation and refresh without touching other
   account data; retain guest list as designed. Create two sessions for this test account
   in separate browser profiles after approval; verify /api/auth/me for each.
5. Request first reset email; open link without POST/consumption. Let it expire naturally
   for 30 minutes; submitting after expiry must offer a new-link recovery path. No manual
   DB expiry changes or public test endpoints. Use a second request after limits permit.
6. Confirm a valid reset requires matching passwords/explicit submit, strips the URL
   fragment, redirects to success and does not log in. Replay must fail; old password
   must fail and new password must authenticate. Both pre-reset test sessions must fail
   /api/auth/me; the pre-existing real session must remain unchanged.
7. Verify logout invalidates only the current test session and guest shopping remains
   usable. Capture sanitized results and user inbox/spam confirmation. Do not delete
   accounts/grocery data or revoke any other sessions without separate authorization.

If browser automation is unavailable, coordinate manual browser steps rather than
claiming visual/end-to-end acceptance. This plan does not itself authorize real sends.

### Production readiness assessment - no infrastructure changes

| Area | Evidence and remaining deployment gate |
|---|---|
| Ingress and rate limits | Code ignores arbitrary forwarded chains; missing/untrusted identity shares restrictive production:shared bucket. Real multi-user ingress is unverified. Configure x-real-ip opt-in ONLY after ingress overwrites it and direct app access is blocked; verify spoof resistance and capacity. Keep shared fallback secure. |
| HTTPS/cookies | Login/logout code uses HttpOnly, SameSite=Lax, host-only Path=/ and Secure when NODE_ENV=production. Local HTTP smoke cannot establish production TLS, redirect/HSTS or actual Secure-cookie behavior; validate them at the deployed origin. |
| APP_ORIGIN | Local canonical origin confirmed. Production origin is not supplied/verified; set canonical public HTTPS origin matching link builders and Origin checks, without paths/credentials. |
| Azure delivery | Local connection, HTTPS endpoint shape and sender are present; earlier live delivery is user-reported. Production linked sender/resource, credentials, quotas, delivery monitoring and actual recovery delivery are unverified; no Azure changes or real sends made. |
| Secrets | .env.local ignored/untracked. Production secret-store injection/least privilege/rotation/access policy not configured or assessed externally. Keep Azure/DB/rate-limit secrets server-only and separate by environment; replicas sharing counters need the same strong HMAC secret. Never use CI/example values in production. |
| Database rollout | Development and isolated migrations verified; production target/backup/restore rehearsal/least-privilege migrator not approved. Review exact pending path, take recoverable backup, apply schema before relying on recovery, then smoke-test. Retain additive table on application rollback; password changes/session deletions from successful resets cannot be undone by rolling back application code. No automatic down/reset. |
| Logs | Auth delivery failures use fixed sanitized warnings. app/api/health/route.ts:14 still logs a raw database error object: potential connection/query/sensitive-data disclosure. Sanitize this before production and verify platform/APM/DB logs exclude auth bodies, cookies, passwords, hashes and token-bearing URLs. No actual leak observed and no logging changes in this assessment. |
| Background email | Next after is best-effort, without retry/durable execution. Confirm host supports 90-second routes and 60-second Azure abort; decide whether production reliability needs approved durable delivery. Generic 202 is not proof of delivery. |

The repository CI verifies disposable DB migrations/tests/build; it does not establish
production hosting configuration, TLS, secrets or backup/restore readiness. This is a
source/local-configuration assessment, not an inspection of deployed infrastructure.

References: [Next after execution limits](https://nextjs.org/docs/app/api-reference/functions/after),
[OWASP logging exclusions](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html),
[OWASP session transport](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

Security reference: [OWASP Forgot Password guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

## Auth Mission 2.2 - Email verification workflow

Status: backend, isolated DB validation and Phase 3 frontend implemented. The explicitly
approved migration is applied to the active development database. Live end-to-end and
desktop/mobile browser acceptance remain pending approval; no sessions were revoked.

### Schema and migration

User.emailVerifiedAt is nullable TimestamptzString (PostgreSQL timestamptz). NULL means
unverified, including existing accounts; no backfill or grandfathering is generated.
EmailVerificationToken contains userId (primary key/FK, cascade on user deletion),
unique tokenHash, createdAt and expiresAt, with an expiry-after-creation check.
There is one current row per user. No password, legacy identity or grocery data change.

Contract artifacts and snapshot were emitted by installed Prisma 8 RC tooling.
Migration 20261207T0359_add_email_verification goes from combined head
98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3 to
290eb7c12ac283cb52db859844d2ed9f160c7b2698da4f6e599bf8dd3c9cefa9.
It contains four additive operations: create token table, add nullable verification
column, add unique hash constraint, add cascading User foreign key. The table also
has primary/expiry constraints. All seven historical migration packages are unchanged.
Generated migration and graph checks pass. No session deletion, data backfill or reset
is part of this migration. It is applied to the approved grocery_auth_m211_20261206 test
DB and, under separate approval, the validated active development target. All 17 existing
table counts and row fingerprints were preserved; both development users remain NULL.
No shared/production database was migrated. See HANDOFF for execution results.

### Tokens and concurrency

src/lib/auth/email-verification.ts uses randomBytes(32), base64url transport and a
SHA-256 hex digest. Only the digest enters PostgreSQL queries/rows. Registration
creates User and token atomically in getDatabase().transaction. Raw SQL is bound,
contract-aware and explicitly public-schema qualified; no second database client.

Resend locks User FOR UPDATE, checks unverified status, then upserts the user's sole
token row. Each replacement invalidates older links. createdAt is statement_timestamp()
and expiresAt exactly 30 minutes later. Consumption first locates the hash, then locks
the same User row before conditionally deleting the matching unexpired hash and
updating emailVerifiedAt in one transaction. Expiry uses clock_timestamp() after
waiting for the user lock. A missing/replaced/expired token cannot update the user.
A failed or zero-row final update throws, rolling back token deletion. All issuance/
consumption paths use the User-then-token lock order; concurrent callers must recheck
state under the lock. Database consumption/resend concurrency tests passed in Phase 2.1.

### Backend contracts and delivery

| Endpoint | Behavior |
|---|---|
| POST /api/auth/register | Existing validation/Origin/rate limit/Argon2id; atomically creates unverified account plus token; generic 200 for success/duplicate |
| POST /api/auth/resend-verification | Validates/normalizes email, checks Origin and all counters; generic 202 plus 60-second cooldown, before account lookup/delivery |
| POST /api/auth/verify-email | Origin check and attempt limit; validates token, consumes atomically, returns success or uniform invalid/expired result; no session cookie |
| GET /api/auth/verify-email | Unsupported; link-scanner GET cannot consume a token |
| POST /api/auth/login | Wrong/unknown credentials remain generic 401; correct password for unverified account returns 403 with EMAIL_UNVERIFIED and no cookie |

Registration commits account/token before scheduling the existing server-only Azure
sendEmail service with Next after. Duplicate registration never overwrites credentials
or automatically sends to an existing account. Resend performs account-dependent work
after its generic response; unknown/already verified accounts do not send. Email
failures are caught and logged as fixed messages without addresses, tokens, URLs or
provider/database error objects. Failed or dropped delivery is recoverable by resend;
no account deletion/automatic retry occurs. The current token expires normally.

URLs come only from canonical APP_ORIGIN, HTTPS in production; HTTP is allowed only
for local development origins. Tokens use /verify-email#token=..., never query strings
or HTTP path parameters. The Phase 3 page strips the fragment from browser history,
keeps the token only in client memory and requires explicit confirmation before POST.
Verification pages use no-referrer/noindex headers and no token logging or analytics;
verification requests use no-store. GET or page loading never consumes a token.

### Frontend workflow

AuthForm retains password validation and its synchronous duplicate-submit guard.
Generic signup success navigates to /verify-email, as does the authenticated-password
EMAIL_UNVERIFIED login response. Other auth errors retain their generic handling.
Only normalized email and a resend deadline enter tab-scoped sessionStorage, with
an in-memory fallback when storage is unavailable. Passwords and tokens are never stored.
Existing guest storage and normal successful login/logout behavior are preserved.

/verify-email uses the existing responsive auth layout, labeled email input, inbox/spam
instructions and an inline decorative envelope icon. Resend uses the existing endpoint,
generic eligibility feedback, loading/error announcements and a 60-second initial
cooldown. Server Retry-After controls subsequent cooldowns; server counters remain
authoritative. Editing an address does not bypass the current browser cooldown.

A valid fragment token offers Verify My Account. Query-string or malformed tokens open
recovery, and expired/used POST responses share an invalid-link message. Temporary
failures retain the in-memory token for manual retry; refresh requires reopening the
original email or requesting another link. Duplicate requests are guarded synchronously.
Successful POST clears pending state and replaces navigation with /verify-email/success,
offering Continue to Sign In without creating a session. Direct visits to this generic
success page disclose no account state and grant no authentication.

Next after is best-effort and not a durable queue. Register/resend declare maxDuration
90 seconds; Azure has a 60-second abort signal. Confirm the host supports that budget.
A killed process can lose a message; resend is the documented recovery path. There
is no plaintext-token outbox or new queue dependency.

### Authentication and rate limits

authenticateUser checks verification only after password verification, preserving the
dummy-hash behavior for unknown/passwordless accounts. createSession independently
rejects unverified users. getSessionUser rejects their existing cookies, so /api/auth/me
and navigation cannot treat them as authenticated. Argon2id, seven-day sessions,
hashed session tokens, cookie settings, logout and Origin protection remain intact.

Registration retains five/hour/client. Resend adds five/15 minutes/client, three/hour
per normalized email and one/minute per email; verify adds 20/15 minutes/client.
All use existing HMAC-keyed RateLimit rows. Email counters apply before lookup for
unknown and verified addresses too; status/cooldown does not reveal account existence.
The browser countdown supplements server limits. Public bodies never contain
raw tokens, hashes or account lookup results. Provider latency is outside generic
registration/resend responses; no account-dependent send errors reach the response.

Production client identification no longer throws or trusts arbitrary forwarding
chains. Default/missing/invalid identity uses production:shared, a restrictive shared
bucket. Per-client IP buckets require TRUSTED_CLIENT_IP_HEADER=x-real-ip AND an ingress
that overwrites that header and blocks direct app access. Validate one IP with node:net;
normalize IPv6; ignore x-forwarded-for. Do not enable this option on an exposed origin.
The shared default prevents spoofed fresh buckets, but limits apply across ALL users;
configure trusted ingress before expecting normal multi-user production capacity.

### Rollout and verification boundaries

Existing users remain unverified; preserve IDs, passwords, legacy supabaseAuthId and
grocery/location data. PasswordHash-null accounts still cannot use password login.
Coordinated rollout must include separately approved account-session revocation;
anonymous Session rows remain untouched. Rows have not been revoked in this phase.
Without approved cleanup old cookies may become usable again after later verification.
No auto-login after verification and no password-recovery/OAuth expansion.

Offline sequence used: npm run contract:emit; prisma migration plan --from <combined
head above> --name add_email_verification; prisma migration check. Default planning
could not infer the origin; the explicit existing merged head resolved it. Never use
an empty baseline, rewrite old migrations or apply/reset a DB to work around this.
Before any DB write obtain approval for a named target and pending migration path.
Creating/migrating an isolated test DB, revoking sessions and sending real emails each
require explicit approval. Current backend expects the new contract; do not deploy it
against an unmigrated database. User reports DomainNotLinked resolved; no real send
was attempted to reverify that report during Phase 2.

Phase 2.1 validation: 84 frontend and 169 Vitest tests passed, including all 25 formerly
blocked DB tests plus seven new DB-backed checks (32 DB tests total). Real PostgreSQL
single-use/concurrency, expiry/replacement, auth restrictions, model constraints, mocked
Azure failure/resend recovery and restrictive production rate limits passed. Seven
pre-migration account/grocery/session fixtures remained unchanged after migration/tests;
existing user's emailVerifiedAt is NULL. Lint, typecheck, production build (18 pages)
and migration graph/artifact checks passed. No real Azure delivery check was performed.

Approved development rollout: .env.local matched the validated target and OID before
applying the sole pending migration. Current combined head is 290eb7c... with no pending
migrations. Existing counts and row fingerprints match; the new token table is empty.
Phase 3 automated coverage passes; interactive acceptance and coordinated session rollout
remain release prerequisites.
The older .env fallback target has three pending migrations and was not modified.
No existing sessions were revoked. See HANDOFF for actual execution and approval scope.

Security references: [OWASP email verification](https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html)
and [Next after durability](https://nextjs.org/docs/app/api-reference/functions/after).

## Auth Mission 2.1 — Azure transactional email

`src/lib/email/send-email.ts` is a server-only boundary around
`@azure/communication-email`. Its typed `sendEmail` input requires recipient,
subject, plain text and HTML. Runtime validation rejects invalid/empty inputs.
Configuration is read on invocation from `AZURE_COMMUNICATION_CONNECTION_STRING`
and `AZURE_EMAIL_SENDER`; module loading/builds do not require Azure credentials.
The service calls `EmailClient.beginSend` and polls to completion; only `Succeeded`
resolves. Provider exceptions and unsuccessful statuses become a sanitized error
without logging credentials, addresses, content or raw provider responses. A bounded
operation can fail with unknown delivery; callers must avoid blind duplicate retries.
Azure success does not establish recipient inbox delivery.

The development-only `scripts/test-email.mjs` loads Next.js environment precedence,
requires `--to` and interactive `SEND` approval, and uses the same service. There is
no public test endpoint. Azure SDK calls are mocked in unit tests. Neither signup,
login, sessions, database contracts nor grocery flows are changed. Verification
tokens and password recovery remain outside this mission.

## Local develop merge - 2026-12-05

Merged develop authentication/security/Next.js 16.5 dependencies with frontend discovery/simulated-pricing/plan UI. Root layout combines LocationLink/eager logo with AuthNavigation. src/prisma/db.ts retains lazy getDatabase/createDatabase and supplies a lazy db.orm compatibility export for develop's auth/health callers. GET /api/stores preserves both contracts: no parameters returns database catalog fields; ZIP/radius requests use Geoapify, validated before provider access. New regression tests cover the navigation composition and catalog success/sanitized failure/discovery validation.

Combined contract source preserves both feature branches' models. Contract artifacts were regenerated with Prisma, not manually reconciled. Hash 98e2bd4135ed588c7993f7dd2dd3e0ec71d315ee312269c4d2f333518c6345c3 is reached through two generated additive bridges: auth/rate-limit head 4fe9b854... -> combined adds simulated pricing; pricing head 83f1876d... -> combined adds auth fields/rate limiting. Historical migrations are untouched. Both paths were applied only to new disposable localhost databases with Product plus offer/user sentinel preservation verified, then cleaned up. Existing database/environment files remain unchanged. Application auth requires an approved migration/configuration before use on existing targets.

CI now uses isolated PostgreSQL/migrations and npm test combines offline frontend with auth unit/integration suites. Full merged result: 78 Node frontend tests plus 77 Vitest auth/API tests across 19 files passed, no skipped tests. Typecheck passed; lint has no errors and one inherited unused-parameter warning in rate-limit/client-identifier.ts. Production build required network-enabled retry for existing fonts. Browser feature acceptance for earlier missions remains pending; no new mission begun.


## Store-directory UI simplification - 2026-12-04

Removed the standalone grocery-store directory and its scroll/layout styles. Existing StoreExplorer loading/error/retry, empty-location and capped/omitted-result notices now accompany the catalog/comparison results directly. Attribution is a compact Geoapify/OpenStreetMap paragraph below results; simulation disclaimers remain visible. Store identities/addresses/distances remain in One Store, Split & Save, individual comparisons and plan review only. StoreExplorer still makes the same combined /api/pricing request with applied ZIP/radius; server discovery, /api/stores, geographic filtering, PostgreSQL pricing profiles and assignment logic are unchanged. No extra request, replacement store list, schema or dependency introduced.


## Mission 3 implementation - 2026-12-04

### Comparison and review

compareOffers still owns eligibility and all money calculations. Its existing listings/complete baskets/best offers/split total are preserved. It now also exposes incompleteBaskets (eligible lines, missing items, partial cent total) and splitOffers (price-equivalent physical-store assignments). Split ties are resolved in deterministic product order: fewest cheapest candidates, then item ID. Each product reuses an already-assigned store where possible, otherwise shortest known distance, then stable store ID; unknown distance sorts last. This greedy heuristic cannot increase the cheapest-item total and makes no minimum-stop or route-optimality claim. Display-oriented bestOffers retain existing name/ID price ties for individual cards.

ShoppingStrategies preserves One Store as default and existing complete ranking and split summaries. Complete basket cards are directly selectable through a native radio group, with a selected border/status; the highest-ranked complete basket is selected by default, or a confirmed alternative is restored. Three cards appear initially, with further ranked cards revealed three at a time in the same comparison interface; a restored selection is kept visible. The radio label covers only the card summary; native expandable basket details sit outside it, keeping selection and expansion independent. No location dropdown/modal/store directory is rendered. Incomplete baskets remain separate with ten-per-page browsing and no selection action; absent complete baskets never select a partial location implicitly. Address rendering strips a duplicate leading store name at a comma/semicolon separator; raw provider/stored addresses are preserved. The default plan review is a compact summary: selected strategy, store names/concise addresses, prominent total, product coverage, unique stops, distance when there is one stop, and assigned coupon-product count. It omits the duplicated product breakdown, dataset version and applied preference text. Positive supported savings appear only with a complete comparable basket baseline; zero/negative/unknown savings remain absent from the summary while existing comparison-result messaging is retained. Incomplete warnings and Use This Plan remain; only complete plans confirm. Summary fields are derived from the existing PlanDraft without changing prices or serialized data. Full assignments, quantities, unit/line cents, coupon/expiry, physical IDs, full addresses, applied context/dataset/timestamp and validation/persistence remain intact for Mission 4. Simulation labels and tax/travel exclusions remain visible. Native controls and responsive CSS are implemented; visual/native-keyboard acceptance remains pending.

### ShoppingPlan v1 contract for Mission 4

src/shopping-plan.ts exports PlanContext, PlanLine, PlanStore, PlanDraft, ShoppingPlan, reviewShoppingPlan, confirmShoppingPlan and readConfirmedPlan. The contract contains:

- version: 1, pricingSource: simulated, strategy: one-store or split, complete: true, confirmedAt ISO timestamp.
- context: applied five-digit ZIP, radius (1/5/10), coupon preference, fetched pricing dataset version and selected product identities/quantities; inputKey is a deterministic serialization, independent of item order and display-name changes.
- stores: grouped string physical store IDs with real names, addresses, nullable coordinates/straight-line distance, item/product IDs, product metadata/quantities, unit/line cents, coupon-required/code, known expiry and cent subtotals.
- totalCents, partialSubtotalCents, comparable baselineCents/savingsCents (nullable), covered/requested product counts, unique stopCount, missingProducts. Confirmed plans require full coverage and an empty missingProducts array; incomplete drafts remain reviewable but are not persisted as confirmed.

readConfirmedPlan(serialized, currentAppliedContext) is the required consumption boundary for Mission 4. It checks version/source/strategy, supported applied inputs and dataset version, canonical input identity, product/store uniqueness, quantities, coupon preference, known expiry, nonnegative safe integer cents and arithmetic, complete coverage, stop count, subtotals/total and savings consistency. It returns null for malformed/stale plans or unknown dataset. Cached prices are simulated estimates and must never be treated as trusted server prices. Do not read raw storage JSON as a valid plan or substitute a compile-time dataset for the current pricing response. Mission 4 must obtain current inputs/dataset before consuming confirmation.

### Browser persistence and invalidation

use-shopping-plan.ts uses the existing useSyncExternalStore/localStorage/listener pattern, with grocery-deal-hunter:shopping-plan:v1 as a separate key. It validates against applied context on every consumption, hides invalid snapshots synchronously and removes them in an effect. Dataset context comes from the existing /api/pricing response; an unknown dataset yields no confirmed plan without prematurely deleting stored confirmation during loading.

Existing list/preference mutation paths clear plan storage synchronously only when meaningful applied products/quantities/ZIP/radius/coupon settings change. This works away from /compare and prevents changing then reverting inputs from reviving confirmation. Storage events synchronize plan changes and invalidate on meaningful list/preference edits in other tabs; no-op writes and item reordering retain confirmation. Draft location fields never enter plan context or invalidate saved confirmation. Failed writes/removal retain conservative in-memory state and report session-only persistence. Actual navigation/refresh and multi-tab browser behavior remain to be observed; tests exercise fresh hook instances and mocked storage events.

No API/schema/provider/dependency changes, shopping-trip UI or migration/seed operations. Final checks after compact plan-summary refinement (2026-12-05): 77 tests (18 plan tests), lint, typecheck and production build pass; browser host unavailable. Mission 2 remains acceptance-pending despite its committed implementation. Historical sections below record their earlier baselines.


## Mission 2 grid refinement - 2026-12-05

ItemPriceComparison is now Compare Individual Prices, a full-width grid below the strategy/list row. Container queries use 1/2/3 columns based on the section width (560px and 900px thresholds), avoiding a three-column grid squeezed into the sidebar's main column. Cards retain cream/green styles and show a contained image, product metadata/quantity, lowest eligible package price, multi-quantity total and three cheapest eligible real-store offers with distance and compact coupon badge. Existing compareOffers totals and name/ID sorting remain unchanged.

Compare More Stores opens a native modal dialog with full addresses, cent-based line totals/differences, detailed applied coupon/code and known offer expiry. Eligible and unavailable listings have separate views, ten rows per page, page clamping on result changes and reset on filter/reopen. Detailed rows mount only while open; compact previews remain at three. Native dialog close/Escape semantics handle dismissal/focus restoration; actual browser focus/layout verification remains pending. Leading duplicate store names are stripped only from displayed addresses. Missing prices never become zero; actual zero offers remain eligible.

src/product-images.ts maps the 15 existing negative catalog IDs to local WebP files, with a shared placeholder. Next Image provides responsive local delivery; CSS uses consistent contain sizing and alt text describes generic illustration versus placeholder. No schema or image-provider API. public/products contains 16 transparent 384px WebP images, original SVG sources, source URLs/conversion notes and OpenMoji's CC BY-SA 4.0 license. Visible image attribution/license links appear with the simulation disclaimer; generic category/ingredient illustrations do not assert actual retailer brands/packaging/cuts. Sources downloaded during development only. All WebP files together are 93,770 bytes.

Final verification: 75 tests, lint, typecheck, production build and diff checks pass. Seven comparison tests use the existing hook/event-handler harness and mocked Next Image, including asset ID/format/dimension/fallback checks. The asset contact sheet was inspected locally. No real browser layout/dialog-focus or optimized-image HTTP endpoint verification claimed. One Store, Split & Save, confirmation, API discovery and pricing assignments remain unchanged. Historical inventories below describe earlier baselines.

## Mission 1 implementation update

Follow-up verification: `comparison-prerequisites.ts` now guards both homepage navigation and direct comparison rendering against empty/custom lists, invalid quantities, invalid ZIP, or pending location drafts. `resolveZip` defines URL/saved/default precedence and is reused by Explorer and global location links; links read current URL query inside Suspense to honor explicit ZIPs even on direct list-page navigation. Invalid/multiple ZIP parameters fall back to saved/default values. Tests verify these rules and restored-list compatibility. Browser host unavailable/native access timed out; interactive acceptance remains pending.

Guest confirmed ZIP, preferred radius, and coupon settings use `grocery-deal-hunter:preferences:v1`, validated by `shopping-preferences.ts` and exposed by `use-shopping-preferences.ts` through `useSyncExternalStore`. Radius accepts only numeric 1, 5, or 10, defaulting to 5 for missing/invalid values; old ZIP/coupon records migrate on read without loss. Storage events synchronize tabs; failed writes retain memory state and display a warning. A valid explicit URL ZIP overrides saved preferences; otherwise the saved ZIP (or 11201) is used after hydration. Radius is restored from saved preferences. Location form fields are drafts: Apply location validates and saves both together; Cancel changes restores confirmed values. Invalid drafts do not overwrite storage, and unapplied ZIP/radius changes disable homepage comparison navigation. The URL synchronization effect runs when the route ZIP changes rather than on every preference edit, so applying location is not overwritten by an old route render.

Catalog search includes brand and displays the lowest eligible package price using existing comparison logic. Mobile uses a native modal dialog with separate form IDs and the existing shared list editor; desktop retains the sidebar. The location form wraps on narrow screens. Radius selection is labeled preference-only: exact-ZIP mock filtering and all pricing calculations remain unchanged. No radius is sent to the demo API. Saved-list recovery deduplicates canonical product/custom-name identities (first valid record retained) and normalizes IDs so subsequent additions merge correctly. No backend or schema changes.

Current Mission 1 verification: 17 targeted list/preference/comparison tests pass; full suite 41 tests pass with no skips, lint passes, typecheck passes, and production build passes. Browser inventory again reports the browser access host unavailable. Responsive appearance, drawer focus/Escape behavior, and interactive navigation/refresh acceptance remain unverified; Mission 1 stays IN PROGRESS pending those checks. Progress is being committed/pushed at the user?s request; no merge or later mission is included. Historical audit tables below describe the earlier baseline.

## Mission 1.1 — provider evaluation (2026-11-30)

Provider selection is approved: user directed Geoapify with server-only `geoapify_api` in `my-app/.env`. The key is now configured; approved live ZIP 11201 checks passed for 1/5/10-mile searches on 2026-11-30 (counts 133/198/198, all returned stores complete and within radius; larger searches truncated). Discovery interactive acceptance was subsequently confirmed by the user before Mission 1.2. The provider comparison remains research, not a comparative accuracy benchmark.

### Implemented discovery flow

`StoreExplorer` fetches the combined `/api/pricing?zip=...&radius=...` response using confirmed preferences, never draft input. Its component key includes confirmed ZIP/radius, so location changes clear old results and abort stale requests. The standalone `/api/stores` discovery API remains supported and is not separately requested by this UI. The server requires one valid five-digit ZIP and one radius of 1/5/10, reads only `process.env.geoapify_api`, geocodes an exact US postcode, then searches supermarket, convenience, produce, organic, and health-food categories. The provider-independent interface returns location-only records. A separate service computes Haversine distance, deduplicates provider-scoped IDs, inclusively filters by 1609.344 meters/mile, and sorts by distance with ID tie-breaking.

At most 200 upstream results are requested per search, one geocode plus one Places call, with a 15-second overall deadline. Responses flag potential truncation and omitted incomplete listings. No automatic retries, database writes, or provider keys reach the client. Missing credentials return 503, unlocated ZIP 404, malformed requests 400, upstream quota 429 with Retry-After, timeout 504, and other upstream failures 502/503 with safe messages. Every response uses no-store. Geoapify/OpenStreetMap attribution appears below the existing results area; loading/error/empty-location and discovery-limit messages appear within that area. No standalone discovered-store directory is rendered. CI requires no credentials or external calls.

The raw discovery endpoint has no product offers. Mission 1.2 below adds an explicitly simulated database pricing join through a separate endpoint. Existing `/api/demo/stores` remains solely for labeled demo catalog/comparison. This preserves grocery lists without pretending real locations have prices. ZIP-centroid/straight-line distance and incomplete-listing limits are visible. Live discovery setup and verification remain pending; a successful mocked radius test does not establish real local grocery coverage.

Setup: save `geoapify_api=<your key>` in ignored `my-app/.env`, then restart Next.js. Do not use NEXT_PUBLIC, commit the file, or paste the key into chat. Only presence was checked. No account or paid plan was created.

### Provider comparison

| Criterion | Google Geocoding + Places | OSM Nominatim + Overpass | Geoapify Geocoding + Places |
| --- | --- | --- | --- |
| Coverage | Broad international service; regional differences apply. | Worldwide community map; completeness varies locally. | Worldwide open-data service; source coverage varies locally. |
| Grocery accuracy | Place-type search for grocery/supermarkets; local benchmark required. | Explicit shop tags; missing/misclassified stores and incomplete addresses are possible. | Supermarket/food categories; same local completeness risks as underlying open data. |
| Cost/quotas | Global list: geocoding 10,000 free events/month, then $5/1,000 at first paid tier; Nearby Search Pro 5,000 free/month, then $32/1,000. Field masks affect SKU; project rate quotas separate. | Public Nominatim max 1 request/sec application-wide. Public Overpass is shared/best-effort, with a broad guideline of 10,000 requests/day and 1 GB/day; not a commercial capacity commitment. Self-hosting costs infrastructure. | Free: 3,000 credits/day, up to 5 requests/sec. First paid plan: $59/month for 10,000 credits/day. Geocoding: 1 credit/request; Places limit <=20: 1 credit; larger queries cost more. |
| Radius | Circle restriction and distance ranking; Nearby Search returns at most 20 places/request. | Overpass around queries; geocoding is a separate service. | Circle filter in meters, proximity ordering, pagination (up to 500/page). |
| Identity | Place IDs, subject to lifecycle changes; do not identify by display name. | Namespace element type plus OSM ID; node/way duplicates and remapping need handling. | Provider place IDs and source IDs where available; namespace and deduplicate per provider. |
| Attribution/storage | Google branding and applicable third-party attribution; storage restrictions with place-ID exceptions. | OSM attribution and ODbL obligations; public-service policies also apply. | Free-plan Geoapify/data-source attribution. Places FAQ permits caching/storage/redistribution; preserve underlying source-license obligations. |
| Complexity | Moderate: two APIs, billing, field masks, policies and result cap. | Highest for a reliable app: separate services, shared capacity, tag/address normalization or self-hosting. | Lowest initial integration burden: geocoding and category discovery under one managed service/key. |

The coverage/complexity assessments are architectural judgments, not a live accuracy comparison. Do not promise exhaustive stores, permanent IDs, complete addresses, or current operating status for any provider. Benchmark several approved US ZIPs, including urban/suburban/rural areas, before judging grocery relevance.

Source references: [Google pricing](https://developers.google.com/maps/billing-and-pricing/pricing), [Nearby Search](https://developers.google.com/maps/documentation/places/web-service/nearby-search), [Google attribution/storage](https://developers.google.com/maps/documentation/places/web-service/policies), [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/), [Overpass capacity](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html), [OSM license](https://www.openstreetmap.org/copyright), [Geoapify pricing](https://www.geoapify.com/pricing/), [credit calculation](https://www.geoapify.com/pricing-details/), [Places reference](https://apidocs.geoapify.com/docs/places/), [geocoding reference](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/), [Places storage FAQ](https://www.geoapify.com/places-api/). Prices/terms must be rechecked before enabling a paid plan.

### Recommendation and proposed integration

Recommend Geoapify's free plan for this MVP: managed ZIP lookup plus grocery-category search, explicit radius support, and a bounded no-card entry plan. Approval is still required even for a free external service. Google is an alternative if measured local relevance justifies billing/policy overhead. Public OSM instances are suitable for limited experiments, not the default backend for a growing consumer app.

After approval and Mission 1 completion:

- Server geocodes a US ZIP, verifying country/postcode and finite coordinates rather than accepting the first fuzzy result. ZIP syntax validity alone does not establish geographic validity. Distances are from the ZIP representative point, not a user's home.
- A small provider interface returns normalized locations: provider-scoped ID, name, formatted address, latitude/longitude, attribution. Do not reuse numeric demo store IDs or join by name. Missing identity/address/coordinates must be rejected or explicitly reported as incomplete, never invented.
- `GET /api/stores?zip=11201&radius=5` accepts only one ZIP/radius value and radii 1/5/10. Convert miles with 1609.344 meters/mile; compute Haversine distances server-side, exclude out-of-radius records, deduplicate provider IDs, then sort by distance with deterministic ID tie-breaking.
- Apply a bounded page/result budget and expose truncation. A larger radius changes eligible area but cannot guarantee a different or exhaustive result set. Test boundary distances and coordinate order explicitly.
- Use server-only `geoapify_api` (the user's approved name), no NEXT_PUBLIC prefix, no client credential logging. Set bounded timeout/request budgets and rate-limit handling; distinguish invalid parameters, unmatched ZIP, no stores, configuration failure, upstream quota, malformed responses, and outage. CI uses injected/mocked responses only.
- Keep real locations and fictional offers separate. The current `DemoStore` includes products and assumes local numeric identities; add a location-only type/view rather than pretending real stores have fixture inventory. Real location success must not imply price availability. Existing mock comparison can remain explicitly labeled until a later pricing mission.
- Keep the existing radius disclaimer until this flow is implemented and verified; then replace it with ZIP-centroid/straight-line-distance and provider-limit explanations only in the live discovery view.

Verification: mocked tests cover coordinates/Haversine, 1/5/10-mile eligibility, boundary inclusion, duplicate IDs, order, strict request parameters, provider request shape, complete record normalization, missing key, quota, network failure, malformed JSON/data, mismatched country/postcode, empty results, truncation, and aborted requests. Full suite 46 tests, lint, typecheck, and production build pass. Live checks did not call Geoapify because the configured key was unavailable. Mission 1.1 remains IN PROGRESS for live/interactive acceptance and the outstanding Mission 1 prerequisite.

## Mission 1.2 - implemented database-backed simulated pricing

### Approval and prerequisite

The user confirmed pending Mission 1.1 interactive acceptance and approved the two additive models, integer cents, 20 immutable versioned slots and stateless assignments. Mission 1.1 is complete based on that report plus prior live/mocked checks; no new agent browser acceptance is claimed. Migration approval covers only confirmed isolated local development/test databases. No shared/production database was modified.

### Physical schema

Product remains the catalog identity and retains all prior relations. Added only its reverse simulatedOffers relation. New tables:

| Model | Physical constraints |
| --- | --- |
| PricingProfile | String profileId primary key; datasetVersion, profileIndex, simulation label; unique (datasetVersion, profileIndex); CHECK profileIndex is 0 through 19 |
| SimulatedOffer | Composite primary key (profileId, productId); foreign keys to PricingProfile and existing Product; indexes on productId and profileId; integer regularCents and nullable saleCents/couponCents, optional couponCode, available Boolean, nullable validity timestamps |

Database checks reject negative cents, sale above regular price, coupon above effective price, coupon price without a code, and invalid validity ordering. No existing table columns or historical migrations changed. No assignment table exists. Migration 20261201T0203_simulated_pricing is additive and chains from 20261003T0423_link_supabase_auth. Generated contract hash: 83f1876d9af75fcfa226b355ab0ec92611ddb2e58b52ab63a80269dd704f860b.

### Immutable dataset and deterministic assignment

Dataset simulated-v1 has exactly 20 slots, indexed 0-19, with IDs simulated-v1:00 through simulated-v1:19. Assignment hashes UTF-8 datasetVersion + one NUL byte + canonical provider-scoped store ID using SHA-256, interprets it as an unsigned integer, takes modulo 20, and formats the slot ID. No result position, user/session, ZIP/radius or database row ordering affects the result. Known test vector geoapify:A maps to simulated-v1:07. A dataset content change requires a new version; modulus never comes from current row count.

Runtime never persists or updates assignments. Price profiles have simulation labels only; real names, addresses, coordinates and Geoapify identifiers remain in discovery response objects and are not written to profile or legacy store records. Multiple stores/users may reuse a profile safely.

src/simulated-seed.ts reads the old JSON only as offline seed/test input, retaining the 15 existing product IDs, names, brands and package metadata. Fixed formulas use integer cents and fixed date windows; profiles include conditional coupons, unavailable rows, expired/future rows and deliberate absent offers. No random numbers or seed-time-relative validity is used. scripts/seed-simulated.mjs performs insert-if-absent plus equality/drift checks in a Prisma transaction. Product collisions or changed existing versioned rows abort instead of overwriting records. Concurrent conflicting inserts fail safely under constraints; normal sequential reruns are idempotent.

### Server and browser flow

- src/prisma/db.ts creates a lazy shared Prisma PostgreSQL runtime only when getDatabase() is called with configuration. Build/imports do not connect to a database.
- prismaPricingRepository reads the 20 matching profiles, their offers, and referenced Products with the existing fluent Prisma ORM. Missing/incomplete datasets fail explicitly.
- loadSimulatedPricing combines trusted Geoapify discovery with repository rows, filters inactive/unavailable/invalid offers, and attaches simulated offers to the original location objects by hashed ID. All internal row arithmetic uses integer cents; display values use the established ProductOffer dollar shape and comparison conversion, preserving old list/comparison callers.
- GET /api/pricing?zip=...&radius=... validates single-value ZIP/radius, obtains trusted locations/catalog/offer data server-side, returns source/dataset/profile metadata, and sanitizes errors. Database/setup failures return 503 with no prices or fixture substitution.
- StoreExplorer now consumes this endpoint, including its database catalog. It no longer calls /api/demo/stores. The standalone NearbyStores directory has been removed from the UI. Store details are displayed only in strategies, individual comparison cards and plan review; discovery metadata supplies compact truncation/omission notices without duplicate requests. ZIP/radius changes remount the request scope; stale requests are aborted. Guest list storage/product IDs and coupon choice remain compatible.
- Active UI labels prices, discounts/coupons and availability as simulated, alongside real store names and source attribution. Missing eligible offers stay unavailable, never zero. The legacy /api/demo/stores endpoint is retained solely as a fixture compatibility/test surface, not a browser pricing source or runtime fallback. No pricing endpoint imports mock JSON or the seed module.

### Isolated verification and configuration

npm run db:verify:simulated always creates a new, uniquely named empty database on an explicitly local host. It never applies migrations to the configured original database. It applies the migration chain to the new target, inserts an unrelated preservation-test product, seeds twice, compares full data hashes, checks Prisma retrieval and rejects invalid constraint writes. It closes pools and retains the isolated database for local use. Existing .env.local is never overwritten.

Verified target: grocery_pricing_m12_8d0129f360d8, PostgreSQL 18.3. Results: 20 profiles, 285 offers, 15 catalog products plus one unchanged preservation-test product (16 total), zero fictional Store rows. Two seeds produced identical full data hashes. An earlier failed CLI-path attempt left a separate empty test database; no existing database was altered.

New ignored my-app/.env.local points Next.js at the successful isolated target; original .env is unchanged. Restart Next.js after configuration changes. npm run db:seed:simulated reads an explicit SIMULATED_SEED_DATABASE_URL first, then .env.local, then DATABASE_URL, and refuses any host/name outside the isolated Mission 1.2 pattern. Shared rollout needs separate permission and deliberate target validation; do not weaken these guards casually.

Live /api/pricing verification with that database and the approved Geoapify key returned HTTP 200: 133 real stores in ZIP 11201 at one mile, 15 DB products, simulated-v1, stable assignments, preserved provider IDs and simulated offer labels. Original database credentials were never printed. Geoapify required network permission retry.

### Verification and limits

52 automated tests pass with no skips, including six new pricing tests for stable assignment/reuse/versioning, exact cents, eligibility/missing offers, actual repository query contracts, service composition, and fail-closed API behavior. Local database verification separately established migration/seed/FK/uniqueness/check behavior. Lint, typecheck, production build and migration integrity checks pass. Tests in CI use controlled repositories/providers and need no production secrets; the opt-in isolated database script is not a CI step.

Browser UI was not re-run by the agent; previous interactive acceptance was user-reported. Simulated availability is not retailer stock. Geoapify retains result caps and source completeness limits. Dataset edits require versioning and the seed is deliberately limited to isolated targets. Existing tooling warns about a parent lockfile and unsynced Prisma skills; verification succeeded. No production rollout, dependency upgrade, commit/push/merge, or Mission 2 work.

## Continuous integration — Mission 0.2

Finalized 2026-11-30 UTC: hosted push run [46291444962](https://github.com/sab-chen2/grocery-deal-hunter/actions/runs/46291444962) and PR run [46330587227](https://github.com/sab-chen2/grocery-deal-hunter/actions/runs/46330587227) both passed all verification steps on Ubuntu. Results are visible on [PR #12](https://github.com/sab-chen2/grocery-deal-hunter/pull/12). This supersedes the earlier pending-hosted-verification notes below. Mission 0.2 is COMPLETED; Mission 1 remains unstarted. No application changes or repeated local verification were needed.

Repository-root `.github/workflows/ci.yml` runs on every push and on pull requests (opened, synchronized, or reopened), without branch/path filters. It contains one GitHub-hosted `ubuntu-latest` job named `Lint, types, tests, build`, with a 20-minute timeout. New runs cancel older runs for the same event/ref. Steps fail normally; failures are not suppressed.

The workflow uses the official [checkout](https://github.com/actions/checkout) and [setup-node](https://github.com/actions/setup-node) actions at v7, a read-only contents token, and no persisted checkout credentials. Setup uses `my-app/.node-version` (26.4.0, matching the locally verified baseline), caches npm downloads keyed by `my-app/package-lock.json`, and runs shell commands from `my-app`. Node's test runner needs TypeScript stripping; locked Prisma CLI requires Node >=22.18.0. No previous version pin existed.

Verification sequence:

1. `npm ci`: install the committed dependency versions, including development tools.
2. `npm run lint`: existing ESLint rules with generated-contract exclusions only.
3. `npm run typecheck`: `next typegen && tsc --noEmit --incremental false`, so a fresh checkout does not depend on stale or absent Next.js global route declarations.
4. `npm test`: Node's built-in runner over every `tests/*.test.mjs`, with TypeScript stripping enabled.
5. `npm run build`: existing production Next.js build.

No dependencies or lockfile versions were changed by adding npm scripts. No database services, migrations, seeding, or Prisma contract regeneration run in CI. Generated contracts are committed and the active fixture flow does not import the database runtime. `DATABASE_URL` is only required for explicitly invoked database operations; no dummy credentials or repository secrets are configured for this pipeline. Tests use controlled data rather than live grocery/geocoding APIs.

The pipeline does not deploy, publish packages, upload artifacts, or modify repository files remotely. Its only configured environment value disables Next.js telemetry. Network access is still needed for GitHub actions, Node/npm downloads, and the application's pre-existing Google Fonts build downloads; CI introduces no new application API integration.

Future missions must run the same commands and document results under `AGENTS.md`. Local validation is not proof of a hosted GitHub run. The first push containing the workflow must confirm Linux runner execution; requiring its status for merges is a separate repository-settings decision. Browser tests, live database/provider checks, and deployment are outside this baseline.

Mission 0.2 verification (2026-11-29): a clean temporary Windows copy using Node 26.4.0/npm 11.2.0 passed `npm ci`, lint, typecheck, all 32 tests, and production build, without `.env` or `DATABASE_URL`. Route types were generated from scratch. Registry/font downloads required network-enabled retries. YAML structure and command wiring were checked locally; GitHub execution has not been observed. Existing app/test/migration/asset contents and the lockfile were preserved.

The install reported existing transitive peer warnings and 30 dependency audit findings (1 low, 12 moderate, 16 high, 1 critical), plus an ESLint deprecation warning. No dependency remediation or reachability assessment was performed. Track that separately; this workflow adds the requested quality/build checks, not a new audit gate or dependency upgrades.

## Maintenance update — Mission 0.1, 2026-11-29

The Mission 0 findings below are a historical audit snapshot. Mission 0.1 resolves its test-loading and generated-file lint failures without changing runtime architecture or application functionality.

- All 32 tests pass with `node --experimental-strip-types --test tests/*.test.mjs`; no skips or TODOs.
- `demo-pricing.test.mjs` now loads and retains its four existing pricing/search tests, with new price/coupon validity-boundary coverage replacing obsolete distance assertions.
- `demo-stores-route.test.mjs` replaces the removed geocoding route's tests with current exact-ZIP API coverage: matching and unknown ZIPs, leading zeros, validation, search combinations, headers/order, catalog shape, and no external fetches.
- Provider-response, quota/auth, and distance tests are deferred until Mission 6 chooses an actual provider; they are not evidence of working geographic support.
- ESLint ignores only generated `src/prisma/contract.d.ts` and `migrations/snapshots/**/contract.d.ts`. Runtime, application, and migration code remain checked; an in-memory deliberate application-rule violation confirmed enforcement.
- `npm.cmd run lint` and `npx.cmd tsc --noEmit --incremental false` pass. `npm.cmd run build` passes on network-enabled retry after the sandbox could not download Google Fonts; all 10 static pages generated.
- Existing unrelated working-tree files were preserved by SHA256 comparison. No generated files, schema, runtime, or dependencies were edited.

No baseline blocker remains. Fresh font downloads still require network access, and Next.js warns about an ignored lockfile outside the repository. Browser interaction, live database/provider integration, and deployment remain unverified. Mission 1 has not started. See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for changed files and the completion record.

## Mission 0: verified architecture, 2026-11-29

This audit describes the working tree at commit `f31fdc0`, including pre-existing uncommitted frontend changes. These are observed baseline features, not application changes delivered by Mission 0. Paths below are relative to `my-app/` unless specified otherwise. Sections after this audit describe target requirements, not completed functionality.

Assumed workload: a small guest demo with 3 stores, 15 products, and 45 price listings. Production load, live data, and browser usability were not verified.

### Runtime and data flow

- Next.js App Router 16.3.6, React 19.2.8, TypeScript, and Tailwind CSS 4 are declared in `package.json`. Most presentation uses custom rules in `app/globals.css`.
- `/` and `/compare` are server wrappers around client `StoreExplorer`. They await URL parameters and default missing/malformed ZIP values to `11201`.
- `StoreExplorer` fetches the static API and computes comparisons in the browser. No server-authoritative comparison endpoint exists.
- Prisma uses PostgreSQL contract/runtime release-candidate packages, not a conventional `@prisma/client` setup. `src/prisma/db.ts` exists but is not imported by the active shopping pages or API.

```text
mock-data.json -> mock-stores.ts -> currentOffers
                                      |
                             GET /api/demo/stores
                                      |
                                  StoreExplorer
                                      |
localStorage <-> useShoppingList -> compareOffers
                                      |
                      item table / one-store / split results
```

### Feature inventory

Implemented means present in source, with automated verification where recorded below; it does not imply browser acceptance testing.

| Feature | Status | Evidence and gap |
| --- | --- | --- |
| Catalog search and selection | Implemented | `store-explorer.tsx` filters name/category/size and adds exact product IDs. Catalog rows omit brand and available prices. |
| Guest list editing | Implemented | `shopping-list-panel.tsx`, `shopping-list.ts`: add/remove, merge duplicate additions, quantities 1–999, maximum 200 lines. Tests pass. |
| Custom product matching | Implemented | Explicit product/size matching before normal comparison navigation. |
| ZIP configuration | Partial | Five-digit input and exact-ZIP filtering only; no geocoding or radius filtering. |
| Desktop/mobile list | Partial | Sidebar exists; mobile stacks it below content. No drawer/bottom sheet; browser usability unverified. |
| `/compare` individual offers | Partial | `item-price-comparison.tsx` uses a scrollable table, only on the comparison page. Shows prices, quantities, differences, addresses, and coupon notes. Cards, brand, and expiration display are missing. |
| One-store strategy | Partial | Default view shows up to three complete baskets ranked by total. No incomplete-store coverage or confirmation. |
| Split strategy | Partial | Best per-item offers, total, and savings exist. Stop count, confirmed plan, and store-reuse tie handling are absent. |
| `/shoppinglist` | Implemented editor | Reuses the guest panel; its home link does not preserve a non-default ZIP. |
| `/shopping-trip` | Missing | No route, confirmed assignments, directions, checkboxes, or checklist persistence. |
| `/login`, `/signup` | Partial UI only | `auth-form.tsx` validates input and reports preview-only status; no account/session request. |
| `/saved` | Placeholder | Named lists and favorite stores are not connected. |
| Comparison backend | Missing | No `POST /api/compare`; only static offer retrieval is implemented. |
| Real grocery/location data | Missing | Google Maps packages remain installed, but no active map or geocoding integration exists. |

### Reuse and persistence

Reuse `StoreExplorer` loading/error/retry states, `ShoppingListPanel`, `useShoppingList`, list validation helpers, `compareOffers`, `currentOffers`, and `dollars`. `ShoppingListPanel` has an optional close callback, but no drawer currently uses it. Replace `ItemPriceComparison` presentation in Mission 2 rather than duplicating calculations.

`useShoppingList` uses `useSyncExternalStore`, a module snapshot, and storage events for cross-tab updates. Browser storage failure falls back to memory for the current page lifetime. Stored lists contain ID, name, quantity, optional product ID and size, not offer prices.

| State | Current behavior | Remaining work |
| --- | --- | --- |
| Items | localStorage key `grocery-deal-hunter:shopping-list:v1` | Preserve existing format and fallback behavior |
| ZIP | URL query and component state | Persist preference and preserve context across all relevant navigation |
| Coupons / strategy | Component state; reset on remount | Validated browser preferences |
| Search query | Component state | No new persistence required |
| Radius | Absent | Do not claim filtering until geography support exists |
| Confirmed plan / checklist | Absent | Missions 3–4 browser state; prices remain estimates |

### Actual API and mock provider

`GET /api/demo/stores` is the only API route. It accepts optional `zip` and `q`, rejects malformed nonempty ZIPs and searches over 100 characters, applies exact-ZIP/search filtering, sorts stores by name, and returns `{ stores }` with `Cache-Control: no-store`. Unsupported ZIPs return an empty list. It never queries PostgreSQL.

`mock-data.json` provides Fresh Basket, Budget Pantry, and Neighborhood Foods in `11201`, 15 products, 45 prices, and 6 deals. Negative IDs are intentional. Store names omit “Demo,” but page disclosures identify fictional data. A listed price is not confirmed stock.

`mock-stores.ts` builds offers at module initialization with null validity bounds and a fixed observation date. `scripts/seed-demo.mjs` separately seeds the same catalog into a restricted local database with seven-day validity. Seeding does not change the active static API. No seed or migration was run during this audit.

### Existing calculation semantics

`currentOffers` filters active price/deal windows and selects the latest observed active price per product/location. It rejects invalid regular prices, uses the lower valid sale/regular price, and returns the lowest active coupon separately. Non-coupon fixture deals are already folded into sale prices by the adapter. Intermediate arithmetic uses cents, but returned offers use dollar numbers. Returned `validUntil` describes the price row; independent coupon expiry is not exposed.

`compareOffers` matches exact product IDs, assuming each catalog ID identifies a specific package. It does not compare size strings or normalize units independently. Invalid quantities, missing offers, and invalid prices are skipped. Opted-in coupons must be finite, nonnegative, and cheaper than the ordinary price; actual retailer eligibility is not verified.

- Package price becomes `Math.round(price * 100)` before quantity multiplication. Line totals, basket totals, differences, and savings are cents.
- Returned fields: `listings` (including partial store lines), `baskets` (complete only), `bestOffers`, `missingItems`, `splitTotal`, and `savings`.
- Complete baskets and per-item offers sort by cents then store name. Equal-price ties do not prefer stores already included in a split trip.
- An empty or incomplete split list has null total. Savings is null without both a complete split total and complete single-store baseline.
- Expiration is an upstream responsibility: the engine does not recheck dates. A future live adapter must supply current eligible offers on each request.

### Database baseline

`src/prisma/contract.prisma` defines User, UserLocation, Session, Store, StoreLocation, Product, Price, Deal, GroceryList, GroceryListItem, ProductMatch, FavoriteList, FollowedStore, and FollowedItem. Generated contracts live beside it; `prisma.config.ts` uses the contract-based PostgreSQL configuration and `DATABASE_URL`.

Price fields are Decimal with observation and validity timestamps. Store and StoreLocation are separate entities; future assignments must use location IDs even though fixtures currently give both entities the same ID. GroceryListItem stores a search term and relates to products through ProductMatch, so account synchronization cannot blindly copy browser objects.

Two committed migrations initialize the schema and add nullable unique `supabaseAuthId` while dropping the old password hash. Schema files and `AUTH-MIGRATION.md` do not prove a connected auth runtime or current live migration state. No trip/checklist model exists or is needed for guest browser persistence. No schema changes are authorized by this audit.

### Architectural concerns and dependencies

1. **Verification baseline repaired in Mission 0.1.** The audit originally found two unloadable test files and generated-file lint errors. Active offer/expiration tests now execute, current exact-ZIP behavior has dedicated route tests, and generated contracts are narrowly excluded from lint. Continue checking runtime and migration code.
2. **Location context can diverge.** Typing a new ZIP without submitting leaves Compare using `initialZip`; global home/list links drop ZIP context. Mission 1 must distinguish typed and applied location and preserve it through navigation.
3. **Client state is not API validation.** The stored-list parser deduplicates row IDs, but distinct row IDs may refer to the same product. Current UI-generated IDs are canonical; Mission 5 must normalize/reject duplicates and resolve identity/size from trusted products. Preserve support for negative fixture IDs.
4. **Live data needs validation.** The client checks only that `stores` is an array. Controlled fixtures fit this assumption; future providers require validation of dates, discounts, package identity, monetary ranges, and safe-integer totals. Do not trust client prices or apply expired offers supplied directly to the engine.
5. **Coupon preference is not eligibility.** Current metadata cannot express all retailer restrictions or separate coupon expiry. Add those guarantees and freshness information before real data is enabled.
6. **Legacy plans conflict.** Repository-root `frontend.md` specifies exact-ZIP filtering, removal of map features, account work, and possible MySQL reconciliation. Current runtime/schema are PostgreSQL-based; active mission docs defer accounts and add future radius filtering. Follow `AGENTS.md` and assigned missions. Do not switch databases, restore maps, or implement accounts based on the older plan. Resolve real geographic/provider choices in Mission 6.

For Missions 1–4, continue with fixtures and existing calculations. Mission 5 can introduce server-authoritative comparison using server-owned fixtures first; it need not wait for database or provider access. Validate bounded nonempty input lists, quantities, duplicate identities, known products, ZIP, and coupon preference. Do not silently accept a radius parameter while only exact-ZIP filtering is supported.

Mission 6 depends on provider access/terms, product normalization, location lookup, geographic filtering, freshness rules, and failure handling. No new state library, caching framework, or optimization service is justified for the current small demo.

### Verification — 2026-11-29

Commands run from `my-app` on Node v26.4.0:

| Check | Result |
| --- | --- |
| `node --experimental-strip-types --test tests/*.test.mjs` | 23 passed; 2 file-load failures: `demo-pricing.test.mjs` imports missing `distanceMeters`, and `location-route.test.mjs` imports missing `app/api/location/route.ts`. |
| `npm.cmd run lint` | Failed: 12 errors and 42 warnings, all in generated Prisma declarations under `src/prisma` and migration snapshots. |
| `npx.cmd tsc --noEmit --incremental false` | Passed. |

Tests use Node's built-in runner. No `npm test` script, browser-test framework, or repository CI workflow was found. Passing checks cover list operations/parsing, auth input validation, comparisons, fixture inventory, and the demo API. Expiration assertions exist but their test file does not currently load.

Not checked: browser/mobile/keyboard behavior, production build, database connectivity/migration status, deployed auth, real providers, deployment, or production load. `app/layout.tsx` downloads Google Fonts, so a fresh build can depend on network availability. These limits do not block completion of the documentation-only audit.

## Target Architecture (remaining missions)

Maintain separation between:

- UI presentation.
- Client-side state management.
- Product and offer retrieval.
- Price comparison business logic.
- API endpoints.
- Database access through Prisma.

Use existing mock data during initial frontend development.

Use the verified baseline above and preserve working components when implementing each assigned mission.

## Data Persistence

Target guest persistence (only grocery items currently implemented):

- Product IDs and quantities.
- ZIP code and search radius.
- Coupon preferences.
- Selected shopping strategy.
- Confirmed product-to-store assignments.
- Checklist completion states.

Browser-stored prices must not be treated as authoritative.

## Price Comparison Engine

Reuse the existing `compareOffers` function where appropriate.

Calculate monetary values using integer cents.

Item total = package price × quantity

Price difference = store item total − lowest eligible item total

Comparison rules:

- Compare identical products and package sizes.
- Exclude expired offers.
- Apply coupon prices only when eligibility and user preferences permit.
- Distinguish missing prices from confirmed product unavailability.
- Never rank incomplete baskets as complete baskets.

## Single-Store Strategy

Calculate the total cost of purchasing the entire grocery list from one store location.

Rank complete baskets by total price.

Return incomplete baskets separately with missing-product information.

## Split-Store Strategy

Assign each product to its cheapest eligible store location.

For equal prices, prefer stores already included in the plan where possible.

Calculate savings against the cheapest complete single-store basket.

If no complete single-store basket exists, report savings as unavailable.

Do not present an incomplete split-store basket as a complete shopping plan.

## Proposed Comparison API

Endpoint: `POST /api/compare`

Request fields:

- ZIP code.
- Search radius only once supported; do not silently ignore it with ZIP-only filtering.
- Product IDs.
- Quantities.
- Coupon preference.

Response fields:

- Individual product offers.
- Complete single-store baskets.
- Incomplete baskets.
- Missing products.
- Split-store assignments.
- Estimated totals.
- Estimated savings.

The server must validate inputs, retrieve trusted offers, and calculate prices independently.

## Database

Existing models have been reviewed above. Reuse them and seek approval before any justified schema change.

Implemented domain entities include:

- Products.
- Store locations.
- Prices and offers.
- Deals.

The existing schema remains the source of truth; changes require justification and approval under AGENTS.md.

## Data Integration

Keep data providers separate from price comparison logic.

Initially use mock providers. Later introduce real grocery offer and location providers.

Geographic radius filtering requires reliable store coordinates and location lookup.

## Testing Requirements

Cover:

- Quantity changes.
- Missing prices.
- Expired offers.
- Coupon eligibility.
- Equal-price offers.
- Complete and incomplete baskets.
- Invalid inputs.
- Monetary calculation accuracy.

## Architecture Status

Missions 0, 0.1, and 0.2 are complete, including hosted execution and visible successful PR results. Maintenance and CI updates supersede the audit's historical test/lint failures and lack of a CI workflow. No application runtime code or schema was changed by these missions. Mission 1 remains unstarted.
