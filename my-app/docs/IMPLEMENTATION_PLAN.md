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

## Branch integration checkpoint - 2026-12-05

Local frontend/develop conflict resolution combines origin/develop 1ceb129 with frontend 412911a. Stores API preserves parameterless database catalog and ZIP/radius Geoapify contracts; header combines applied-location links and auth navigation. Lazy db.orm compatibility and regenerated combined auth/pricing contract plus two additive bridge migrations preserve both branches. Historical migrations unchanged; no existing app database/environment migrated or modified.

Verification: npm ci, typecheck and production build pass (fonts required network retry); lint has no errors and one inherited warning. Full npm test passed in a fresh disposable database: 78 frontend tests plus 77 auth/API tests. Both schema-head upgrade paths preserved sentinel data in new disposable databases, then cleanup removed them. Migration artifact/graph check passed. Browser acceptance for existing missions remains pending; no new product mission, push or PR included. See HANDOFF and README for isolated test requirements and existing database rollout boundary.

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

Verification for this execution: 17 targeted list/preference/comparison tests pass; full suite 41 tests passes with zero failures/skips/TODOs, lint passes, typecheck passes, production build passes, and diff checks pass. Added radius acceptance/rejection, leading-zero ZIP validation, legacy preference migration/round-trip, and restored duplicate-identity tests. Existing comparison tests remain passing. Browser inventory reports the access host unavailable; desktop/mobile drawer, keyboard focus, refresh persistence, and navigation still need interactive acceptance checks. Mission stays IN PROGRESS until those checks are verified. Mission 0.2 was confirmed COMPLETED before proceeding. Progress is being committed/pushed at the user?s request; no merge or later mission is included.

Files modified in this execution: `app/components/store-explorer.tsx`, `app/components/use-shopping-preferences.ts`, `app/globals.css`, `src/shopping-list.ts`, `src/shopping-preferences.ts`, `tests/shopping-list.test.mjs`, `tests/shopping-preferences.test.mjs`, and the Mission 1 sections of IMPLEMENTATION_PLAN, SYSTEM_DESIGN, and USER_WORKFLOW. No schema, endpoint, dependency, or price-engine changes. Suggested commit: `feat: confirm and persist grocery shopping location preferences`.

Dependency: Mission 0.2

### Objective

Complete the homepage grocery-list experience.

### Existing baseline and boundaries

Reuse `StoreExplorer`, `ShoppingListPanel`, `useShoppingList`, and `shopping-list.ts`. Adding/removing items, quantity limits, custom matching, browser list persistence, and the desktop sidebar already exist. Source and unit tests verify core list behavior; mobile/navigation acceptance still needs browser checks.

The API filters exact ZIP only. Radius is now captured and saved as an explicitly inactive filtering preference until Mission 6. URL ZIP takes precedence over a saved default, confirmed radius is saved in browser storage, and existing location-aware list/home links are retained. Coupon choice is already persisted and shared by home and comparison pages.

### Tasks

- [x] Improve ZIP code input with applied location and pending-change feedback.
- [x] Add 1, 5, and 10-mile radius selection; save only confirmed drafts, and label geographic filtering as unimplemented.
- [x] Improve product search results with brand matching.
- [x] Add brand, package size and starting demo prices, labeling coupon-required offers.
- [x] Preserve existing add/remove/quantity controls and verify list operations, duplicate handling, invalid quantities and storage round-trip with tests; browser interaction pending.
- [ ] Verify and improve the existing desktop shopping-list sidebar only where needed.
- [x] Implement mobile shopping-list drawer; interactive acceptance pending.
- [x] Preserve existing item storage; add validated ZIP/coupon preferences and location links; interactive persistence checks pending.
- [x] Validate comparison prerequisites with a shared guard and regression tests: nonempty matched list, valid integer quantities, valid applied ZIP, and no pending location drafts. Guard both homepage entry and direct comparison results.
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

### Remaining acceptance verification - 2026-11-30

Added explicit comparison validation and shared ZIP precedence (`URL > saved > 11201`) to the existing explorer/navigation links. Four new tests cover prerequisites, invalid quantities/ZIPs, pending location drafts, precedence, and restored-list comparison compatibility. No sidebar/drawer redesign was justified by source inspection. Full verification: 41 tests pass, lint and typecheck pass, production build passes after Google Fonts network retry; diff check passes. Prior successful checks were reused until code changed.

