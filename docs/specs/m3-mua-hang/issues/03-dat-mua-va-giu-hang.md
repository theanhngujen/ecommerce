# 03: Checkout and reservation

**What to build:**
- The customer checks out from the cart: enters delivery details, sees the shipping fee and total, then confirms. The system rechecks prices and stock, creates the order, reserves the goods for 15 minutes, then sends the customer to the payment page (the simulated gateway when running locally).
- Stock gains reservations (ADR 0007):
  - "in stock" everywhere becomes stock minus the reserved quantity;
  - the Stock page gets a "Đang giữ" (reserved) column;
  - adjusting stock below the reserved quantity is blocked.
- The customer views the order through a link with a token, without signing in.

This ticket folds the stock reservation into checkout, so reservations have real orders from the start. Privacy policy consent, invoice details and rate limits are in ticket 04.

**Blocked by:** 02 (Cart)

**Status:** resolved

Stock:
- [x] Variants get a column `reserved INTEGER NOT NULL DEFAULT 0`, with checks `reserved >= 0` and `reserved <= on_hand`
- [x] The stock module has reserve and release functions. Both share the locking path with `changeStock`: `FOR UPDATE` locks in id order.
  - Reserve: checks `on_hand - reserved >= quantity` for each line. A shortage on any line reserves nothing and returns per-line errors.
  - Release: decreases `reserved`, writes nothing to the stock ledger.
- [x] "In stock" computed as `on_hand - reserved > 0` everywhere: `inStockIds`, search, in-stock-first sorting, JSON-LD `availability`. Update the published snapshot section ("Public data") in `CODING_STANDARDS.md` to match ADR 0007
- [x] The Stock page and its API have a "Đang giữ" column
- [x] A stock adjustment making the new `on_hand` smaller than `reserved` returns 409, with the list of order codes reserving that variant. Stock receipts are not affected

Orders:
- [x] The order table has:
  - uuid id;
  - an order code from its own sequence, starting at 100000;
  - three statuses (order, payment, fulfillment) per the spec;
  - a snapshot of delivery details;
  - shipping fee, goods subtotal, total due, note;
  - ids of the return/warranty policy versions attached to the products in the order;
  - `customer_id` when the customer is signed in;
  - the lookup token hash;
  - the reservation expiry time.
- [x] The order line table stores a snapshot: variant id, SKU, product name, variant attributes, main image, sale price, quantity
- [x] An append-only order event table, with a trigger blocking updates and deletes. Each event has: order, event kind, actor (staff, customer or system), time, data. This ticket records the "created" event
- [x] A payment gateway interface (create link, query by order code, cancel link), injected into `createApp` like `Storage` and `EmailQueue`. Three implementations:
  - An in-memory fake for tests: records links created and cancelled, returns the status the test sets, can simulate failure when creating a link.
  - A simulated gateway for local use: a web page showing the amount and order code. Its two simulation buttons are left empty; tickets 05 and 06 wire them up.
- [x] `POST /api/checkout` runs in one transaction:
  1. Check each line: product published, variant in the published version, not discontinued, price equal to the price the customer saw, quantity 1–5.
  2. Any wrong line means 409 with per-line `details`, nothing written.
  3. Compute the shipping fee, create the order, reserve the goods. A stock shortage also returns per-line 409.
  4. Create the payment link, valid as long as the reservation.

  The response returns the order code, the lookup token (only in this response), `checkoutUrl` and the expiry time.
- [x] A gateway error when creating the link rolls everything back (no order, no reservation) and returns 502 "Chưa tạo được thanh toán, thử lại" (could not create the payment, try again)
- [x] Without a default shipping fee configured, returns 503, like `quote`
- [x] `GET /api/orders/:code?token=…`: a wrong or missing token is 404, so as not to reveal whether the order exists
- [x] Web, checkout page:
  - choose province and ward, enter street address, name, phone number, email, note;
  - call `quote` on opening and when the province changes;
  - show a note when there are ground-shipping-only items;
  - on 409, show per-line changes and make the customer confirm again.
- [x] Web, order page by token: a countdown of the remaining reservation time. The order display is split into a shared component `OrderView`, so the account page (ticket 11) reuses it
- [x] The checkout page and order page have `noindex`, no SSR of personal data
- [x] `scripts/smoke.ts` checks the checkout page has `noindex`
- [x] HTTP tests:
  - checkout creates the order, reserves goods and returns the link; the Stock page sees the reserved quantity; the product becomes out of stock when reserved equals stock;
  - changed price, discontinued, out of stock, product no longer published all return per-line 409 and write nothing; more than 5 is rejected;
  - a gateway error leaves no order and no reservation;
  - several customers ordering the last unit in parallel: exactly one order is created, the others get 409, `reserved` does not exceed `on_hand`;
  - snapshot: changing price, name, policy after ordering does not change the order; the order stores the right policy version; editing the shipping fee afterwards does not change the order;
  - adjusting stock below the reserved quantity returns 409 with order codes;
  - a wrong token cannot see the order;
  - the order event table cannot be updated or deleted (tried with direct SQL)

