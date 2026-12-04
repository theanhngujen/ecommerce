# Spec: Move business logic out of admin routes

**Status:** resolved

Source: the repo structure review of 2026-11-25 (item #1), following candidate #4 of the `/codebase-design` session of 2026-11-24. This is a refactor: no behaviour change, no API contract change, no migration, no new ADR.

## Problem Statement

Most admin routes only read the body, call `audited()` with a few simple writes and return a response. That is the project's CRUD pattern and should stay. But three routes carry real business rules inside the handler:

| Route | Rules living in the route |
|---|---|
| `admin-preorder-campaigns.ts` (380 lines) | Opening a campaign: lock the product, one open campaign per product, valid variants. Editing a campaign: lock the campaign then its allocation rows, freeze the deposit rate and day counts once there are orders, allocations not below the number used, no deadline changes on a closed campaign, notify customers when the delivery window changes. Closing a campaign. |
| `admin-vouchers.ts` (291 lines) | Creating a voucher: check the scope, duplicate codes. Editing a voucher: lock the voucher row, no edits once disabled, only a few fields editable once there are redemptions, total uses not below the number used, recheck cross-field constraints. Disabling a voucher. |
| `admin-products.ts` (325 lines) | Creating and editing variants: per-field permissions (`catalog.edit` or `price.edit`), no duplicate combinations, at least one variant still on sale, a published product must have a price, a price change goes live immediately through a new version. |

Consequences:
- To understand the rules of pre-order campaigns, vouchers or variants, you have to read them mixed in with HTTP code: body parsing, permissions, status codes.
- Rules sitting next to the route can only be exercised over HTTP. That is fine for the current tests, but the business module has no clear interface.
- `createVariant` and `updateVariant` take `req` only to check permissions and get the staff id.

## Solution

Move the write part of the three routes into business modules, following the existing pattern of `cancelPaidOrder` and `cancelUnsupplied`: a function takes the `tx` from `audited()`, `audit`, the staff id and the parsed input, and returns the result. The route keeps only body parsing, the route-level permission check, the call `audited(prisma, req, (tx, audit) => module(...))`, then the reload and response.

| New module | Functions | Moved from |
|---|---|---|
| `preorders/campaign-admin.ts` | `openCampaign`, `updateCampaign`, `closeCampaign` | `admin-preorder-campaigns.ts`: POST `/`, PATCH `/:id`, POST `/:id/close`, with `checkNewVariants` and `mustBeFuture` |
| `vouchers/voucher-admin.ts` | `createVoucher`, `updateVoucher`, `disableVoucher` | `admin-vouchers.ts`: POST `/`, PATCH `/:id`, POST `/:id/disable`, with `checkScope`, `normalize`, `columns`, `draftOf` |
| `catalog/variants.ts` | `createVariant`, `updateVariant` | `admin-products.ts`: with `resolveFields` and `assertVariant` |

**Variant permissions:** the functions do not take `req`. Instead they take `actor: { staffId, canEditCatalog, canEditPrice }`, built by the route from `currentStaff(req)` and `hasPermission`. The rule "which field change needs which permission" lives in the module.

**Kept in the route:** body and params parsing, `requirePermission`, `audited()`, reloading for the response (`loadCampaign`, `loadVoucher`), the GETs.

## Implementation Decisions

- The signatures of existing module functions (`loadCampaign`, `usedAllocations`, `loadVoucher`, `toVoucher`…) do not change.
- Error messages, `fields`, status codes and audit content (action, before, after) stay word for word.
- Lock order stays:
  - pre-order campaign → allocation rows in variant order;
  - product → attribute schema (`FOR SHARE`);
  - voucher row.
- Module functions throw `AppError` like other modules (`stock.ts`, `vouchers/apply.ts`).
- Comments in short English (CODING_STANDARDS).

## Testing Decisions

- The existing HTTP tests are the safety net: `preorder-campaigns.test.ts`, `preorder-admin.test.ts`, `preorder-delivery.test.ts`, `vouchers-admin.test.ts`, `products.test.ts`, `product-publishing.test.ts`, plus the whole API suite. Every test must pass without changes. Having to change a test is a sign that behaviour changed.
- No tests calling the module directly (CODING_STANDARDS "Tests": when an HTTP path exists, go through HTTP).
- Each ticket runs: `pnpm --filter api test`, typecheck, lint.

## Out of Scope

- Simple CRUD routes: brands, categories, content pages, staff, commitments, documents, images.
- API changes, new features.
- Unifying permission checks into one shared mechanism.

## Further Notes

- The three tickets are independent and can be done in any order.