Interactive verification remains blocked: browser inventory reports the browser access host unavailable, and native browser access approval timed out. Do not mark the following items complete without observed or user-reported results:

- [ ] Desktop sidebar layout and add/remove/quantity interactions.
- [ ] Mobile drawer open, close, Escape/focus, add/remove/quantity interactions.
- [ ] Refresh and navigation preserve list, confirmed ZIP, radius, and coupon choice.
- [ ] Actual link navigation to `/compare` displays the selected list and confirmed preferences.
- [ ] Desktop/mobile viewport appearance and keyboard usability.

This follow-up additionally modifies `app/components/location-link.tsx`, `src/comparison-prerequisites.ts`, `src/shopping-preferences.ts`, `app/components/store-explorer.tsx`, and adds `tests/comparison-prerequisites.test.mjs`; system design updated with the validation contract. Mission 1 remains IN PROGRESS; no later mission started. User authorized committing/pushing current progress; no merge or deployment is included.

## Mission 1.1 — Real Grocery Store Discovery

Status: COMPLETED

Dependency acceptance: the user confirmed the pending Mission 1.1 interactive checks passed and explicitly approved proceeding with Mission 1.2. Live Geoapify and mocked verification were already successful; interactive acceptance is user-reported, not a new agent browser run.

UI follow-up (2026-12-04): standalone discovered-store section and scroll list removed by user request. Discovery still runs through /api/pricing with applied ZIP/radius; /api/stores, filtering and pricing assignments are intact. Relevant store details remain in strategies/cards/plan review. Existing results now carry loading/error/empty and provider-limit feedback, with attribution below them. Earlier standalone-view checklist items below record historical delivery, not the current presentation.

### Phase A — provider evaluation

- [x] Inspect current location workflow, mock provider, and Mission 1 status.
- [x] Compare Google Geocoding/Places, OSM Nominatim/Overpass, and Geoapify using official documentation (2026-11-30); see SYSTEM_DESIGN for comparison and source links.
- [x] Recommend Geoapify free plan for the initial location-only MVP, subject to provider approval and local coverage checks. This is a fit assessment, not a measured accuracy result.
- [x] User approved Geoapify and specified the server-side variable name `geoapify_api`; no paid plan or account creation authorized.
- [x] Key is now saved and usable. On 2026-11-30 approved live checks for ZIP 11201 returned 133/198/198 stores at 1/5/10 miles; all required fields and radius bounds passed. The 5/10-mile sets were capped and flagged truncated. No secrets printed.
- [x] User confirmed pending discovery interactive acceptance and approved proceeding; preceding historical UI notes are retained as history.

### Phase B — implementation after both gates

- [x] Add server-side ZIP geocoding and provider-independent discovery interface; no database/pricing changes.
- [x] Implement `GET /api/stores?zip={zip}&radius={radius}` with strict single-value ZIP/radius validation, 15-second total timeout, sanitized provider errors, and server-only credentials.
- [x] Normalize complete records; namespace/deduplicate IDs, calculate Haversine distance, filter inclusively within radius, and sort by distance/ID.
- [x] Connect confirmed location to a real-location-only section on home/compare; include loading/error/empty/retry states. Interactive acceptance passed per user report.
- [x] Display Geoapify/OSM attribution and a 200-result cap notice; describe live radius filtering separately from ZIP-only demo pricing. Do not claim live verification before the key is usable.
- [x] Keep fictional pricing separate: no demo offers are assigned to discovered real stores.
- [x] Add mocked provider/route/distance tests; no paid calls in automated tests.
- [x] Run automated verification: 46 tests, lint, typecheck, and production build pass; five discovery tests additionally pass after final provider/category refinements.
- [x] Run approved live ZIP/radius verification with the saved key (2026-11-30); interactive acceptance is now confirmed by the user.

### Acceptance criteria

- [x] Live ZIP 11201 returned actual nearby grocery locations with IDs, names, addresses, coordinates and in-radius distances. Wider coverage accuracy remains limited by provider data and result cap.
- [x] Selected radius changes eligibility where locations exist in the additional area; all returned results are within radius. Do not require every radius to produce different stores in sparse areas.
- [x] ZIP centroid and straight-line distance limitations are visible, as are provider result caps/truncation.
- [x] External errors are understandable and credentials remain server-side.
- [x] Grocery lists, confirmed preferences, and demo comparison remain intact; real stores do not acquire simulated prices.
- [x] Mocked automated verification passes; live verification passes with approved credentials.

