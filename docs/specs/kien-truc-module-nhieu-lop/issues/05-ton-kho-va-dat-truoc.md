# 05: The stock and pre-order group

**What to build:**
- Stock, stock receipts, pre-order campaigns. `stock` replaces ticket 03's temporary adapter.

**Blocked by:** 02, 03

**Status:** resolved

- [x] Each module (`stock`, `stock-receipt`, `preorder-campaign`) has every layer per the spec's "Folder structure" section; other modules import only through `index.ts`.
- [x] This group's old code (routes in `routes/`, files in the old domain folders) is deleted; `app.ts`/`modules/index.ts` mount the new modules.
- [x] Every state transition locks the row; audit inside the transaction; error messages, `fields` and audit content unchanged word for word.
- [x] Typecheck, lint, the API suite (CI) and `pnpm smoke` pass without changing tests.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- `stock` and `stock-receipt` in one commit (0cb23c2): the `/stock` router has a shared guard and must mount after `/stock/receipts`, as in the old order.
- `stock`: the stock ledger part (`reserve`, `release`, `change`, `inStockIds`, `enoughStockIds`, `ordersHoldingVariant`) is `StockLedger` (`stock.ledger.ts`), stateless; `StockService` handles the stock screen and adjustments. Old code not yet moved uses a `stockLedger` instance exported from `index.ts`; the stock port of `order`, `product` and `product-import` is now `IStockLedger`. `changeStock` is still exported as a function for `stock.test.ts` (the test calls the ledger directly, under the CODING_STANDARDS exception); the test only changed its import.
- `stock-receipt`: allocating arriving goods to pre-orders goes through a port, now wired to `preorderApi`.
- `preorder-campaign` (0e1699f): 8 files of `preorders/*` moved as is with git mv into the module (`preorder-arrival.ts`, `preorder-check.ts`, `preorder-deadline.ts`, `preorder-delivery.ts`, `preorder-remainder.ts`, `preorder-unsupplied.ts`, `preorder-campaign.admin.ts`, `preorder-campaign.query.ts`), keeping function bodies and queries in those files; the HTTP layer (route, controller, service, repository, mapper) is written to the pattern. **Not all queries of the 8 files are in the repository yet**: those functions take other modules' `tx` (receipts, paid cancellation, jobs), and splitting further makes a large diff without adding any lock or invariant; do it when they need changing.
- `IPreorderApi` gathers what other modules use; `index.ts` also exports `checkPreorder`, `processRemainderDeadlines`, `usedAllocations` for old code and job tests (tests only changed imports).
- `routes/preorders.ts` (customer pre-orders) is left for ticket 06, with the order placement flow.
- Circular import bug (d10084c): `order.module` loads `preorder-campaign`, whose files read `order` constants at load time. `order/index.ts` exports leaf files first and `order.module.ts` last (ES modules evaluate re-exports in order). Checked by loading the app from each `index.ts` the tests use.
- The `stock/` and `preorders/` folders are gone. The API suite (needs Docker) runs in CI.