**Implementation decisions (2026-11-02):**
- Migration `20261102000300_orders_reservations`:
  - `product_variant.reserved` with check `reserved >= 0 AND reserved <= on_hand`.
  - Enums `order_status`, `payment_status`, `fulfillment_status` per the spec; enum `order_event_actor` (`staff | customer | system`).
  - Table `order` (Prisma model `Order`): `code` INTEGER from sequence `order_code_seq` (starting at 100000; a rollback still consumes a number so codes may skip), `status`, `payment_status`, `fulfillment_status`, `customer_id` (nullable), delivery snapshot (`recipient_name`, `phone` as `0xxxxxxxxx`, lowercase `email`, `province_code/name`, `ward_code/name`, `street_address`), `note`, `subtotal`, `shipping_fee`, `total` (BIGINT VND, check `total = subtotal + shipping_fee`), `lookup_token_hash` (unique, SHA-256 like customer tokens), `reserved_until` (null when there is no deadline any more). Index `(status, reserved_until)` for the expiry job.
  - Table `order_line` (`OrderLine`): `position`, `variant_id`, `sku`, `product_name`, `attributes`, `image` (JSON `StoredImage` + `alt`, null if none), `price` BIGINT, `quantity` (check 1–5).
  - Table `order_policy_version` (`OrderPolicyVersion`, key `(order_id, page_version_id)`, FK to `content_page_version`): the latest version at order time of the policy pages (`kind = policy`) in `snapshot.policyPageIds` of every product in the order. A join table was chosen over a uuid array to get the FK.
  - Table `order_event` (`OrderEvent`): `seq`, `order_id`, `kind` (TEXT), `actor`, `staff_id` (present exactly when the actor is `staff`), `customer_id` (only when the actor is `customer`), `data` JSONB, `created_at`. Trigger `order_event_append_only` blocks UPDATE/DELETE/TRUNCATE.
- Stock module `api/src/stock/stock.ts`:
  - `reserveStock(tx, [{ variantId, quantity }])` returns `{ ok: true }` or `{ ok: false, shortVariantIds }` (the caller throws 409 to roll back); `releaseStock(tx, lines)` decreases `reserved`, writing no ledger entry. Both and `changeStock` share `lockVariants` (`FOR UPDATE` by id). `LockedVariant` gains `reserved`.
  - `releaseStock` has no HTTP caller yet; ticket 06 uses and tests it.
  - `changeStock` blocks any negative change making the new `on_hand` < `reserved`: 409 on `change.path`, `details: { reserved, orderCodes }`. Ticket 08 (handover, kind `sale`) must decrease `reserved` at the same time, so it needs to extend `changeStock` (e.g. a release field in `StockChange`) to get past this check.
  - `ordersHoldingVariant(db, variantId)`: an order reserves goods when `pending_payment`, or `processing` with fulfillment `not_prepared`/`preparing`.
  - `inStockIds` and the in-stock-first ordering in `api/src/catalog/search.ts` use `on_hand - reserved > 0`. JSON-LD `availability` and product cards read `inStock` from the API so they follow automatically.
- Order module `api/src/orders/orders.ts`: `recordOrderEvent(db, orderId, kind, actor, data)` with `OrderEventKind` (only `'created'` for now; later tickets extend the union) and `OrderEventActor` (`{ type: 'staff', staffId } | { type: 'customer', customerId? } | { type: 'system' }`); `findOrderByToken(db, code, token)` (404 "Không tìm thấy đơn hàng", order not found, for an unknown code or a missing or wrong token); `ORDER_VIEW_INCLUDE`, `toPublicOrder(storage, order)`; `orderLookupUrl(siteUrl, code, token)` → `/don-hang/:code?token=…`; `OrderLineImage`.
- Payment gateway `api/src/payments/gateway.ts`: interface `PaymentGateway` (`createLink(PaymentLinkRequest) → { checkoutUrl }`, `getPayment(orderCode) → PaymentInfo { status, amountPaid, transactions[{ reference, amount, paidAt }] }`, `cancelLink(orderCode)`), injected through `AppDeps.payments`.
  - Tests: `createTestApp()` returns `payments` as `InMemoryPaymentGateway` (`created[]`, `cancelled[]`, `payments: Map<orderCode, PaymentInfo>` set by the test, `failCreate = true` to simulate a link creation error).
  - Local/smoke/CI: `paymentGatewayFromEnv(env, siteUrl)` currently always returns `SimulatorPaymentGateway`, so `docker-compose.yml` needs no new variables. Ticket 12 adds PayOS when the keys are present and blocks startup in production.
  - Simulator link: `SIMULATOR_PATH = '/thanh-toan-gia-lap'` with query `orderCode`, `amount`, `expiresAt`, `returnUrl`, `cancelUrl`. The simulated gateway keeps no state; `getPayment` is always `pending` (ticket 05 extends it).
