# GroceryHunter — Implementation Plan

## Mission Management

Status values:

- NOT STARTED
- IN PROGRESS
- BLOCKED
- COMPLETED

Implement one mission at a time.

Do not begin the next mission without explicit approval.

Only mark tasks as completed after verifying their implementation.

## Deployment Mission - Fixie SOCKS for Vercel Preview

Status: IN PROGRESS. The branch adds optional SOCKS5 connections to both PostgreSQL
clients. Local lint, typecheck, production build, 120 frontend tests and 219 auth tests
passed. A temporary local authenticated SOCKS proxy confirmed Azure TLS connectivity,
Prisma health and all 285 seeded offers, and a read-only query through the rate-limit client.

Preview deployment and acceptance are pending. Configure the Fixie secret and allowlist
in Azure, then verify health, simulated pricing and staging sign-in before Production.

## Deployment Mission - Vercel Integration Assessment

Status: ASSESSED; implementation/provisioning NOT AUTHORIZED. App hosting target is
Vercel; retain Azure PostgreSQL Flexible Server and existing ACS, no other DB provider.

- [x] Assess Node26/Next Node functions, Prisma RC/native Argon2, build and CI compatibility.
- [x] Verify public personal GitHub repo; document conditional Hobby eligibility and
  Pro/Static IP recommendation for restricted Azure PostgreSQL public TLS access.
- [x] Document exact settings/env/previews/cookies/header trust, pool limits and email
  lifecycle risks, direct migration job, hosted pricing seed blocker, costs and rollback.
- [ ] Confirm Azure DB quota/region and approve public allowlist vs verified private route
  and budget. B1ms cannot use Azure built-in PgBouncer; GP/pooling costs need approval.
- [ ] Separately authorize bounded-pool/hosted-seed preparation and Vercel-native runtime,
  TLS/headers/concurrency/delivery/live acceptance validation. No provisioning/deployment.

Only DEPLOYMENT_PLAN, HANDOFF and this document changed in assessment. No application,
dependency/schema/env/DB changes, new runtime tests or deployment/commit/push/merge.
Prior local results below remain historical, not Vercel platform proof.

## Deployment Mission 2 - Application Deployment Configuration (historical App Service target)

Status: IMPLEMENTED LOCALLY; Linux CI and Azure acceptance PENDING. No provisioning.

- [x] Node engines >=26.4.0 <27; .node-version unchanged. Lockfile root metadata only;
  all dependency resolutions preserved.
- [x] Standalone config, explicit native Argon2 tracing, filtered relocatable packaging
  with public/static assets and secret checks. Startup node server.js, platform PORT and
  HOSTNAME documented; migrations kept out of runtime artifact/startup.
- [x] Existing Ubuntu CI extended with relocated production startup/native/Prisma/auth/
  pricing/static/font/image/cache checks and Linux ZIP upload; no deployment/OIDC activation.
- [x] DEPLOYMENT_PLAN documents Portal/private DB/migration runner/OIDC/env/costs/rollback.
- [x] Local lint/typecheck/build, 118 frontend and 219 auth tests, packaging regression
  and artifact inspection pass. Existing isolated DB reused; no DB creation/migration.
- [ ] Execute Linux CI after separately approved push; validate relocated artifact startup.
- [ ] Provision approved staging topology and validate Azure runtime/private TLS/ingress,
  delivery and live auth/shopping acceptance. No resources/emails/deploys this mission.

## Auth Mission 3 - Secure Password Recovery

Status: IN PROGRESS - implementation, isolated validation and Phase 3.4 development
migration passed. Mission 3.5 live/browser acceptance is prepared, awaiting approval.

Environment reconfirmation completed in 3.4.1: .env drift was trailing-newline formatting
only, .env.local unchanged; read-only target/schema/data validation passed. Auth 3.5
subsequently started but remains blocked on an unused dedicated address and browser
control; supplied address already belongs to a pre-existing account. No sends or account/
session changes. See HANDOFF; deployment preparation does not complete live acceptance.

- [x] Inspect User, Session, verification tokens, Azure helper, validation, rate limits,
  Origin protection, migration workflow and login/session call sites.
- [x] Propose dedicated PasswordResetToken table and API/security/frontend contracts;
  identify reset/login concurrency requirement. See SYSTEM_DESIGN for approval scope.
- [x] Obtain approval for additive reset-token schema, implementation and concurrency fix.
- [x] Generate/review additive migration 20261208T0214_add_password_reset from current
  merged head. Contract, snapshot and graph checks pass; separately approved applications
  to isolated and active development DBs complete. No shared/production migration.
- [x] Implement generic request, secure issuance/replacement, atomic reset/session
  revocation and shared-lock session creation with stale-password protection.
- [x] Preserve email verification and passwordless legacy policy; reuse existing Azure,
  Argon2id, rate-limit/Origin protections and secure token fragment handling.
- [x] Implement forgot/inbox/reset/success/recovery pages and login link using auth styles.
- [x] Obtain explicit approval to apply new migration to existing isolated
  grocery_auth_m211_20261206; mock Azure and use disposable test account/session fixtures.
- [x] Mocked/non-DB tests: token/SQL conditions, safe delivery/retry, enumeration, Origin,
  throttling, stale-login rejection, frontend states/guards and auth/guest regressions.
