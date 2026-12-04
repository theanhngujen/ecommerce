# 06: Admin features `voucher`, `checkout`, `support`

**What to build:**
- Move the voucher, shipping fee and support/returns pages into their features.

**Blocked by:** 02

**Status:** resolved

- [x] `voucher`: `vouchers/index`, `vouchers/new`, `vouchers/[id]`; VoucherForm.
- [x] `checkout`: `shipping-fees`.
- [x] `support`: `support/index`, `support/new`, `support/[code]`, `return-windows`; SupportReturnPanel, SupportWarrantyPanel; the Support* components come from web-kit.
- [x] API calls through `api.ts`. Links from a support request to its order are filtered with `canOpen`.
- [ ] Try: create a voucher, edit the shipping fee, handle a return request with images. Ran against a mock API; not yet against the real API, see below.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- `attachAll` (uploading images one by one into one message) moved from `web/app/utils/supportClient.ts` to `web-kit/src/support/attachAll.ts`, because customer pages and the admin both use it. `web/nuxt.config.ts` adds `webKit('support')` to `imports.dirs`, so the web still auto-imports it as before.
- Cross-feature dependencies go through `index.ts`:
  - Catalog also exports `listCategories`, for the voucher form's category scope.
  - Order exports `getOrder` and `CancelPaidForm`, for the new-request page and the request detail page.
  - Account has an `api.ts` with `listStaff` for assigning work; ticket 07 builds on this file.
- vue-tsc reported `Property 'value' does not exist` on `SALE_TYPE_LABELS[t]` when the variable sits in a template arrow function and is imported explicitly; the Nuxt version used auto-import and did not hit it. The label joining became a function `saleTypesLabel(types)` in `voucherLabels.ts`. The voucher list and detail pages use it; the displayed text is unchanged.
- Body types:
  - Voucher: `Partial<VoucherCreate>`, as the form already emits.
  - Shipping fee: a draft with `null`.
  - Return window: `ReturnWindowItem`.
  - Creating a request on a customer's behalf: loose, because `kind` and `lines` are combined conditionally, while `AdminCreateSupportRequest` is a union by `kind`.
  - Request actions (`reply`, `assign`, `claim`, the return/exchange steps, warranty) go through `supportAction(code, action, body)`, returning `AdminSupportRequest`.
- Checked locally: typecheck, lint, tests green; `vite build` and `nuxt build` pass. Docker Desktop still off, so ran Chromium (Playwright) against a mock API, 20/20 steps passed. The sample data (`Voucher`, `AdminSupportRequest`, `ShippingFeeConfig`, `ReturnWindowList`) was validated against shared's schemas.
  - 8 pages show the right titles, with no JS errors.
  - The voucher list shows "Hàng sẵn, Đặt trước" (in stock, pre-order).
  - Creating a voucher sends a `POST` with the code, type and percentage, then navigates to the new voucher's page.
  - Saving the shipping fee sends a `PUT` with `defaultFee` and `freeShippingThreshold`.
  - Return window: leaving a type empty sends `days: null` for that type.
  - Support request: a reply with images sends `reply`, then uploads the images into that same message; the reply appears. Opening the cancel form loads the order through the order feature and shows CancelPaidForm.
  - Not yet tried against the real API, nor the exchange, return receipt and warranty steps.