- `POST /api/checkout` (router `checkoutRoutes(deps: AppDeps)`, now taking the whole `AppDeps`): body `CheckoutRequest` (`lines[{ variantId, quantity, price }]`, `address: ShippingAddress`, `note`). One `$transaction` (30 s timeout since the gateway is called inside it):
  - check every line, then reserve the remaining lines, so a 409 returns every change at once;
  - 409 `details: CheckoutConflictDetails = { lines: [{ variantId, change: { kind: 'price', from, to } | { kind: 'discontinued' } | { kind: 'out_of_stock' } }] }`, the same shape as the web's `CartLineChange`;
  - `out_of_stock` means not enough for the chosen quantity, without the remaining count;
  - a ward from the wrong province is 400 on `address.wardCode`;
  - records the `created` event (actor `customer`, `data: { total }`);
  - calls the gateway last with `description` `DH<code>`, `returnUrl` = `cancelUrl` = the lookup link with token, `expiresAt` = `reservedUntil`;
  - a gateway error is 502 `BAD_GATEWAY` (a new error code in `ErrorCode`).

  Response 201 `CheckoutResult { code, token, checkoutUrl, reservedUntil }`. `RESERVATION_MINUTES = 15` in `shared/src/checkout.ts`.
- `GET /api/orders/:code?token=…` (router `publicOrderRoutes`): returns `PublicOrder` (`shared/src/orders.ts`) with `Cache-Control: no-store`. `PublicOrder.policies` is `{ slug, title, version }` of the stored version. Ticket 05 adds `refresh=1` to this route.
- New in shared: `OrderStatus`, `PaymentStatus`, `FulfillmentStatus`, `OrderLineView`, `PublicOrder`, `PhoneNumber`, `ShippingAddress`, `CheckoutLine`, `CheckoutRequest`, `CheckoutLineChange`, `CheckoutConflictDetails`, `CheckoutResult`. `StockItem` gains `reserved`.
- `customer_id` is not yet attached for signed-in customers: `POST /api/checkout` does not read the customer session yet. Ticket 11 (and 04 for policy consent) add optional authentication.
- Web:
  - `/dat-mua`: client-only loading; wards are imported dynamically from `@ecommerce/shared/wards`. Calls `quote` when the cart has loaded, when the cart changes and when the province changes. Per-line changes merge `cartChanges` and the 409 `details`. There is an "Đồng ý giá mới" (accept new prices) button (`useCart().acceptPrices`) and an "Sửa giỏ hàng" (edit cart) link. The checkout button is disabled while changes remain. On success, `useCart().clear()` (new) then go to `checkoutUrl`.
  - `/don-hang/[code]`: reads `token` from the query, client-only loading, `noindex` and `referrer: no-referrer` because the token is in the URL.
  - Component `OrderView` (`web/app/components/OrderView.vue`, prop `order: PublicOrder`): three statuses, the reservation countdown (`data-testid="reservation-remaining"`), order lines, amounts, address, policies. It has an `actions` slot for tickets 06/11 to place the cancel button.
  - `/thanh-toan-gia-lap`: shows the order code and amount from the query, two empty buttons (`data-testid` `simulate-paid`, `simulate-expired`), a back link only when `returnUrl` has the same origin.
  - Status labels in `web/app/utils/orderLabels.ts` (`ORDER_STATUS_LABELS`, `PAYMENT_STATUS_LABELS`, `FULFILLMENT_STATUS_LABELS`, `variantAttributesText`; the cart page reuses this function). The admin Stock page has a "Đang giữ" column.
- Smoke adds `/dat-mua`, `/don-hang/100000?token=sai` and `/thanh-toan-gia-lap?…` (page frame, `noindex`). Checked the SSR of the three pages with `nuxt dev`; the checkout flow was not walked in a browser (ticket 14).
- Tests: `api/test/checkout.test.ts` (16 tests), helper `api/test/support/shop.ts` (`shop()`: a shop with shipping fees, a published product attached to a policy page, `checkout(body)`, `editVariant`).
- Needs owner confirmation: the `returnUrl` sent to the payment gateway contains the lookup token, so PayOS sees the order lookup link. Chosen so a returning customer sees the order right away without signing in.
