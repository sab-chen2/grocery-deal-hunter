# Session handoff - 2026-12-04

## Current state

- Latest requested Mission 3 refinement implemented: One Store location dropdown removed; complete comparison cards now select physical locations directly. The prior standalone store-directory removal is retained.
- Mission 3 implementation/automated checks finished; IN PROGRESS pending interactive acceptance. Mission 4 NOT STARTED.
- Mission 2 implementation committed at 585c2ac; still IN PROGRESS pending desktop/mobile/keyboard/navigation acceptance. No user confirmation received. Mission 1 retains earlier outstanding browser checks; Missions 1.1/1.2 remain COMPLETED on recorded evidence.
- User requested a local closeout commit containing Mission 3, directory removal, direct-card selection and these documentation updates. No push, merge, new mission, deployment, schema, migration or seed operation.

## Latest One Store refinement

- Removed location dropdown, label/container/CSS and incomplete-basket selection buttons. No replacement dropdown, modal or standalone store list.
- Complete comparison cards use a native radio group and selected border/status. The highest-ranked complete basket is the default, or a valid confirmed alternative is restored. Existing selection state drives grouped plan review and Use This Plan confirmation of the selected physical ID.
- Three ranked cards appear initially; Show more complete baskets reveals three more in place. A restored selected card remains visible even outside the initial three.
- Card summary label is selectable; native expandable basket details sit outside the label, making selection and expansion independent. Store name, address, straight-line distance, coverage, total, product quantities/metadata/coupon requirements remain visible. Existing design colors/type/mobile layout retained.
- Display addresses strip a duplicate leading store-name prefix at a separator. Raw provider addresses and persisted plan addresses remain unchanged.
- Removed implicit incomplete-basket fallback in reviewShoppingPlan. With no complete basket, One Store has no selected store or physical assignments and confirmation is disabled. Separate incomplete coverage/missing-product/partial-subtotal displays remain available.
- Persistence/invalidation, Split & Save, cent-based prices, API endpoints, schema, profile assignments and requests are unchanged.
- Current refinement files: app/components/shopping-strategies.tsx, app/globals.css, src/shopping-plan.ts, tests/shopping-plan.test.mjs and four docs (IMPLEMENTATION_PLAN, SYSTEM_DESIGN, USER_WORKFLOW, HANDOFF).

## Retained directory simplification

- Standalone Grocery stores near ZIP heading/list/scroll container and NearbyStores component/styles remain removed. No collapsible replacement directory exists.
- StoreExplorer still makes the same combined /api/pricing request using applied ZIP/radius. Background Geoapify discovery, geographic filtering, /api/stores and PostgreSQL profile assignment remain intact; no extra request.
- Existing results retain loading/error/retry, empty-location and provider-limit/omission feedback. Geoapify/OpenStreetMap attribution appears below results; simulated price/discount/availability disclaimers remain visible. Real store details appear in strategies, individual price cards and plan review only.

## Retained Mission 3 work

- compareOffers preserves complete ranking and cents/coupon/availability logic; adds separate incomplete coverage/missing items/partial subtotals and splitOffers physical assignments.
- Equal-price split assignments use constrained products first, already-used store IDs, then distance/ID. Unique physical IDs determine stops; this greedy heuristic is not globally optimal routing/stop minimization.
- ShoppingStrategies preserves One Store default/restored confirmed strategy, complete-card and split summaries, direct complete-store radio selection, separate incomplete basket coverage, grouped review, baseline-aware savings and Use This Plan for complete plans only.
- ShoppingPlan v1 stores physical assignments/product metadata/quantities, simulated unit/line cents, coupon/expiry, subtotal/total/coverage/stops/missing products, applied ZIP/radius/coupons/dataset, input key and confirmation timestamp. readConfirmedPlan validates before consumption; cached prices are estimates, never server authority.
- use-shopping-plan uses localStorage/useSyncExternalStore/cross-tab events. Actual applied list/preference changes clear confirmation, including away from comparison and even if later reverted; drafts/no-op writes/item reordering retain it. Invalid context is hidden immediately then removed; unknown dataset waits for current API data. Failed persistence shows session-only feedback.