- [x] Lint, generated-route typecheck, migration checks and production build.
- [x] All 41 pending DB tests plus one new real-transaction rollback test pass (42 DB
  tests): concurrency, recovery, session isolation and old/new password authentication.
- [ ] Interactive desktop/mobile/keyboard acceptance after approval.
- [x] Phase 3.4 approved active development migration: validated OID 16740, sole pending
  path, additive operations, all 18 table counts/row fingerprints and token constraints.
- [x] 22 safe HTTP smoke checks pass; server remains healthy without restart. No live
  account creation/email/session revocation. No full suite rerun for doc/preparation work.
- [x] Prepare dedicated-account Mission 3.5 acceptance sequence and production assessment
  in SYSTEM_DESIGN. Document raw health-error logging and unverified infrastructure gates.
- [ ] Explicit approval for dedicated account/address, bounded real email sends and ONLY
  that account's test-session revocation. Never revoke pre-existing real sessions.

Phase 3.3 actual results: 117 frontend + 219 Vitest tests pass (336 total), including
all 42 DB tests; no failures/skips/exclusions. Lint, typecheck, migration checks, build
(24 pages/routes) and diff checks pass. Migration applied only to grocery_auth_m211_20261206;
no pending migrations there. All pre-existing non-rate-limit row fingerprints preserved;
seven isolated rate-limit test rows added. See HANDOFF for baseline/final counts.
Phase 3.4 development migration now applied: no pending migrations, reset table empty,
two accounts/one existing session, 16 products/20 profiles/285 offers and all other rows
unchanged. HTTP page/API/header/origin smoke passes (22). No shared/production migration,
real email, actual user-session revocation, new dependency or commit/push/merge in this phase.
Mission 3 implementation/isolated validation committed separately as ce54bfb.

## Auth Mission 2.2 - Complete Email Verification Workflow

Status: IN PROGRESS - approved development migration and Phase 3 implementation complete;
live end-to-end and desktop/mobile browser acceptance await approval.

- [x] Phase 1: inspect architecture and obtain schema/existing-account policy approval.
- [x] Add nullable User.emailVerifiedAt and one-current-hash-per-user token model.
- [x] Emit contract/snapshot and generate additive migration from existing merged head;
  migration graph/artifact checks pass; applied to the approved isolated and development DBs.
  No historical migration files changed.
- [x] Signup stores an unverified account and hashed 30-minute token atomically, then
  schedules existing Azure delivery. Duplicates keep generic responses/passwords.
- [x] Verification/resend POST endpoints; shared User-first locking, conditional expiry
  consumption, rollback, single use, replacement invalidation and safe resend recovery.
- [x] POST-only consumption and fragment URLs protect against simple link-scanner GETs;
  frontend confirmation/fragment stripping implemented in Phase 3.
- [x] Gate correct-password login, direct session creation and authenticated cookie use
  on verified email. No automatic login or data/session deletion.
- [x] Keep Origin/Argon2id/session protections; add HMAC-backed resend/cooldown/verify
  counters and non-enumerating responses. Production identity uses a secure restrictive
  shared fallback or explicitly trusted-ingress x-real-ip, never arbitrary chains.
- [x] Offline/mocked tests plus updated verified auth fixtures; lint/typecheck/build pass.
- [x] Approved isolated test DB: apply existing/new migrations and verify real transactions,
  concurrent consumption/resend, expiry, duplicates, delivery recovery and auth regressions.
- [x] Separately approved active development migration: verify target/sole pending migration,
  preserve all existing counts/row fingerprints, confirm two existing users remain NULL.
- [ ] Separately approved production rollout and account-session revocation; preserve
  anonymous sessions, existing accounts/passwords and all grocery data.
- [x] Phase 3 UI: check-inbox/resend/cooldown, explicit confirmation, success/expired views,
  EMAIL_UNVERIFIED login recovery, accessible loading/errors and existing responsive layout.
- [ ] Phase 3 desktop/tablet/mobile and keyboard browser acceptance; live end-to-end testing
  only after approval. Chrome automation was not approved; no browser result claimed.
- [ ] Real email verification only after explicit approval; user reports Azure link fixed.

Phase 2.1: 84 frontend + 169 Vitest passed, including all 25 formerly blocked tests
and seven additional DB-backed checks (32 DB tests total). Account/grocery/session
preservation fixtures survived the additive migration and complete test suite unchanged.
Lint, typecheck and production build passed (18 pages). New migration:
20261207T0359_add_email_verification. Test DB: grocery_auth_m211_20261206, retained.
Exact execution/limitations are in HANDOFF; current architecture is in SYSTEM_DESIGN.
Phase 3: 101 frontend + 169 Vitest tests pass (270 total, including 32 isolated DB tests).
Lint, typecheck and production build pass. New frontend coverage includes signup/login
navigation, generic resend/cooldown, explicit consumption, token URL cleanup, invalid/used
links, retry/loading states and duplicate guards. Existing Azure failure/resend recovery
and auth/guest regressions pass with mocked Azure. No dependencies or new migrations added.
The approved development migration is applied; no pending migrations and all data preserved.
No shared/production migration, existing-session revocation or real send. No commit/push/merge.

## Auth Mission 2.1 — Azure Email Service Integration

