# 10: Web: the `checkout`, `voucher`, `order`, `payment`, `preorder` layers

**What to build:**
- Move the customer purchase flow into layers following ticket 09's pattern.

**Blocked by:** 09

**Status:** resolved

- [x] `checkout`: `gio-hang`, `dat-mua`; CheckoutContactFields; useCart, cart, useShippingForm.
- [x] `voucher`: VoucherField, VoucherConflictBox; useVoucherCode, voucherReasons.
- [x] `order`: `don-hang/[code]`, `tai-khoan/don-hang/[code]`; OrderView, AccountOrders; orderToken.
- [x] `payment`: `thanh-toan-gia-lap`.
- [x] `preorder`: `dat-truoc/[variantId]`.
- [x] API calls through `utils/<feature>Api.ts` and composables. The `cart.test.ts` test changes its import.
- [x] E2E `purchase`, `preorder`, `voucher`, `refund` green.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-29):**
- Unlike catalog, calls in the purchase flow run in the browser as customers act (quote, place an order, cancel, pay the remaining balance), and use three kinds of fetch:
  - the public `$fetch` (quotes, lookup links with a token);
  - `optionalAuthFetch` (placing an order: sends the token when the customer is signed in);
  - `accountFetch` (the account's orders, the last used address).
- `<feature>Api(fetches)` takes exactly the fetches it needs. The `use<Feature>Api()` composable binds them to `$fetch` and `useCustomerSession()`. Pages and components only call the composable.
  - `checkoutApi`: `quote`, `place`, `lastShippingAddress`.
  - `orderApi`:
    - `byToken.get` (with `refresh` for the result page), `byToken.cancel`, `byToken.payRemainder`;
    - `account.list`, `account.get`, `account.cancel`, `account.payRemainder`.
  - `paymentApi`: `forwardVnpayReturn`, `simulatePaid`, `simulateExpired`.
  - `preorderApi`: `quote`, `place`.
- `browserFetch()` (casting `$fetch` to a plain function type, as `supportClient` already did) lives in the `shared` layer, because every layer uses it.
- This layer's composables call other layers' composables through auto-import, per the spec's convention:
  - the pre-order page uses `useShippingForm`, `useVoucherCode`;
  - the order lookup page uses `usePaymentApi` to forward the VNPAY result.
- `voucher` has only components and composables, with no API calls of its own: quotes with a code go through `checkoutApi.quote` and `preorderApi.quote`.
- `CheckoutContactFields` imported a type from `~/composables/useShippingForm`. Inside a layer, `~` still points to `web/app`, so it changed to a relative path.
- `paymentApi`'s parameter types match what the pages actually send (the amount may be `null`, the transaction code may be empty, the VNPAY result is a query). The API validates as before.
- Tests:
  - `cart.test.ts` changed its import.
  - `purchaseApi.test.ts` (7 tests): each call goes through the right fetch (placing an order through `optionalAuth`, the address through `account`); the token and `refresh` are in the query; the order code is encoded; the VNPAY result and the simulator calls send the right bodies.
- Checked locally:
  - Web tests 29/29; typecheck, lint green; `nuxt build` passes.
  - `pnpm smoke` 35/35.
  - `pnpm e2e` 14/14 (including purchase, preorder, voucher, refund).
