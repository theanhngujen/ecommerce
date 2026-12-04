# Spec: Extract the order placement module

**Status:** resolved

Source: the `api/src` review with `/codebase-design` on 2026-11-24 (candidate #1), followed by a "design it twice" interface design with three options: minimal interface, maximum flexibility, optimised for the common caller. This spec chooses the combined option proposed at the end of the session. This is a refactor: no behaviour change, no API contract change, no migration, no new ADR. Related decisions: ADR 0007 (reservation), ADR 0009 (recording incoming money), ADR 0012 and 0013 (pre-orders), ADR 0015 (an exchange does not create a new order).

## Problem Statement

Today only two places create an **order**: the `POST /` handler of **checkout** ([checkout.ts](../../../api/src/routes/checkout.ts), about 170 lines) and that of **pre-order** ([preorders.ts](../../../api/src/routes/preorders.ts), about 165 lines). The two handlers copy each other almost entirely, including:

- privacy policy consent, ward checks;
- the limit on orders awaiting payment;
- the privacy policy version;
- applying the voucher;
- computing the shipping fee and total;
- `order.create` with snapshots of the address, invoice, voucher and policy versions;
- the lookup token, the `created` event, the expiry job, the customer's last shipping address;
- the payment link.

The only real difference is how **order lines** are obtained: checkout reserves goods for the whole cart, pre-order checks the campaign's **pre-order allocation** and computes the **deposit**.

Consequences:

- Every change to an order snapshot (a new column, a new rule) must be made in two places. Change one and the two kinds of order drift apart with no test noticing.
- The invariants of order creation are held only by comments in the routes, copied twice: one transaction, the lock order (email → phone → variant/allocation → voucher), the voucher checked after the lines, the deposit computed after the discount, the payment link called last.
- The routes are tied tightly to business logic. `enforcePendingOrderLimit` and `createOrderPaymentLink` take Express `req`/`res` only to set the `Retry-After` header, get the IP and log.
- The two quote endpoints (`/quote`) also compute the shipping fee, total and deposit themselves under the rule "the free-shipping threshold and the deposit are based on the merchandise subtotal after discount" (spec M5). This rule is written three more times.

## Solution

Create an `orderPlacement` module in `api/src/orders/`, with two entry points named after the business actions: `checkout` and `preorder`. The routes keep only body parsing, the per-IP limit, the module call and the 201.

Inside is a pipeline with a fixed order of steps. Each order kind's specific part lives in two internal "plans", not exported. The shipping fee, total and deposit are computed by one pure function `priceOrder`, shared by order creation and both quote endpoints.

Express leaves the seam. `AppError` carries `retryAfter`, and `errorHandler` sets the `Retry-After` header itself. `createOrderPaymentLink` takes `{ clientIp, log }` instead of `req`.

## User Stories

The refactor changes nothing customers or staff see. The stories below are the maintainer's.

1. As a maintainer, I want to add an order snapshot field in one place, so checkout orders and pre-orders never drift apart.
2. As a maintainer, I want the lock order and rollback rules of order creation in one file, so reading it once is enough and they cannot be swapped by accident.
3. As a maintainer, I want the checkout and pre-order routes down to a few lines, so reading a route shows the HTTP contract, not business logic.
4. As a maintainer, I want quotes and order creation to share one function computing the shipping fee, total and deposit, so the figures customers see in a quote always match the order.
5. As a maintainer, I want the business module not to take Express `req`/`res`, so it is clear what it needs from the request.
6. As a customer, I want checkout and pre-order to work exactly as today: same error codes, same messages, same 409 bodies, same `Retry-After` header.

## Implementation Decisions

### Module interface

File `api/src/orders/place-order.ts`:

```ts
export type PlacementDeps = Pick<AppDeps, 'prisma' | 'payments' | 'siteUrl' | 'orderExpiry'>

/** The person placing the order and the facts needed from the request; no Express types. */
export type Placer = {
  customerId: string | null // null = guest
  clientIp: string          // sent to the payment gateway
  log: Logger               // logs gateway errors before throwing 502
}

export function orderPlacement(deps: PlacementDeps): {
  /** Checkout: reserve goods for every order line, pay the full total. */
  checkout(input: CheckoutRequest, placer: Placer): Promise<CheckoutResult>
  /** Pre-order: one line, takes a campaign allocation, pays the deposit. */
  preorder(input: PreorderRequest, placer: Placer): Promise<CheckoutResult>
}
```

- Input is the **parsed** type (`CheckoutRequest`, `PreorderRequest` in `@ecommerce/shared`). Routes still call `parse`, like every other route.
- Two entry points instead of one `place({ kind })`. Callers always know which kind they place, and each entry point has its own 409 type.
- **The per-IP limit (`checkoutPerIp`) stays in the route.** It must run outside the transaction, otherwise the counter would roll back with a failed order. Its message also differs per route.

### Invariants the module guarantees (part of the interface)

- **One transaction** (`timeout: 30_000, maxWait: 10_000`). Any error rolls everything back: a bad line, missing stock or a sold-out allocation, a bad voucher, a gateway error. No order, reservation, allocation, redemption, event, expiry job or last shipping address is left behind.
- **A fixed order of steps.** Plans cannot change this order:
  1. Checks before touching the DB: privacy policy consent for guests, pre-order policy consent (for pre-orders), the ward belongs to the province.
  2. Create the lookup token, open the transaction, read the shipping fee configuration.
  3. `enforcePendingOrderLimit`: advisory lock on the email, then the phone.
  4. The privacy policy version (guests), 503 if not published. For pre-orders also the pre-order policy, 503 if not published.
  5. The plan's **claim**: lock the variant rows (`reserveStock`) or the allocation rows (`checkPreorder({ lock: true })`), build the order lines.
  6. `applyVoucherToOrder`: lock the voucher row, using the lines from step 5.
  7. `priceOrder`: shipping fee, total, deposit, all after the discount.
  8. `order.create` with snapshots.
  9. The `created` event, `scheduleOrderExpiry`, `lastShippingAddress` (signed-in customers).
  10. `createOrderPaymentLink`, called **last**.
- **Order snapshots stay as today:**
  - address (province name, ward name), invoice, note;
  - voucher (`voucherSnapshot`);
  - the privacy policy version and the product's policy versions (`livePolicyVersions`);
  - for pre-orders also the pre-order policy version and the campaign terms (`depositPercent`, `depositAmount`, `deliveryFrom/To`, `remainderDays`).

### Errors (part of the interface, unchanged word for word)

- **400:** `acceptPrivacyPolicy`, `acceptPreorderPolicy`, `address.wardCode`. Messages distinguish checkout from pre-order.
- **429:** the limit on orders awaiting payment, with `retryAfter` (seconds). The `Retry-After` header is set by `errorHandler`.
- **503:** the privacy policy or the pre-order policy is not published.
- **409, checkout:** `CheckoutConflictDetails`.
  - Collects **every** bad line in one go (`discontinued`, `price`, `out_of_stock`), sorted by the input's line order.
  - Still reserves goods for the good lines before throwing, to report every out-of-stock line.
  - Voucher errors return `{ lines: [], voucher }`.
- **409, pre-order:** `PreorderConflictDetails`.
  - Stops at the **first** change in the existing priority order: `discontinued`, `in_stock`, `campaign`, `price`, `deposit`, `sold_out`.
  - Messages follow the existing `conflict()` table, moved from the route into the module.
  - Voucher errors return `{ voucher }`.
- **502:** payment gateway error. Logged through `placer.log`, then rolled back.

### Inside the module (not part of the interface)

- **Checkout plan:**
  - `cartVariants`;
  - check discontinued and price;
  - `reserveStock` for the good lines, collecting `out_of_stock`;
  - build order lines with `reservedQuantity = quantity`;
  - per-line discounts taken from `applied.lines`;
  - payment purpose `full`, amount equal to the total.
- **Pre-order plan:**
  - `checkPreorder({ lock: true })` and the 409 chain in priority order;
  - exactly one line, which takes the whole discount as today;
  - campaign and deposit columns;
  - adds the pre-order policy version;
  - payment purpose `deposit`, amount equal to the deposit;
  - the event also carries `depositAmount` and `campaignId`.
- The two plans are internal structure, **not a seam**. Not exported; callers choose through the entry point. If `place-order.ts` grows beyond about 250 lines, split `dat-mua.ts` and `dat-truoc.ts` next to it, still not exported outside `orders/`.

### `priceOrder`

A pure function in `api/src/orders/price-order.ts`, with no DB access:

```ts
priceOrder(
  config: ShippingFeeConfig,
  { subtotal, discount, provinceCode, depositPercent }:
    { subtotal: number; discount: number; provinceCode?: string; depositPercent?: number },
): { shippingFee: number | null; total: number | null; depositAmount: number | null }
```

- The free-shipping threshold is compared with the merchandise subtotal after discount, and the deposit is computed on the merchandise subtotal after discount (spec M5).
- Without `provinceCode`, `shippingFee` and `total` are `null`. Without `depositPercent`, `depositAmount` is `null`.
- Used by:
  - the order creation pipeline;
  - the "no voucher" values passed to `applyVoucherToOrder` (called with `discount: 0`);
  - `POST /api/checkout/quote` and `POST /api/preorders/quote`, including the `…WithoutVoucher` fields.
- The two quote endpoints do **not** use `orderPlacement`. Their responses genuinely differ (`CheckoutQuote` reports each line's state, `PreorderQuote` has `offer`, `problem` and the remaining balance), they lock nothing, and they need `res` for the voucher-probing limit.

### Changes outside the module

- **`AppError`:** add an optional parameter `retryAfter?: number` (seconds). `errorHandler` sets `Retry-After` when it is present.
- **`enforcePendingOrderLimit`:** drop the `res` parameter, throw `AppError` with `retryAfter`.
- **`enforceRateLimits`:** keeps its signature in this spec, because its 13 other callers are out of scope. Recorded as follow-up work in Further Notes.
- **`createOrderPaymentLink`:**
  - takes `{ payments, siteUrl, clientIp, log }` instead of `{ payments, siteUrl, req }`;
  - stripping the IPv4-mapped prefix (`::ffff:`) moves into the function or into where `Placer` is built, in one place only;
  - `createRemainderLink` ([remainder.ts](../../../api/src/preorders/remainder.ts)) follows.
- **`routes/checkout.ts` and `routes/preorders.ts`:** the `POST /` handler keeps only `parse`, the per-IP limit, building `Placer`, the module call and the 201. Unused imports are removed.

## Testing Decisions

- **No new tests for what is already tested.** The existing tests go through HTTP on a real Postgres and are the refactor's safety net: `checkout*.test.ts`, `preorder*.test.ts`, `payment-links.test.ts`, `admin-orders-voucher.test.ts`, `checkout-guards.test.ts` (429 and `Retry-After` of the pending-order limit). Every test must pass **without changes**. Having to change a test is a sign that behaviour changed; stop and record it in the ticket.
- **No direct calls to `orderPlacement` from tests.** CODING_STANDARDS "Tests" requires going through HTTP when an HTTP path exists, and here one does. Tests still build orders with `shop().checkout()` and the existing helpers.
- **Add HTTP tests** only when a ticket finds behaviour no test holds that the refactor could break. For example: the `Retry-After` header of the pending-order limit on the pre-order route, if missing.
- **Each ticket runs:** `pnpm --filter api test`, typecheck, lint. The last ticket also runs `pnpm smoke` and the checkout and pre-order E2E.

## Out of Scope

- Changing the API contract, error messages, 409 bodies, or the order of error checks.
- Merging the two quote endpoints into one module. Only `priceOrder` is shared.
- Moving `enforceRateLimits` to `retryAfter` for the remaining 13 callers.
- Shared order locking and state checks (candidate #2 of the review) and order emails gathered in one place (candidate #3).
- Staff-created orders and exchange orders. They do not exist (ADR 0015), so no extension point is left for them.
- Tests calling the module directly.

## Further Notes

- Three options were considered:
  - **A**, one `placeOrder` with a union input: rejected because the 409 types get mixed.
  - **B**, exporting `OrderKindPlan`: rejected because the seam has only two fixed values, callers do not need to swap behaviour, and the plan interface is the part most likely to change.
  - **C**, two entry points: chosen as the frame. Dropped the parts where the module parses itself and tests call it directly.
- After this spec, `enforceRateLimits` can drop `res` the same way. Then `createRemainderLink` also escapes Express.
- Changed during implementation (ticket 04): the per-IP limit moved into the module, counted after the body checks and before the transaction, to keep the old route's "400 before 429" order. So `enforceRateLimits` dropped `res` within this spec. The Out of Scope item about that no longer holds.