Status: IN PROGRESS — implementation/offline verification complete; approved real delivery and full database-suite verification pending.

- Server-only Azure SDK email helper with recipient, subject, text and HTML.
- Runtime validation, missing-configuration errors, sanitized provider failures,
  bounded operation and explicit successful-status handling.
- Development CLI loads `.env.local`, requires explicit recipient and interactive
  approval; no public endpoint. Azure is mocked in automated service tests.
- Both Azure environment variables are present locally; values were not printed.
  `.env.local` is ignored/untracked; example placeholders remain empty.
- No signup/login changes, tokens, schema changes, migrations or grocery changes.
  Implementation committed as 38a3966; user has authorized Phase 1 of Mission 2.2 only.
- Verification and exact next steps: see `HANDOFF.md`.
- Local checks: lint (one existing warning), typecheck and build passed; 84 frontend
  tests and 74 Vitest tests passed. Twenty existing database tests failed against
  a deliberately blocked test URL; no migration or application database use.
  The final targeted Azure suite passed all 27 tests. One explicitly approved diagnostic
  CLI attempt failed with HTTP 404 DomainNotLinked. User-reported Azure-side delivery
  succeeded separately; successful CLI delivery remains unverified.

## Mission 0 — Codebase Audit

Status: COMPLETED

Verified: 2026-11-29 against working tree at `f31fdc0`, including pre-existing uncommitted application changes. Mission 0 changed documentation only. Findings and evidence are in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md#mission-0-verified-architecture-2026-11-29).

### Objective

Understand the existing application before making changes.

### Tasks

- [x] Review repository structure and technology stack.
- [x] Inspect existing routes and components.
- [x] Inspect state management and browser persistence.
- [x] Review `compareOffers` and existing calculation logic.
- [x] Review Prisma schema and API endpoints.
- [x] Identify mock data providers.
- [x] Identify completed, missing, and partially implemented features.
- [x] Review existing testing infrastructure.
- [x] Update system design documentation with verified architecture.

### Acceptance Criteria

- [x] Existing functionality is documented in the system-design feature inventory.
- [x] Reusable components and utilities are identified in the state and calculation sections.
- [x] Implementation dependencies are documented, including fixture-only geography and disconnected database/auth scaffolding.
- [x] Subsequent missions distinguish baseline capabilities from remaining tasks below.

### Verification and follow-up boundary

- Tests: 23 passed; 2 files fail to load because `distanceMeters` and `/api/location` no longer exist. Expiration tests in the former file therefore do not execute.
- Lint: 12 errors and 42 warnings in generated Prisma declarations/snapshots.
- TypeScript: passed (`npx.cmd tsc --noEmit --incremental false`).
- Browser, database, production build, and external provider checks were not performed.
- Recommended separately authorized maintenance: reconcile stale location tests while retaining active offer/expiration coverage, establish generated-file lint scope, and add a repeatable test command. Do not restore removed geography just to satisfy stale tests.
- Existing failures are recorded, not fixed here. No application edits, dependency changes, schema changes, or Mission 1 work are part of this audit.

### Mission baseline summary

Later mission statuses remain NOT STARTED because no mission execution or full acceptance verification has occurred. Existing implementation is credited below; unchecked tasks are remaining changes or explicit verification, not instructions to rebuild working behavior.

| Mission | Existing baseline | Remaining scope |
| --- | --- | --- |
| 1 | List editor, product matching, ZIP input, desktop sidebar, localStorage, comparison navigation | Brand/price presentation, mobile drawer, persisted preferences, location context and browser checks |
| 2 | Individual price table, quantity differences, coupon notes, Edit List link | Expandable product cards, brand/expiry presentation, keyboard/mobile verification |
| 3 | Default One Store, complete basket ranking, split offers/totals/savings | Incomplete coverage, tie policy, stop counts, review/confirmation and persisted assignments |
| 4 | Reusable list state/editor only | Entire shopping-trip route and checklist lifecycle |
| 5 | Static GET API and shared comparison engine | Validated server comparison endpoint and frontend integration |
| 6 | Fixture coordinates and date-filtering utility | Real providers, geographic filtering, metadata and refresh guarantees |
| 7 | Node tests and TypeScript configuration | Repair/extend checks, browser acceptance, release validation |

### Out of Scope

Application feature changes and architectural refactoring.

---
## Mission 0.1 — Development Baseline Maintenance

Status: COMPLETED

Dependency: Mission 0

### Objective

Establish a reliable development and testing baseline before implementing new application features.

Execution scope: preserve the existing Mission 0.1 section; restore active offer tests, replace obsolete geocoding tests with exact-ZIP API tests, and exclude only generated Prisma contract declarations from ESLint. No location functionality will be restored or changed.

### Initial Issues (resolved except browser verification)

- 23 tests pass, but two test files fail to load because they reference removed location code.
- ESLint reports 12 errors and 42 warnings in generated Prisma declarations.
- TypeScript checks pass.
- Production build has not been verified.
- Browser behavior has not been verified.

### Tasks

