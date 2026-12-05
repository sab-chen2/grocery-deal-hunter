# GroceryHunter — User Workflow

## Objective

Help users minimize grocery expenses while balancing shopping convenience.

## Target User Journey

Build Grocery List → Compare Prices & Choose Shopping Plan → Shopping Checklist

## Step 1 — Homepage (`/`)

### Location Configuration

- Five-digit ZIP code input, preserving leading zeros.
- Preferred radius: 1, 5, or 10 miles (default 5).
- ZIP and radius fields are drafts until Apply location is selected. Invalid drafts leave the confirmed location unchanged; Cancel changes restores the confirmed values.
- Display confirmed ZIP/radius separately; comparison navigation requires unapplied drafts to be applied or canceled.
- Persist confirmed ZIP/radius in browser storage. A valid explicit URL ZIP takes precedence over the saved ZIP; otherwise restore the saved location.
- Store discovery uses the confirmed radius and actual Geoapify locations, with straight-line distances, attribution and result-cap notices. Price comparisons use PostgreSQL-backed simulated profiles assigned consistently by real store ID. All prices, discounts and availability are simulated, not actual retailer offers. Configuration/database failures are shown explicitly; no static prices are substituted.
- Discovery runs in the background through the existing combined pricing request; do not show a standalone discovered-store directory. Show real store names, addresses and distances only in One Store, Split & Save, individual price cards and plan review. Keep loading/error/empty-location and result-limit messages in the existing results area, with Geoapify/OpenStreetMap attribution beneath it.
- Coupon preference.

### Product Discovery

- Search by product name.
- Display product name, brand, package size, and available prices.
- Allow users to select specific products and quantities.

### Grocery List

- Add, remove, and update quantities.
- Persistent sidebar on desktop.
- Shopping-list drawer or bottom sheet on mobile.
- Prominent Compare Prices action.
- Preserve selections across navigation and refreshes.
- Validate location and prevent empty-list comparisons.

## Step 2 — Comparison (`/compare`)

### Shopping Strategy Summary

Display two shopping strategies at the top of the page.

**One Store**

- Default shopping strategy.
- Rank complete baskets by estimated total. Select the highest-ranked complete basket by default, with a native radio control on each comparison card and a clear selected border/status. Restore a confirmed alternative when available.
- Select a different store directly on its card to update plan review; reveal further ranked cards in place. Basket expansion is independent of selection. Do not use a location dropdown or silently select incomplete baskets when no complete basket exists.
- Display store location, total, and item coverage.

**Split & Save**

- Display the lowest eligible combined basket total.
- Display potential savings and number of stops.
- Clearly identify incomplete shopping plans.

### Compare Individual Prices

Use a compact product grid: three columns on wide content, two on medium content, one on narrow/mobile content. Each aligned card shows a generic local product illustration, name, brand/package, selected quantity, lowest eligible package price, quantity-adjusted total when greater than one, and three best eligible store offers with name/distance/price and a small coupon indicator.

Compare More Stores opens a bounded accessible comparison dialog. Show full addresses, detailed coupon requirements and expiry only there. Paginate ten eligible offers per page; unavailable/missing-price listings are a separate view. Keep stable price sorting, no-price wording and simulation labels. Close/Escape returns users to the grid rather than growing cards vertically. Do not automatically expand the first product.

Images are generic OpenMoji illustrations under CC BY-SA 4.0, stored locally as WebP with source/license attribution. They are not actual branded product photographs. Use Next Image, contain sizing, alt text and a placeholder for missing/failed images. Provide an Edit List action that preserves existing selections and applied location preferences.

### Shopping Plan Summary

Before confirmation, show a compact cream/green summary with:

- Selected strategy and physical store names with concise addresses.
- Prominent estimated total; explicit incomplete status and partial subtotal when needed.
- Product coverage, unique store-stop count and distance for a single stop.
- Number of assigned products whose eligible price requires a coupon (not package quantities).
- Savings only when positive and supported by a comparable complete-basket baseline.
- Missing-product warnings, simulated pricing/availability disclosure and prominent Use This Plan.

Do not repeat dataset version, ZIP/radius/coupon preference text or the detailed product breakdown. Product details are already accessible in comparison results; all assignments, quantities, prices, coupon details, physical IDs, full addresses and applied context remain in the confirmed plan for the future checklist. Only complete plans may be confirmed. Applied-input changes invalidate confirmation; unapplied drafts do not. Show session-only feedback if browser storage is unavailable. A changed pricing dataset or expired known offer requires new confirmation.

## Step 3 — Shopping Checklist (`/shopping-trip`)

Display a mobile-first checklist grouped by store location.

Each store section contains:

- Store name and address.
- Directions link when location data is available.
- Estimated subtotal.
- Product names, quantities, and package sizes.
- Individual item checkboxes.

Display overall shopping progress, estimated total, savings, and number of stops.

Preserve checklist progress across navigation and refreshes.

When supported, refresh prices and flag changes without silently replacing the confirmed plan.

## Global Design Requirements

- Clean, modern grocery-shopping interface.
- Consistent typography and spacing.
- Green accents for savings and primary actions.
- Responsive card-based layouts.
- Three-step progress indicator.
- Accessible controls and keyboard navigation.
- Loading, empty, and error states.
- Minimal unnecessary navigation.
- Reuse the existing design system.

## Scope

This document describes the target user experience. It does not indicate that every feature is currently implemented.

Implementation progress is tracked separately in `IMPLEMENTATION_PLAN.md`.