### Verification and remaining gates

Phase A sources remain below in SYSTEM_DESIGN. Implementation uses `src/store-discovery.ts` (provider interface/Haversine/filter/sort), `src/server/geoapify.ts`, `app/api/stores/route.ts`, and `app/components/nearby-stores.tsx`; StoreExplorer and CSS connect the view. `tests/store-discovery.test.mjs` mocks all external calls. Full suite: 46 tests pass, lint/typecheck/build pass. Final category/provider refinements also pass targeted discovery tests and a fresh production build, including TypeScript; diff check passes. No credentials were printed or committed; no live requests were made because configuration was absent. Live store accuracy, radius result sets, and interactive layout are unverified. No commit/push/merge or Mission 1.2 work. Suggested commit: `feat: discover nearby grocery locations with Geoapify`.

Completion note: the user accepted interactive discovery checks before authorizing the additive pricing schema. Mission 1.1 is complete on this evidence plus prior live and automated results. Mission 1.2 below supersedes earlier restrictions on attaching simulated offers; real identities remain untouched.

## Mission 1.2 — Database-Backed Simulated Pricing

Status: COMPLETED

Dependency: Mission 1.1 accepted by the user. User approved additive schema changes, migration generation, and application only to an isolated development/test database.

### Implemented architecture

- [x] Reuse Product and preserve existing Store/StoreLocation/Price/Deal relationships.
- [x] Add PricingProfile and SimulatedOffer plus Product reverse relation; generated contracts and migration 20261201T0203_simulated_pricing. No historical migrations edited.
- [x] Enforce profile/dataset uniqueness, composite offer primary key, product/profile foreign keys and indexes, cent/coupon checks, and validity ordering.
- [x] Seed 20 versioned profiles with deterministic insert-if-absent records and drift/collision rejection in a transaction. No random prices, execution-relative dates or existing-product updates.
- [x] Assign by unsigned SHA-256(datasetVersion + NUL + provider-scoped ID) modulo 20; no user, result-order, ZIP, radius or assignment writes. Profile reuse supported.
- [x] Read Product, PricingProfile and SimulatedOffer through the existing contract-based Prisma ORM. Database construction is lazy.
- [x] Serve catalog/offers via GET /api/pricing?zip=...&radius=...; preserve real discovered identities when attaching simulated offers.
- [x] Remove active client calls to /api/demo/stores; JSON remains offline seed/test input and a legacy fixture endpoint only, never a pricing fallback.
- [x] Label simulated prices, discounts, coupons and availability; exclude missing/unavailable/expired offers without inventing prices.
- [x] Preserve guest product IDs/list persistence; comparison supports provider string IDs and legacy numeric fixtures.
- [x] Add mocked repository/API/service and pure assignment/precision tests; CI needs no live database/provider credentials.

### Verified database and seed results

Created new isolated localhost database grocery_pricing_m12_8d0129f360d8 on PostgreSQL 18.3. CREATE DATABASE established it was new/empty before applying the migration chain. The original database was not migrated or seeded. Additive migration preview and migration graph integrity passed. An earlier failed tooling attempt left a separate empty test database; it is not used by the app.

Seeded 20 profiles, 15 seed products, 285 offers. An unrelated preservation-test product remains present (16 total Product rows); zero fictional Store rows were created. Seeding twice left an identical SHA-256 data snapshot. Prisma reads returned the 15-product catalog. Actual FK, uniqueness, profile-range and monetary constraints rejected invalid writes.

Ignored my-app/.env.local selects the new isolated database. Original .env unchanged; verification tooling never overwrites an existing .env.local. Restart Next.js to load the local configuration. Seeding rejects targets outside the explicitly isolated test pattern. No shared/production migration was applied.

### Verification

- Six targeted assignment/repository/service/API tests pass. Full suite: 52 tests pass, none skipped.
- npm run lint, npm run typecheck, npm run build, prisma migration check and git diff --check pass.
- Live pricing service with approved Geoapify credentials and isolated PostgreSQL returned HTTP 200: 133 real stores, 15 DB products, simulated-v1, identities preserved, assignments stable, offers labeled simulated, all stores within one mile. Network-enabled retry was required.
- Existing list/comparison tests pass. Browser UI was not re-run by the agent; preceding interactive acceptance was user-reported.

