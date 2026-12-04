# 06: The order placement and money group

**What to build:**
- Order placement, payments, reconciliation, refunds. The payment gateway moves into `core/adapters/payment/`; replaces ticket 03's temporary adapter.

**Blocked by:** 02, 03

**Status:** resolved

- [x] Each module (`checkout`, `payment`, `reconciliation`, `refund`) has every layer per the spec's "Folder structure" section; other modules import only through `index.ts`.
- [x] This group's old code (routes in `routes/`, files in the old domain folders) is deleted; `app.ts`/`modules/index.ts` mount the new modules.
- [x] Every state transition locks the row; audit inside the transaction; error messages, `fields` and audit content unchanged word for word.
- [x] Typecheck, lint, the API suite (CI) and `pnpm smoke` pass without changing tests.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- The payment gateway (`gateway.ts`, `vnpay.ts`, `gateway-from-env.ts`) moved into `core/adapters/payment/` with git mv; 21 files only changed imports (tests included, paths only).
- Same approach as ticket 05: business files moved as is with git mv into the module (`payment/payment-record.ts`, `payment/payment-link.ts`, `refund/refund-record.ts`, `refund/refund-gateway.ts`, `reconciliation/reconciliation-actions.ts`, `checkout/*` from `placement/*`), keeping function bodies and queries; the HTTP layer (route, controller, service, plus repository and mapper for the reconciliation list) is written to the pattern. **Not all queries of those files are in the repository yet**, for the same reason as ticket 05.
- `executeGatewayRefund` takes `ctx` and `log` instead of `req`.
- The `index.ts` of `payment` and `refund` exports the payment- and refund-writing functions that orders, pre-orders, support and reconciliation call inside their own transactions; leaf files are exported first and the module last (avoiding the circular import bug of ticket 05). The app was loaded from each `index.ts` the tests use.
- Payment gateway routes: the VNPAY route mounts only when a hash secret is present, the simulator route only when running the simulator, as before. Simulated expiry calls `OrderModule.service.expire`.
- Refunds and reconciliation return order detail through `OrderModule.query.loadAdminOrder`, no longer building their own query.
- Quotes (`/checkout/quote`, `/preorders/quote`) move into `CheckoutService`; the service still takes `req` only for `quoteVoucher` (per-IP rate limit) until the `voucher` module moves (ticket 07).
- The `payments/` and `placement/` folders are gone. The API suite (needs Docker) runs in CI.