- [x] Investigate the two failing test files.
- [x] Determine whether the removed location functionality has been replaced or deprecated.
- [x] Update obsolete tests to reflect the current architecture while preserving relevant test coverage.
- [x] Review ESLint configuration.
- [x] Exclude generated Prisma files from linting where appropriate.
- [x] Do not modify generated Prisma declarations manually.
- [x] Run the complete test suite.
- [x] Run ESLint.
- [x] Run TypeScript checks.
- [x] Run the production build.
- [x] Document unresolved issues and baseline verification results.

### Acceptance Criteria

- [x] All relevant test files load successfully.
- [x] Existing valid tests pass.
- [x] Generated Prisma files do not produce irrelevant lint failures.
- [x] TypeScript checks pass.
- [x] Production build succeeds, or external blockers are explicitly documented.
- [x] Existing application functionality remains unchanged: no runtime code edits; pre-existing changed files match initial hashes.
- [x] Existing meaningful coverage is preserved; obsolete geography contracts are replaced with current API tests, as mapped below.

### Investigation and coverage mapping

The active route is `/api/demo/stores`, which uses exact-ZIP filtering; `/api/location` and `distanceMeters` are absent. The repository's earlier frontend plan explicitly removed maps/geocoding. Restoring either implementation would change location behavior and exceed this mission.

- `tests/demo-pricing.test.mjs`: removed the stale distance import while preserving all four existing offer/search tests. Replaced the obsolete radius test with exact start/expiry boundary checks for both prices and coupons. The previously unloadable expiration, latest-observation, store-scoping, money, and search tests now execute.
- Replaced `tests/location-route.test.mjs` with `tests/demo-stores-route.test.mjs`: tests exact ZIP matches, adjacent/distant/leading-zero ZIPs with no listings, malformed ZIPs, search-length boundaries, query and ZIP combinations, response headers/order, catalog completeness, and absence of external fetches.
- Google response shape, API-key handling, provider quota/auth failures, and distance assertions belonged to removed integrations. They are not silently skipped or treated as verified; equivalent provider-specific coverage must be added when Mission 6 selects a real integration.
- `eslint.config.mjs`: excludes only `src/prisma/contract.d.ts` and `migrations/snapshots/**/contract.d.ts`. Runtime Prisma code, application code, and migration implementations remain linted. No generated files or rule severities were edited.

### Verified results — 2026-11-29

Commands run from `my-app` with Node v26.4.0:

| Check | Result |
| --- | --- |
| `node --experimental-strip-types --test tests/*.test.mjs` | PASS: 32 tests, zero failures, skipped tests, or TODOs |
| `npm.cmd run lint` | PASS: zero errors or warnings |
| `npx.cmd tsc --noEmit --incremental false` | PASS |
| `npm.cmd run build` | PASS on network-enabled retry; compiled, type-checked, and generated all 10 static pages |
| ESLint API scope probe | PASS: generated declarations ignored; application/runtime/migration paths included; a deliberate in-memory `any` violation still reports its application rule |
| `git diff --check` | PASS |
| SHA256 preservation check | PASS: all 8 pre-existing changed instruction/application/test files, including the untracked item comparison component, match their initial hashes |

The initial sandbox build failed downloading Geist/Geist Mono from Google Fonts; the network-enabled retry succeeded without source changes. A warning remains about an unrelated parent-directory lockfile being ignored. No baseline blocker remains. Browser interaction, live database, deployment, and external grocery provider behavior were not checked.

Modified files: `eslint.config.mjs`, `tests/demo-pricing.test.mjs`, replacement `tests/demo-stores-route.test.mjs` (old `tests/location-route.test.mjs` removed), `docs/IMPLEMENTATION_PLAN.md`, and `docs/SYSTEM_DESIGN.md`. No dependency, runtime, generated contract, or schema edits.

### Out of Scope

- Homepage redesign.
- Location behavior changes.
- New API endpoints.
- Database schema changes.
- Real grocery data integration.
- Unrelated application refactoring.

### Completion Requirements

Update the implementation plan with verified results and stop before Mission 1.
## Mission 0.2 — Continuous Integration

Status: COMPLETED