### Modified files and limits

Schema/generated contracts, new migration/snapshot, lazy db client, simulated dataset/assignment module, Prisma pricing repository/service, pricing endpoint, deterministic seed and isolated verification scripts, package scripts, two pricing test files, StoreExplorer/NearbyStores/comparison labels/layout, and affected documentation. No dependency versions or production credentials changed.

Prices/availability remain simulated. Dataset content changes require a new version. Seed is restricted to isolated local targets; rollout elsewhere needs explicit target validation/approval. Discovery retains result caps/source-data limits. A parent-lockfile warning and outdated bundled Prisma-skill notice did not block checks. No browser automation, deployment, commit, push, merge, or Mission 2 work.

Suggested commit: feat: load versioned simulated pricing profiles through Prisma

## Mission 2 - Individual Price Comparison

Status: IN PROGRESS - 2026-12-05 grid refinement and automated verification complete; browser acceptance pending.

Dependency: Mission 1 retains earlier browser acceptance gaps. User explicitly authorized this refinement. Original cards were committed at 585c2ac; current Mission 3 implementation is committed at d357f51. This refinement does not mark either mission complete without outstanding interactive evidence.

### Current UI (supersedes the stacked/first-open product cards)

- [x] Rename section Compare Individual Prices and render compact product cards in a responsive grid spanning the available comparison width below the strategy/list layout. Container queries select three columns at 900px, two at 560px, otherwise one; card/image spacing and alignment retain the cream/dark-green design.
- [x] Show generic product image, catalog name/brand/package, selected quantity, prominent lowest eligible package price and quantity total when greater than one.
- [x] Show only the three best eligible offers in each compact card: real store name, straight-line distance, package price, compact coupon-required badge. Full addresses, coupon codes and expiry appear only on demand.
- [x] Compare More Stores opens a bounded native dialog; full eligible offers retain ten-per-page pagination. Separate availability buttons switch between eligible and unavailable/missing listings, with independent page reset/clamping. Default cards mount no detailed rows. Closed dialog bodies unmount; no first-card automatic expansion.
- [x] Preserve existing compareOffers cents, quantities, coupon eligibility and name/ID price ties, real physical identities, missing-price messages and legitimate zero prices. No new pricing engine.
- [x] Strip a duplicated leading store name from expanded addresses at a separator; preserve actual source/stored addresses.
- [x] Map all 15 existing catalog IDs to local 384x384 WebP illustrations under public/products. Use Next.js Image, contain sizing, descriptive alt text and a local placeholder for unknown IDs/image failures. No remote image API or schema change.
- [x] Retain OpenMoji SVG originals, source mapping/conversion notes and full CC BY-SA 4.0 license in public/products. Visible attribution/license/source links accompany the comparison disclaimer. Generic illustrations represent categories/ingredients, not actual branded packaging or specific cuts.
- [x] Preserve applied preferences, Edit List, loading/error/empty states, One Store/Split & Save and confirmation/persistence. Discovery, services, APIs, Prisma and assignment logic unchanged. No additional pricing/discovery request.
- [ ] Observe desktop/tablet/mobile visual layout, dialog focus/Escape/return-focus and pagination/filter controls in a real browser, plus outstanding prior navigation/persistence acceptance.

### Verification - 2026-12-05

- npm.cmd test: PASS, 75 tests, no failures/skips/TODOs. Seven focused comparison tests cover compact/default and on-demand close behavior, top-three/full sorting and coupon/quantity precision, unavailable/free distinctions, address deduplication, 133-store pagination/clamping/reopening, image ID mapping/WebP dimensions/license metadata/fallback, no-price states, and shell navigation/preferences/status/strategy wiring.
- npm.cmd run lint, npm.cmd run typecheck, npm.cmd run build: PASS. Production build generated all 12 pages; existing parent-lockfile warning remains. No font-network retry needed this session.
- git diff --check: PASS. Local asset contact sheet visually inspected; all 16 WebP images including fallback total 93,770 bytes. Image files were downloaded once during development, not at runtime; source/license verified against OpenMoji.
- Tests use the existing TSX hook/event-handler harness and mocked Next Image; they do not verify a browser DOM, real focus trap, image optimizer endpoint or visual layout. Latest browser access inventory was unavailable; prior native Chrome URL-confidence block remains recorded. No new browser success claimed.
- Database/migration/seed/live-service checks reused from prior evidence; not repeated for this presentation change. No hosted CI verification.

