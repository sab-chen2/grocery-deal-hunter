# Development Handoff

## Current mission

Auth Mission 2.2 Phase 3 frontend implementation and automated verification complete.
Live end-to-end testing requires approval; desktop/tablet/mobile and keyboard browser
acceptance remain unverified. Do not start password recovery or the next mission.

## Approved development migration - applied and validated

- Applied ONLY 20261207T0359_add_email_verification after matching the previously
  validated .env.local target/configuration and database OID 16740. It was the sole
  pending migration. Do not apply it again or generate additional migrations.
- Current combined head: 290eb7c12ac283cb52db859844d2ed9f160c7b2698da4f6e599bf8dd3c9cefa9.
  No pending migrations remain. User.emailVerifiedAt is nullable timestamptz;
  both existing users have NULL. EmailVerificationToken exists with zero rows.
- Before/after/final counts: User 2; Session 0; Product 16; PricingProfile 20;
  SimulatedOffer 285; RateLimit 2. GroceryList, GroceryListItem, UserLocation,
  FavoriteList, FollowedStore, FollowedItem, ProductMatch, Store, StoreLocation,
  Price and Deal are all zero. Counts AND existing row fingerprints match on all
  17 tables. Passwords/account/grocery data were preserved.
- .env and .env.local unchanged. No reset, backfill, application-session deletion,
  shared/production migration or real email. Original development server health and
  verification page GET returned 200 after migration; no manual restart was necessary.

## Phase 3 implementation

- Signup's generic success navigates to /verify-email; correct-password unverified
  login uses the existing EMAIL_UNVERIFIED contract to reach the same recovery page.
  Password validation, ordinary login/logout, Argon2id and guest shopping preserved.
- /verify-email: submitted address, decorative envelope icon, inbox/spam instructions,
  resend loading/error/generic success, 60-second cooldown and server Retry-After.
  Only normalized email/deadline are kept in tab sessionStorage with memory fallback.
- Backend fragment URLs are validated and stripped from history; raw tokens stay
  only in client memory. Explicit Verify My Account POST is required. No consumption
  on mount/GET. Invalid/expired/used links offer resend; transient failures allow retry.
- /verify-email/success: Email Verified Successfully and Continue to Sign In;
  no automatic session. Route-specific no-referrer/noindex headers, no token analytics,
  no token logging and no-store verification requests. Existing responsive auth layout,
  accessible labels, status/alert feedback and synchronous duplicate guards reused.
- No dependencies, schema files or migration artifacts changed in Phase 3.

## Verification

- Full suite: 101 frontend + 169 Vitest tests PASS (270 total), zero failures/skips.
  Includes all 32 DB tests on approved isolated grocery_auth_m211_20261206 only.
  Azure delivery mocked and credentials blanked in test child processes.
- Covers signup/unverified-login navigation, generic resend/cooldown, storage fallback,
  explicit confirmation, URL cleanup/effect replay, invalid/expired/used links, retry,
  loading/duplicate guards, mocked Azure failure/resend recovery, concurrency, atomic
  consumption, expiry/replacement, production limits, existing auth and guest regressions.
- Lint and generated-route TypeScript checks PASS. Final production build PASS (19
  pages/routes); network permission was needed for existing Google Fonts downloads.
  Build used a blocked fixture DB URL and blank Azure credentials.
- Development migration final read-only validation PASS: all counts/fingerprints,
  NULL users, empty token table, target identity and environment hashes unchanged.
  All seven isolated DB preservation fixtures also remain unchanged after the tests.
- Browser DOM host unavailable and native Chrome automation was not approved. No
  desktop/mobile screenshots, keyboard acceptance or live browser workflow is claimed.
  Temporary isolated preview server stopped; original development server preserved.
- Existing parent-lockfile build warning remains. The ignored local validation helper
  emits a Node DEP0190 warning for a fixed npm.cmd test invocation; tests still pass.

## Git and changed files

Branch feature/auth-integration; HEAD a5b6191. Working tree is dirty; no commit/push/merge.
Phase 3 changes: app/components/auth-form.tsx, app/components/email-verification.tsx,
app/verify-email/page.tsx, app/verify-email/success/page.tsx, app/globals.css,
next.config.ts, src/verification-state.ts, tests/auth-form.test.mjs,
tests/email-verification.test.mjs, tests/verification-state.test.mjs,
tests/helpers/component-harness.mjs and the three auth documentation files.
Preserved earlier uncommitted Phase 2.1 integration-test changes in
src/lib/auth/email-verification.integration.test.ts and
src/lib/rate-limit/check-rate-limit.test.ts. No credentials or issued tokens printed.

## Remaining boundaries and next actions

- Wait for approval before live end-to-end testing or any real email; Azure linking
  resolution remains user-reported. Mocked delivery cannot prove inbox arrival.
- Interactive desktop/tablet/mobile and keyboard acceptance remains a release gate.
- No existing session revocation approved or performed. Before production rollout,
  coordinate that separate approval; old account cookies may revive after verification.
- Production default rate limits securely share a restrictive bucket. Per-client
  capacity requires validated trusted ingress that overwrites x-real-ip and blocks
  direct origin access; do not weaken fallback or trust arbitrary forwarding chains.
- Next after delivery is best-effort; resend is recovery. Confirm hosting supports
  the existing 90-second route budget and 60-second Azure abort before deployment.
- Suggested commit: feat(auth): add email verification frontend workflow