Finalized 2026-11-30 UTC: hosted push [run 46291444962](https://github.com/sab-chen2/grocery-deal-hunter/actions/runs/46291444962) and PR [run 46330587227](https://github.com/sab-chen2/grocery-deal-hunter/actions/runs/46330587227) both passed dependency installation, lint, TypeScript, automated tests, and production build. Both checks are visible on [PR #12](https://github.com/sab-chen2/grocery-deal-hunter/pull/12), targeting develop. Local checks were reused without repetition. Mission 1 remains NOT STARTED. The earlier review below is historical and superseded by these hosted results.

Finalization review (2026-11-29): read-only GitHub CLI queries succeeded for `sab-chen2/grocery-deal-hunter`. No Actions runs were returned for branch `frontend`, and no open or closed pull requests were returned for that head branch. The local workflow is still untracked. Hosted execution and visible PR results therefore remain unverified; status stays IN PROGRESS under AGENTS.md. Reused the successful local verification above without rerunning it. No commit, push, application change, or Mission 1 work was performed. Next step: commit/push the CI changes and open a pull request, then review its hosted results before marking this mission COMPLETED.

Dependency: Mission 0.1

### Objective

Establish an automated code-quality verification pipeline using GitHub Actions before implementing additional application features.

### Tasks

- [x] Review existing package.json scripts and testing configuration.
- [x] Create `.github/workflows/ci.yml`.
- [x] Configure workflow triggers for pushes and pull requests.
- [x] Configure the appropriate Node.js version.
- [x] Install dependencies using the existing package manager and lockfile.
- [x] Configure dependency caching.
- [x] Review Prisma generation requirements: committed contracts suffice; no generation needed.
- [x] Run ESLint.
- [x] Run TypeScript checks.
- [x] Run the complete automated test suite.
- [x] Verify the production build.
- [x] Ensure secrets and environment variables are handled securely.
- [x] Document CI configuration and usage.

### Acceptance Criteria

- [x] Observed successful automatic push and PR execution, linked above.
- [x] Failed tests, lint checks, type checks, or builds fail the job by normal step exit handling; no failure suppression is configured.
- [x] CI does not require production databases or external grocery APIs; checks pass locally without `.env` or `DATABASE_URL`.
- [x] Existing application functionality remains unchanged; source preservation verified.
- [x] No credentials were added to the repository.
- [x] Observed successful CI results on PR #12.

### Out of Scope

- Production deployment.
- Staging deployment.
- Kubernetes.
- Infrastructure provisioning.
- Production database migrations.
- External location API integration.

### Future Improvements

- PostgreSQL integration testing.
- End-to-end browser testing.
- Automated staging deployment.
- Production deployment with approval.
- Deployment rollback strategy.

### Inspection and decisions

- npm and `my-app/package-lock.json` are the existing package manager and lockfile. No prior CI or Node version file exists.
- Local verified runtime is Node 26.4.0; pin it in `.node-version` for CI parity. Locked Prisma CLI requires Node >=22.18.0; the older README's Next.js minimum alone is insufficient.
- Existing scripts cover lint/build; add test and typecheck commands. Typecheck must generate Next.js route types first because a clean checkout lacks `PageProps`/`LayoutProps` declarations.
- PostgreSQL contracts are committed; current fixture API/tests/build do not invoke Prisma, migrations, or database access. No database service, dummy credentials, generated-contract changes, or API keys are needed.
- Use one read-only GitHub-hosted Linux job, npm download caching, a time limit, and cancellation of superseded runs. No deployment or artifact publishing.

### Tasks and acceptance criteria

- [x] Verify Mission 0.1 completion and inspect runtime, scripts, lockfile, Prisma, and environment requirements.
- [x] Add workflow immediately following baseline maintenance in the mission sequence.
- [x] Configure push/PR triggers and lint, types, tests, build steps.
- [x] Validate workflow structure and npm scripts.
- [x] Verify installation and checks in a clean copy without local `.env` or `.next`.
- [x] Update system design and agent verification requirements with observed results and limitations.

### Verification — 2026-11-29

Used an isolated temporary source copy with no `.env`, pre-existing `node_modules`, or `.next`; Node 26.4.0 and npm 11.2.0 on Windows. Cleared `DATABASE_URL` for runtime checks. Did not seed, migrate, regenerate Prisma contracts, or call real grocery/location services.

| Check | Verified result |
| --- | --- |
| Workflow YAML parse and assertions | PASS: push/PR triggers, read-only permissions, working directory, five shell commands, lockfile cache path, and Node version pin |
| `npm.cmd ci` | PASS: 743 packages installed after network permission retry; committed lockfile unchanged |
| `npm.cmd run lint` | PASS: no warnings/errors |
| `npm.cmd run typecheck` | PASS: generated route types from scratch, then TypeScript passed |
| `npm.cmd test` | PASS: 32 tests, zero failures/skips/TODOs |
| `npm.cmd run build` | PASS: compiled, type-checked, generated all 10 static pages after Google Fonts network retry |
| Source preservation | Application, tests, migrations, and assets match the initial clean-copy hashes |
| GitHub-hosted execution | PASS: push run 46291444962 and PR run 46330587227, all steps successful on Ubuntu |

Modified files: repository-root `.github/workflows/ci.yml`, `my-app/.node-version`, `my-app/package.json`, `my-app/AGENTS.md`, `my-app/docs/SYSTEM_DESIGN.md`, and this implementation plan. No dependency versions, lockfile, runtime, schema, or generated Prisma files changed.

Limitations: installation/build require network access for packages and existing fonts. npm reported existing Prisma transitive peer warnings, an ESLint version deprecation, and 30 audit findings (1 low, 12 moderate, 16 high, 1 critical). These were not assessed for runtime reachability or fixed by upgrading dependencies; dependency remediation needs separate scoped work. CI does not add an audit gate. Browser checks, hosted run validation, and branch-protection settings remain separate work. No production deployment is configured.

Suggested commit: `ci: add automated development baseline checks`

### Out of scope

Deployment, real APIs, databases/migrations, application features, and Mission 1. A hosted run requires committing/pushing the workflow; local verification must not be reported as a GitHub run.

## Mission 1 — Grocery List Builder

Status: IN PROGRESS

Implementation update: reused the shared grocery editor, duplicate merging, quantity controls, custom matching, browser list storage, mobile drawer, and comparison calculations. Added 1/5/10-mile radius preference (default 5), separate draft ZIP/radius state with Apply location and Cancel changes, accessible validation errors, confirmed-location summary, comparison guard for unapplied edits, and wrapping location form controls. Radius is preference-only; mock results still use exact ZIP. A valid explicit URL ZIP overrides the saved ZIP; otherwise use saved ZIP or 11201. Confirmed radius/ZIP/coupons persist; legacy ZIP/coupon records retain their values. Saved-list recovery now normalizes item identities and filters duplicate aliases.

Verification for this execution: 13 targeted list/preference tests pass; full suite 37 tests passes with zero failures/skips/TODOs, lint passes, typecheck passes, production build passes, and diff checks pass. Added radius acceptance/rejection, leading-zero ZIP validation, legacy preference migration/round-trip, and restored duplicate-identity tests. Existing comparison tests remain passing. Browser inventory reports the access host unavailable; desktop/mobile drawer, keyboard focus, refresh persistence, and navigation still need interactive acceptance checks. Mission stays IN PROGRESS until those checks are verified. Mission 0.2 was confirmed COMPLETED before proceeding. No commit, push, merge, or later mission was performed.

Files modified in this execution: `app/components/store-explorer.tsx`, `app/components/use-shopping-preferences.ts`, `app/globals.css`, `src/shopping-list.ts`, `src/shopping-preferences.ts`, `tests/shopping-list.test.mjs`, `tests/shopping-preferences.test.mjs`, and the Mission 1 sections of IMPLEMENTATION_PLAN, SYSTEM_DESIGN, and USER_WORKFLOW. No schema, endpoint, dependency, or price-engine changes. Suggested commit: `feat: confirm and persist grocery shopping location preferences`.

Dependency: Mission 0.2

### Objective

Complete the homepage grocery-list experience.

### Existing baseline and boundaries

Reuse `StoreExplorer`, `ShoppingListPanel`, `useShoppingList`, and `shopping-list.ts`. Adding/removing items, quantity limits, custom matching, browser list persistence, and the desktop sidebar already exist. Source and unit tests verify core list behavior; mobile/navigation acceptance still needs browser checks.

The API filters exact ZIP only. Radius is now captured and saved as an explicitly inactive filtering preference until Mission 6. URL ZIP takes precedence over a saved default, confirmed radius is saved in browser storage, and existing location-aware list/home links are retained. Coupon choice is already persisted and shared by home and comparison pages.
; browser interaction pending.
### Tasks

- [x] Improve ZIP code input with applied location and pending-change feedback.
- [x] Add 1, 5, and 10-mile radius selection; save only confirmed drafts, and label geographic filtering as unimplemented.
- [x] Improve product search results with brand matching.
- [x] Add brand, package size and starting demo prices, labeling coupon-required offers.
- [x] Preserve existing add/remove/quantity controls and verify list operations, duplicate handling, invalid quantities and storage round-trip with tests
- [ ] Verify and improve the existing desktop shopping-list sidebar only where needed.
- [x] Implement mobile shopping-list drawer; interactive acceptance pending.
- [x] Preserve existing item storage; add validated ZIP/coupon preferences and location links; interactive persistence checks pending.
- [ ] Validate comparison prerequisites.
- [ ] Verify navigation to `/compare`.

### Acceptance Criteria

- Users can build and modify a grocery list.
- Selected products survive refreshes.
- Invalid or empty lists cannot be submitted.
- Desktop and mobile layouts work correctly.
- Comparison uses the clearly indicated applied ZIP; saved/default ZIP and URL precedence are deterministic.
- Radius controls, if present, do not imply filtering that the API cannot perform.

### Out of Scope

New backend endpoints, real grocery APIs, and shopping checklist.

---

## Mission 2 — Individual Price Comparison

Status: NOT STARTED

Dependency: Mission 1

### Objective

Improve the presentation of existing comparison results.

### Existing baseline

`ItemPriceComparison` already displays store addresses, exact-package prices, quantity totals/differences, missing offers, and applied coupon notes on `/compare`. `StoreExplorer` already has an Edit List link preserving the ZIP. Keep `compareOffers` and these behaviors; replace only the table presentation. Brand is in offers but absent from stored list items. Coupon expiry is not provided separately, and fixture expiry values are null: show only known metadata, never invent dates.

### Tasks

- [ ] Replace wide comparison table with expandable cards.
- [ ] Display product details and quantities.
- [ ] Display eligible store offers.
- [ ] Display lowest package price.
- [ ] Display price differences for requested quantities.
- [ ] Display missing prices and coupon requirements.
- [ ] Expand the first product card by default.
- [ ] Preserve and verify existing Edit List navigation.
- [ ] Place strategy summaries above individual cards as required by USER_WORKFLOW; verify keyboard controls and mobile layout.
- [ ] Display brand and known expiration information; use clear no-price wording for missing listings.
- [ ] Reuse existing comparison calculations.

### Acceptance Criteria

- Individual offers are displayed accurately.
- Quantity-based differences are correct.
- Missing prices are clearly identified.
- Navigation preserves grocery list state.
- Comparison cards are responsive.

### Out of Scope

New backend endpoints and advanced optimization.

---

## Mission 3 — Shopping Plan Selection

Status: NOT STARTED

Dependency: Mission 2

### Objective

Allow users to choose and confirm a shopping strategy.

### Existing baseline

One Store is already the default, ranked complete baskets and split assignments are calculated, and totals/savings are displayed. `listings` retains partial lines, but there is no explicit incomplete-store coverage UI. Ties currently sort alphabetically by store name. There is no confirmed plan, stop count, or Use This Plan action. Extend these results; do not create a second price engine.

Confirmed assignments must identify physical store locations. Define how edits to items, ZIP, quantities, or coupon preference invalidate/reconfirm the plan before Mission 4 consumes it. Prefer already-used stores for equal prices without claiming globally optimal routing or minimum stops.

### Tasks

- [ ] Preserve existing One Store and Split & Save summaries while adding plan confirmation.
- [ ] Verify the existing One Store default.
- [ ] Preserve and regression-test existing complete-basket ranking.
- [ ] Display incomplete basket coverage separately.
- [ ] Convert existing cheapest per-item offers into confirmable location assignments.
- [ ] Handle equal-price offers.
- [ ] Preserve estimated totals and valid-baseline savings; label unavailable savings explicitly.
- [ ] Display number of store stops.
- [ ] Implement shopping plan review.
- [ ] Persist the confirmed shopping plan.
- [ ] Implement Use This Plan action.

### Acceptance Criteria

- Both shopping strategies are selectable.
- Basket totals are accurate.
- Incomplete baskets are not presented as complete.
- Savings use a valid comparison baseline.
- Confirmed plans contain product-to-store assignments.

### Out of Scope

Travel-aware optimization, manual reassignment, and external APIs.

---

## Mission 4 — Shopping Checklist

Status: NOT STARTED

Dependency: Mission 3

### Objective

Complete the end-to-end frontend user journey.

### Existing baseline and dependency

`/shopping-trip` and checklist state do not exist. `/shoppinglist` is a grocery editor, not a shopping trip. Consume the confirmed assignments from Mission 3 and preserve existing list storage. Define a separate versioned trip payload with validation, checked-state persistence, and invalidation rules; do not treat cached estimated prices as authoritative. No database migration or authentication is required for this guest flow. Fixture addresses are fictional and must not be presented as real shopping destinations.

### Tasks

- [ ] Create `/shopping-trip`.
- [ ] Group products by assigned store location.
- [ ] Display store addresses when available.
- [ ] Add directions links for valid locations.
- [ ] Display product quantities and estimated subtotals.
- [ ] Implement item checkboxes.
- [ ] Display overall shopping progress.
- [ ] Persist checked states.
- [ ] Support returning to the comparison page.
- [ ] Handle missing or invalid shopping plans.
- [ ] Verify the complete three-step navigation flow.

### Acceptance Criteria

- Confirmed plans generate valid shopping checklists.
- Checked items survive refreshes.
- Users can navigate backward without losing progress.
- The checklist is usable on mobile devices.

### Out of Scope

Accounts, shopping history, and real-time price updates.

---

## Mission 5 — Backend Comparison API

Status: NOT STARTED

Dependency: Mission 4

### Objective

Move authoritative comparison calculations to the server.

### Existing baseline and dependency

Only `GET /api/demo/stores` exists. Reuse `compareOffers` and the server-owned fixture adapter first; PostgreSQL or external provider access is not a prerequisite for this endpoint. `src/prisma/db.ts` is disconnected scaffolding and uses contract-based PostgreSQL packages. Any database adapter should follow that existing setup rather than assume conventional Prisma Client APIs.

Validate bounded nonempty lists, quantities, duplicate product identities, known IDs (including negative fixture IDs), and preferences. Resolve display names/sizes from trusted products, not submitted list text. Return cents and explicit partial coverage; preserve the existing response semantics in shared calculations. Radius must be rejected or explicitly unsupported until Mission 6, not silently ignored.

### Tasks

- [ ] Review existing API and Prisma architecture.
- [ ] Define comparison request and response types.
- [ ] Implement `POST /api/compare`.
- [ ] Validate request inputs.
- [ ] Retrieve trusted offers.
- [ ] Reuse shared comparison logic.
- [ ] Calculate prices using integer cents.
- [ ] Return complete and incomplete baskets.
- [ ] Return split-store assignments.
- [ ] Connect frontend comparison components to the endpoint.
- [ ] Implement loading and error handling.
- [ ] Add relevant unit and integration tests.

### Acceptance Criteria

- Server independently calculates all totals.
- Client-supplied prices cannot manipulate results.
- Invalid requests are rejected.
- Frontend and backend comparison results are consistent.
- Existing user workflow remains functional.

### Out of Scope

External grocery API integration and advanced optimization.

---

## Mission 6 — Real Data Integration

Status: NOT STARTED

Dependency: Mission 5

### Objective

Replace mock offers with reliable grocery and location data.

### Existing baseline and dependency

Fixture stores include coordinates, but there is no `/api/location`, distance utility, or radius filter. `currentOffers` already selects active/latest prices and conditional coupons; it is currently fed nonexpiring fixtures at module load. Use request-time validity and freshness handling for live data, and validate external price/discount ranges and package identity. Existing offers do not expose independent coupon expiry or retailer eligibility. Installed Maps packages alone do not provide price data.

Repository-root `frontend.md` describes an older exact-ZIP/map-removal plan. Resolve the location provider and geographic behavior explicitly in this mission; do not restore old endpoints or switch database engines based on legacy documents. Read provider terms/access requirements when this mission is assigned.

### Tasks

- [ ] Research available grocery data providers.
- [ ] Verify provider access, terms, and limitations.
- [ ] Define product and offer normalization requirements.
- [ ] Implement a real data provider.
- [ ] Integrate store-location lookup.
- [ ] Implement geographic radius filtering.
- [ ] Handle offer expiration and data freshness.
- [ ] Support price-change detection for saved trips.
- [ ] Handle provider failures and missing data.
- [ ] Verify real-data comparison accuracy.

### Acceptance Criteria

- Comparisons use verified provider data.
- Store filtering respects geographic constraints.
- Data freshness and limitations are visible.
- Provider failures are handled gracefully.

### Blockers

Requires reliable access to grocery prices and store-location data.

---

## Mission 7 — MVP Testing and Release

Status: NOT STARTED

Dependency: Mission 6

### Objective

Validate and stabilize the complete MVP.

### Existing baseline and release dependencies

Mission 0.1 established a passing 32-test, lint, TypeScript, and production-build baseline, including executable expiration tests. Mission 0.2 adds GitHub Actions CI for those checks; its first hosted run still needs confirmation after push. No automated browser harness exists. Re-run release checks against the final implementation and add browser acceptance coverage. A clearly labeled demo milestone after Mission 4 is distinct from the real-data release gated by Mission 6.

### Tasks

- [ ] Test the full user journey.
- [ ] Verify price calculation edge cases.
- [ ] Verify browser persistence.
- [ ] Test desktop and mobile layouts.
- [ ] Test accessibility and keyboard navigation.
- [ ] Resolve critical bugs.
- [ ] Review performance.
- [ ] Update README and technical documentation.
- [ ] Verify production build.
- [ ] Prepare deployment.

### Acceptance Criteria

- Core user workflow works end to end.
- Critical tests pass.
- No known critical bugs remain.
- Documentation reflects actual implementation.

## Mission Completion Log

### 2026-11-30 UTC — Mission 0.2 completed

- Hosted acceptance: push run 46291444962 and PR run 46330587227 passed; results visible on PR #12. CI implementation commit: d5fd592. No local verification repeated. The initial limitations below remain historical except that hosted execution is now verified. No merge, deployment, or Mission 1 work performed.

- Prerequisite: Mission 0.1 was COMPLETED before work began.
- Modified: `.github/workflows/ci.yml`, `my-app/.node-version`, `my-app/package.json`, `my-app/AGENTS.md`, `my-app/docs/SYSTEM_DESIGN.md`, `my-app/docs/IMPLEMENTATION_PLAN.md` (paths here relative to repository root).
- Architecture: one read-only Linux verification job on pushes/PRs; pinned Node, npm lockfile caching, clean install, lint, generated route types plus TypeScript, tests, build. No deployment/services/secrets.
- Verified locally in a clean Windows copy: install, lint, types, all 32 tests, production build, YAML structure, and unrelated source preservation. Network retries were required for npm and existing Google Fonts.
- Remaining: first hosted Linux run after push, existing npm audit/peer findings, and browser coverage. No dependencies upgraded, branch protection changed, or commit/push performed.
- Suggested commit: `ci: add automated development baseline checks`
- Mission 1 remains NOT STARTED.

### 2026-11-29 — Mission 0.1 completed

- Modified files: `eslint.config.mjs`, `tests/demo-pricing.test.mjs`, `tests/demo-stores-route.test.mjs` replacing `tests/location-route.test.mjs`, `docs/IMPLEMENTATION_PLAN.md`, `docs/SYSTEM_DESIGN.md`.
- Acceptance verified: all active tests execute, existing offer/search coverage preserved, current exact-ZIP API covered, narrow generated-file lint exclusions verified, TypeScript and production build pass, unrelated changed files preserved by hash comparison.
- Checks: 32 tests pass; lint clean; TypeScript passes; build passes after Google Fonts network retry. No skipped tests or TODOs.
- Remaining limits: fonts require network access for a fresh build; parent lockfile warning remains; browser/live database/provider/deployment behavior unverified.
- No application behavior, schema, generated files, or dependencies changed. Mission 1 remains NOT STARTED.
- Suggested commit: `chore: restore test and lint baseline for mission 0.1`
- No commit created.

### 2026-11-29 — Mission 0 completed

- Modified files: `docs/SYSTEM_DESIGN.md`, `docs/IMPLEMENTATION_PLAN.md` only.
- Verified acceptance: route/state/API/schema/mock-data inventory recorded; reusable components identified; missing features and dependencies mapped; later missions adjusted to preserve existing implementation.
- Checks: 23 passing tests and 2 test-file load failures; lint failed with 12 errors/42 warnings in generated declarations; TypeScript passed.
- Remaining limits: no browser, production build, live database, external provider, or deployment verification. Existing application changes and failing tests were left untouched.
- Architectural decision: preserve the current guest/mock flow and shared calculations; distinguish PostgreSQL scaffolding from live integration; defer real radius support to Mission 6.
- Mission 1 was not started. No commit created; audited base `f31fdc0` with working-tree changes.
- Suggested commit message: `docs: complete mission 0 codebase audit and align implementation plan`

Record completed missions with:

- Completion date.
- Modified files.
- Verified acceptance criteria.
- Test results.
- Remaining limitations.
- Commit reference.