## Verification

- PASS npm.cmd test: 74 tests, zero failures/skips/TODOs (16 plan tests). Existing regressions pass. Targeted additions/updates cover highest-ranked default, radio alternative/review/confirmation, expansion outside the radio label, progressive cards, visible restored alternative, presentation-only address deduplication and no implicit incomplete selection.
- PASS npm.cmd run lint; npm.cmd run typecheck; npm.cmd run build (all 12 generated pages); git diff --check. These recorded successful checks are reused for documentation/commit closeout; no runtime source changes since that verification. No font/network retry required this session. Existing parent-lockfile warning remains; no hosted CI run observed.
- No app/test references to NearbyStores or its obsolete list/layout classes remain. Source review confirms one existing /api/pricing fetch in StoreExplorer, no new API requests; discovery/pricing APIs, geographic filtering and assignment modules untouched by UI simplification.
- Tests use TypeScript hook/event-handler harness and mocked storage/events, not a DOM or real browser navigation/refresh. Visual/keyboard/mobile checks were not repeated: latest browser inventory reported unavailable browser access host; prior native Chrome access stopped on URL-confidence policy. No new interactive success is claimed.
- Reused recorded isolated PostgreSQL migration/seed/idempotence/constraint evidence and live pricing response (133 real stores, 15 DB products, simulated labels, one-mile bounds). No service, seed, migration or fresh DB verification repeated.

## Environment and limits

- App my-app; Node 26.4.0; npm with committed lockfile (npm.cmd on PowerShell). Ignored .env.local selects isolated pricing DB; .env supplies server-only Geoapify key. Never print or commit credentials.
- Migration 20261201T0203_simulated_pricing already applied to isolated DB only. Shared/production operations need separate approval. DB verification creates a new database; do not rerun to reconfirm unchanged results.
- Approved hybrid MVP uses real locations plus PostgreSQL-backed simulated prices/availability. Discovery has caps/source limits; distances are straight-line. Real grocery price integration is post-MVP; broader plan/ROADMAP reconciliation remains pending from the earlier interrupted request.
- Mission 4 must consume readConfirmedPlan with CURRENT applied inputs and pricing dataset version, never raw stored JSON or unknown dataset. Partial confirmation, checklist UI, route optimization and server-authoritative calculations remain out of scope.

## Git state

- Branch frontend. Local closeout commit containing this handoff: feat: add persistent shopping plans and selectable store cards; parent 585c2ac. Read git log -1 for its hash. After this commit the branch is three commits ahead of locally recorded origin/frontend; no remote refresh or push performed.
- Commit scope includes all pending Mission 3 implementation/tests/docs plus standalone-directory removal and direct One Store card selection. Prior Mission 2 commit remains 585c2ac.
- Pre-existing user modification to AGENTS.md is intentionally left uncommitted. Expected remaining working-tree change: AGENTS.md only; verify git status.

## Exact next actions

1. Review the local Mission 3 closeout commit, including direct-card selection and directory removal. Do not restore a standalone store directory. Obtain Mission 2's missing interactive acceptance before recording completion.
2. When browser access works, run npm.cmd run dev against existing isolated DB. Check home/compare spacing, attribution, simulation labels, loading/error/empty-location states and relevant store details at desktop/mobile widths.
3. Verify Mission 3 native radio Tab/arrow-key selection, independent Enter/Space basket expansion, selected-card appearance and additional-card reveal on mobile/desktop. Check no complete results leaves no selected store, grouped review/confirmation follow physical selection, and refresh/navigation restore it. Check incomplete coverage, both strategies, stop counts and applied-input/cross-tab invalidation. Unapplied drafts/no-op writes must retain confirmation. Record observed/user-reported evidence before marking complete.
4. Keep Mission 1/2 acceptance and hybrid-MVP documentation reconciliation visible. Do not commit/push or start Mission 4 without user instruction.

Local closeout commit title: feat: add persistent shopping plans and selectable store cards
