# 11: Orders in the customer account

**What to build:**
- Signed-in customers see their purchase history and each order's detail on the account page.
- Guest orders with the same email attach to the account by themselves after the customer verifies their email.
- The checkout form prefills the address the customer used last time.

**Blocked by:** 03 (Checkout and reservation)

**Status:** resolved

- [x] A signed-in customer's checkout attaches `customer_id` to the order, and the last address on the customer is overwritten (only one copy, only when the checkout succeeds)
- [x] A successful email verification attaches orders without a `customer_id` and with the same email (compared in lowercase) to that customer, in the same transaction. An unverified email attaches nothing
- [x] `GET /api/account/orders` (paged) and `GET /api/account/orders/:code`. Someone else's order returns 404
- [x] An API returns the last address for the checkout page, and the checkout page prefills it when present
- [x] Web: a "Đơn hàng của tôi" (my orders) section on the account page; the detail page reuses `OrderView`. If ticket 06 is done, attach the cancel button calling `POST /api/account/orders/:code/cancel` (06 was not merged when this ticket finished: see the decisions below)
- [x] HTTP tests:
  - a signed-in customer's order shows in the history;
  - guest orders attach to the account only after email verification;
  - someone else's orders are not visible;
  - the last address is returned, and is updated after a new order

**Implementation decisions (2026-11-02):**
- Migration `20261102001100_customer_last_address`: column `customer.last_shipping_address` JSONB (Prisma `Customer.lastShippingAddress`), shaped as `ShippingAddress` (`recipientName`, `phone`, `email`, `provinceCode`, `wardCode`, `streetAddress`; province/ward names are not stored since they derive from the codes). `POST /api/checkout` overwrites this column in the checkout transaction when the customer is signed in, so a failed checkout (409, 429, gateway error…) keeps the old address.
- `GET /api/account/shipping-address` (in `accountRoutes`) returns `LastShippingAddress` `{ address: ShippingAddress | null }` (`shared/src/checkout.ts`), `Cache-Control: no-store`. Invalid stored JSON counts as `null`.
- New router `accountOrderRoutes({ prisma, storage })` in `api/src/routes/account-orders.ts`, mounted with `api.use('/account/orders', requireAuth(secret, 'customer'), …)` in `app.ts` (before `/account`):
  - `GET /api/account/orders`: query `AccountOrderQuery` (`page`, `pageSize` default 20, at most 100), returns `AccountOrderPage` = `pageOf(AccountOrderSummary)` (`code`, `status`, `paymentStatus`, `fulfillmentStatus`, `createdAt`, `total`, `itemCount` = total quantity), newest first (by `code` descending).
  - `GET /api/account/orders/:code`: `PublicOrder` through `findCustomerOrder(db, code, customerId)` (`api/src/orders/orders.ts`); an unknown code or someone else's order are both 404 "Không tìm thấy đơn hàng" (order not found).
  - Both `Cache-Control: no-store`.
  - Ticket 06 also creates `api/src/routes/account-orders.ts` (the cancel route): when merging, combine all three routes in one router; the cancel route can reuse `findCustomerOrder`.
- Attaching guest orders: `verifyEmail` (`api/src/customers/email-verification.ts`), in the transaction that uses the token, `order.updateMany({ customerId: null, email: customer.email })`. Emails on orders and customers are both stored lowercase. Attaching only happens at verification: a guest order placed with that email after verification does not attach by itself (sign in when ordering). No order event is recorded for attaching, since the order status does not change.
- Web:
  - `pages/tai-khoan.vue` became `pages/tai-khoan/index.vue`; added component `AccountOrders` (the "Đơn hàng của tôi" section, previous/next paging, `data-testid` `account-order`, `account-orders-empty`).
  - Detail page `/tai-khoan/don-hang/[code]`: loads on the client through `accountFetch`, goes to `/dang-nhap` when not signed in, uses `OrderView`, `noindex`. Smoke adds this page's frame.
  - `OrderView` shows a "Xuất hóa đơn công ty" (company invoice) block (`data-testid="order-invoice"`) when `order.invoice` is not `null`; also on the order page by token.
  - `/dat-mua`: a signed-in customer calls `/api/account/shipping-address` and prefills, only when the customer has not typed anything into the form yet; the ward is filled after `nextTick` since the province watcher clears the ward.
- **Cancel button (attached by the merger when merging ticket 06):** `POST /api/account/orders/:code/cancel` merged into `accountOrderRoutes` (`api/src/routes/account-orders.ts`), using `findCustomerOrder`; `account-order-cancel.ts` dropped. The `/tai-khoan/don-hang/[code].vue` page uses `OrderView`'s existing cancel button (prop `cancellable`, event `cancel`, like the order page by token) instead of the `actions` slot, calls the route through `session.accountFetch`, then reloads the order (even on error, to see the new status).
- `checkout-guards.test.ts`: the signed-in customer test now checks the order is attached to the account through `GET /api/account/orders/:code` instead of prisma.
- Tests: `api/test/account-orders.test.ts` (5 tests). The new pages have not been viewed in a browser (ticket 14).
- Needs owner confirmation: guest orders with the same email are attached to the account as soon as the email is verified, without asking the customer first; guest orders placed after verification do not attach by themselves.
