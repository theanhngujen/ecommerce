# 11: Playwright E2E for the pre-order flow

**What to build:**
- A Playwright scenario running on the `pnpm smoke --keep` stack with the simulated gateway, going through a pre-order's whole lifecycle in the real UI.

**Blocked by:** 10

**Status:** resolved

- [x] Scenario: staff open a campaign for an out-of-stock variant → the customer sees "Đặt trước" (pre-order), orders 2 units, simulated deposit payment → the warehouse records a stock receipt of 1 unit (preview says 1 held), then 2 more (1 held, 1 surplus becomes in-stock goods) → the customer pays the remaining balance → the warehouse packs, hands over, delivered
- [x] At each step check: on hand, reserved, the stock ledger, the order's three statuses, and the variant availability the customer sees
- [x] Runs in CI along with the M3 E2E

Spec: "Testing Decisions" section.

**Implementation decisions (2026-11-16):**
- `e2e/tests/preorder.spec.ts` uses the seed variant `AM90-TRANG-41` (out of stock, 3,200,000). Scenario:
  1. the owner signs in through the admin form and opens a campaign at `/admin/preorders/new` (30% deposit, delivery 10–20/12/2026, 5 allocations);
  2. the customer sees "Đặt trước" with the deposit on the product page, orders 2 pairs at `/dat-truoc/…` (money table: deposit, remaining), pays the deposit through the simulated gateway;
  3. the warehouse records a receipt of 1 pair (preview "1 cho 1 đơn · 0 thành hàng sẵn", 1 for 1 order · 0 to stock), then 2 pairs (preview "1 cho 1 đơn (1 đơn về đủ) · 1 thành hàng sẵn", 1 for 1 order (1 order complete) · 1 to stock);
  4. the customer pays the remaining balance with the button on the order page;
  5. the warehouse packs, hands over, marks delivered.
  After each step, the test checks on hand and reserved, the stock ledger (receipt, then sale −2), the order's three statuses and transactions by purpose, and the variant availability the customer sees (`out_of_stock` → `preorder` → `in_stock`).
- Rerunnable on the same stack: at the start and end of the scenario, `resetVariant` closes the product's open campaigns and counts the variant back to out of stock. If the stack still has a deposit-paid pre-order from a run stopped midway (M4 cannot cancel such an order), the test stops immediately and says to rebuild the stack, since received goods would go to that order first.
- The product page is cached by URL for up to 60 seconds (ADR 0006), and smoke had already opened `?sku=AM90-TRANG-41` while the variant was out of stock. The cached HTML still has the "Thêm vào giỏ" (add to cart) button; the browser rerenders the right pre-order content, but the attributes (`data-testid`) are still those of the old HTML. The test adds `&e2e=<runId>` to the URL to read a page rendered after the campaign opened. Real customers may also see old content for up to 60 seconds, as ADR 0006 accepted.
- `e2e/support/global-setup.ts` also creates and publishes the pre-order policy page. The stock receipt form's SKU field gains `aria-label="SKU"` so the test selects by label instead of `data-testid`.
- Local results (the `pnpm smoke --keep` stack, Edge through `E2E_CHANNEL=msedge`): smoke passes, all three E2E scenarios pass (dashboard, M3 purchase, pre-order), and the pre-order scenario passes again on a second run on the same stack. CI runs `pnpm e2e` after smoke as in M3, so it picks up the new scenario.
