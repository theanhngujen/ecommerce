# 07: Voucher E2E and a local sample code

**What to build:**
- Check the whole voucher flow on the real app with Playwright, and give people running locally a ready code to try.

**Blocked by:** 04, 05, 06

**Status:** resolved

- [x] In-stock E2E: staff create a code in the admin → the customer adds goods to the cart, applies the code on the checkout page, sees the discount and new total → simulated payment → the order page shows the discount → the admin sees the order on the voucher detail and can filter by code
- [ ] Pre-order E2E: the customer applies a code on the pre-order page, checks the deposit and remaining balance after discount → simulated deposit payment → the order page shows the discount (partly done: up to the simulated gateway with the right deposit, without paying it; see Implementation decisions)
- [ ] E2E for a code that becomes invalid at confirmation: staff disable the code after the customer applied it → on confirmation the customer sees the dialog → "Đặt không dùng mã" (order without the code) creates an order with no discount (partly done: the dialog is checked, the button is not clicked; see Implementation decisions)
- [x] `scripts/demo-seed.ts`: when run locally, creates the code `DEMO10` (10% off, at most 500,000, both sale types, expiring after one year). Not created when seeding a deployment
- [x] Document how to use the sample code in `docs/agents/local-walkthrough.md`

Spec: "Testing Decisions" (E2E), "Web" (`demo-seed`) sections.

**Implementation decisions (2026-11-17):**
- `e2e/tests/voucher.spec.ts`, two tests:
  1. In-stock: the owner creates a code through the `/admin/vouchers/new` form. The customer applies another code (created through the API), which is disabled before the customer confirms; checkout gets a 409 and shows the choice dialog (checking the reason, the total without the code, and the "Đặt không dùng mã" button). The customer clicks "Quay lại" (go back), applies the owner's code, checks out, the simulated gateway asks for exactly the total after discount, payment is simulated. Checks the order page (voucher line, total), order detail through the admin API, the voucher's order list (API and voucher detail page), the "Lọc ở danh sách đơn" (filter in order list) link, and the discount line on admin order detail.
  2. Pre-order: AM90-TRANG-41 is set out of stock, the old campaign is closed, a new one opened through the API. The customer applies a code on the pre-order page, checking the discount line, deposit and remaining balance after discount; the gateway asks for exactly the deposit after discount; the order is checked through the API. **The deposit is not paid**, because a deposit-paid order cannot be cancelled (M6) and would block `preorder.spec` from rerunning on the same stack; the order awaiting deposit expires by itself, and the test closes the campaign at the end.
- **Deviation from the ticket:** the "Đặt không dùng mã" button is only checked to be shown, not clicked. Each IP may check out only 5 times per hour (counting 409s), and the two existing specs already use 2; this spec uses 3 (the 409, checkout, pre-order), exactly 5. Clicking that button would make 6. This branch already has API tests in ticket 03 (a disabled code gives 409, ordering again without the code creates the order).
- `e2e/playwright.config.ts`: comment fixed. One E2E run now checks out exactly 5 times, so rerunning on the same stack means waiting an hour or rebuilding the stack (previously about 4 runs per hour).
- `scripts/demo-seed.ts`: `ensureDemoVoucher` creates `DEMO10` (10%, at most 500,000, both sale types, 5 uses per customer, expiring after one year), only when run locally (`LOCAL`), even when the DB already has demo data; skipped if the code exists. Uses per customer is 5 so local testers can reuse it. The script has not actually been run (it needs the default compose stack); lint and typecheck passed.
- `docs/agents/local-walkthrough.md`: added a line about `DEMO10`.
- Ran: `pnpm smoke --keep` passed, then `E2E_CHANNEL=msedge pnpm e2e` passed all 5 tests (dashboard, pre-order, purchase, the two voucher tests).