### Scope and next action

Modified item-price-comparison.tsx, StoreExplorer placement, globals.css, comparison tests; added src/product-images.ts and public/products assets/provenance; updated affected docs. No schema/API/engine/plan-persistence changes, new dependencies, commit/push/merge or later mission.

Review the current grid and native comparison dialog at narrow/medium/wide widths, keyboard focus/escape and image fallback before marking acceptance complete. Suggested commit: ui: redesign individual price comparison as a product grid.

---

## Mission 3 - Shopping Plan Selection

Status: IN PROGRESS - implementation and automated verification finished; interactive acceptance pending.

Dependency: Mission 2 implementation is committed at 585c2ac with successful checks. Its desktop/mobile/keyboard/navigation acceptance remains unverified, so Mission 2 is not silently marked complete. User explicitly authorized Mission 3; acceptance confirmation was requested during this session and has not been received.

### Implemented behavior

- [x] Preserve One Store as the default when no confirmed strategy exists; restore the confirmed strategy on return/refresh.
- [x] Preserve complete-basket ranking and existing One Store / Split & Save summaries using compareOffers; no second price engine.
- [x] Display separate incomplete baskets with available/requested product count, percentage coverage, missing products/quantities and partial subtotal, excluded from complete-basket ranking. Browse ten incomplete stores per page.
- [x] Select complete One Store baskets directly from comparison-card radio controls; automatically select the highest-ranked complete basket unless restoring a confirmed alternative. Show the top three initially, then reveal three more in place; keep a restored selection visible. No dropdown, modal or separate store list.
- [x] Derive split physical-location assignments from existing cheapest eligible lines. Resolve constrained products first (fewest equally cheapest candidates, then item ID), prefer already-used store IDs on ties, then straight-line distance and stable ID. Never increase price; greedy heuristic only, no globally optimal stop-count claim.
- [x] Count stops by unique normalized physical store ID, not store name. Preserve cents, quantities, coupon opt-in, explicit unavailable offers and missing prices.
- [x] Display estimated complete total or clearly labeled partial subtotal, product coverage, unique stop count, and savings only against the cheapest comparable complete One Store basket. Label missing baseline as unavailable; show higher-cost store choices as an additional cost.
- [x] Provide a compact shopping plan summary: selected strategy, store names/concise addresses, prominent total, product coverage/stop count, single-stop distance and count of assigned products requiring coupons. Show savings only when positive and supported by a complete-basket baseline. Keep missing-product warnings, simulated disclosures and prominent Use This Plan. Hide dataset/applied-preference text and duplicate product breakdown; retain all details in the confirmed contract.
- [x] Use This Plan confirms either complete strategy; incomplete and empty plans cannot be confirmed. Partial-plan confirmation is not supported.
- [x] Persist ShoppingPlan v1 under grocery-deal-hunter:shopping-plan:v1 with confirmed strategy, physical assignments, items/quantities/prices/totals/missing products, applied ZIP/radius/coupons, dataset version and confirmation timestamp.
- [x] Validate cached plan structure, identities, quantities, cent arithmetic, totals, coverage, coupon preference and known expiry before returning a confirmed plan. Cached prices remain estimates, never authoritative.
- [x] Invalidate on actual applied ZIP/radius/coupon or product/quantity changes, including edits outside /compare and cross-tab storage changes. No-op writes and item reordering retain confirmation. Applied changes clear confirmation even if later reverted; draft location edits do not invalidate it.
- [x] Compare stored input key with current applied context and fetched dataset version before exposing confirmation; unknown dataset yields no confirmed plan, stale/malformed context is hidden immediately then removed. Storage failures have explicit session-only feedback.
- [x] Use native radio/button/details controls, aria-pressed strategy selection, live status/error feedback and existing responsive/focus styles. Card selection and basket expansion are separate interactions. Keep simulated price/availability labels visible.
- [ ] Observe actual desktop/mobile/keyboard strategy selection, grouped review, partial coverage, confirmation, refresh/navigation and invalidation in a browser.

