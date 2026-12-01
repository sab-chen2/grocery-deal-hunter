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
- Rank complete baskets by estimated total.
- Display store location, total, and item coverage.

**Split & Save**

- Display the lowest eligible combined basket total.
- Display potential savings and number of stops.
- Clearly identify incomplete shopping plans.

### Individual Product Comparison

Use expandable product cards containing:

- Product name, brand, package size, and quantity.
- Lowest available package price.
- Available store offers.
- Price differences for the requested quantity.
- Store addresses.
- Coupon requirements and expiration information.

Expand the first product card by default.

Provide an Edit List action that preserves existing selections.

### Shopping Plan Review

Before confirmation, display:

- Selected stores.
- Product assignments.
- Estimated basket total.
- Number of stops.
- Estimated savings.
- Missing items and coupon requirements.

Provide a Use This Plan action.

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