### Verification - 2026-12-05

- npm.cmd test: PASS, 77 tests, zero failures/skips/TODOs. Includes 18 plan/engine/store/UI tests plus seven individual-grid tests and existing Mission 1/2 regression tests.
- Tests cover complete ranking, incomplete coverage/subtotals, quantities/coupons/zero/unavailable prices, price-preserving store reuse, distance/ID ties and duplicate chain names, valid/unavailable/negative savings, both strategy confirmations, rejected incomplete plans, serialized contract validation/expiry, refresh-like store reloads, cross-tab events, storage failure, every applied-input invalidation, no-op/reordering retention, draft protection and restored strategy.
- Component/store tests use the shared TypeScript hook/event-handler harness with mocked browser storage/events. They do not observe a DOM, native keyboard input, visual layout or actual browser route navigation.
- npm.cmd run lint: PASS. npm.cmd run typecheck: PASS. npm.cmd run build: PASS, all 12 generated pages; existing parent-lockfile warning remains. No font/network retry was required this time.
- git diff --check: PASS. Earlier pricing database/provider evidence reused; no migrations, seeds, fresh databases, live provider checks or hosted CI checks repeated.
- Current browser inventory reports browser access host unavailable. Prior native Chrome verification was stopped by URL-confidence policy; no browser interaction success is claimed.

### One Store card-selection refinement

Removed the location dropdown, its label/container/CSS and partial-basket selection action. Native radio controls within each complete comparison card select its physical location; selected cards have a visible radio, border and status. The label covers the card summary; basket details/summary are outside that label, so selecting a store does not toggle expansion and expanding details does not select a store. Details show product quantities, metadata, eligible line totals and coupon requirements. Store name/address/distance, coverage and estimated total remain visible; duplicate name prefixes are removed from displayed addresses only, without changing stored/provider data.

The review follows selected cards and Use This Plan confirms that physical ID. No complete baskets means no implicit incomplete fallback or selected store; separate incomplete coverage still shows partial subtotals and missing products, and confirmation stays disabled. Persistence, invalidation, Split & Save, API/DB/profile assignments are unchanged. Regression tests cover highest-ranked default, alternative radio selection/review/confirmation, independent expansion structure, further ranked cards, restoring a visible confirmed alternative, address presentation and incomplete-only results.

### Compact plan summary refinement - 2026-12-05

The default review no longer repeats detailed product assignments or dataset/ZIP/radius/coupon preferences already shown elsewhere. Selected strategy, concise physical locations, prominent estimated total (or explicit incomplete/partial subtotal), product coverage, unique stop count, single-stop distance and coupon-product count form a compact cream/green summary. Only positive supported savings appear; zero, negative and unavailable savings are omitted from this summary. Existing strategy comparison results retain their prior detail and messaging.

Use This Plan still calls confirmShoppingPlan with the entire original draft and applied context. All physical IDs, assignments/quantities, unit/line cents, coupons/expiry, full source addresses, subtotals, baseline/savings, dataset/input key and timestamp persist unchanged for Mission 4. Tests explicitly verify the hidden details remain in the round-trippable confirmed payload; coupon products are counted once per assigned product, not by package quantity. Persistence/invalidation, prices, APIs and schema unchanged. No checklist implemented.

### Completion boundary

ShoppingPlan contract and implementation are ready for Mission 4 review, but Mission 3 stays IN PROGRESS until interactive acceptance is observed or reported. Mission 2's outstanding acceptance also remains visible. No Mission 4 checklist UI, schema changes, external providers, real prices, route optimization or server-authoritative calculations implemented. User requested local commit closeout for the implemented Mission 3 work and UI refinements, including these documents. No push or merge; interactive acceptance is still pending.

Modified files: src/compare-offers.ts, src/shopping-plan.ts, app/components/shopping-strategies.tsx, app/components/use-shopping-plan.ts, app/components/store-explorer.tsx, app/components/use-shopping-list.ts, app/components/use-shopping-preferences.ts, app/globals.css, tests/shopping-plan.test.mjs, tests/item-price-comparison.test.mjs, tests/helpers/component-harness.mjs, and affected documentation.

Local closeout commit title: feat: add persistent shopping plans and selectable store cards (parent 585c2ac; includes directory removal and direct-card selection). Runtime checks above are reused unchanged for this documentation/commit closeout.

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
