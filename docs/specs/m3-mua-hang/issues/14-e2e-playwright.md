# 14: Purchase E2E with Playwright

**What to build:**
- One E2E flow running in a real browser, on the `pnpm smoke --keep` stack, with the simulated gateway:
  1. The customer adds to the cart and checks out.
  2. Simulate payment.
  3. Warehouse staff prepare, hand over, mark delivered.

  At each step, check stock, the reserved quantity, the stock ledger and the order status.
- The flow runs in CI, replacing the "admin smoke" item noted in M0–M1 ticket 15.

**Blocked by:** 09 (Delivered, delivery failed and delivery emails), 13 (CI on GitHub Actions)

**Status:** resolved

- [x] Install Playwright in a suitable workspace, Chromium only. The command `pnpm e2e` runs against a built stack
- [x] Write the purchase scenario above. Selectors by role or label (labels were tied to inputs in the retro round); `data-testid` only when there is no other way
- [x] Add the small admin scenario from the retro: signing in as `warehouse`, the dashboard shows no catalogue shortcut (deviation, see below)
- [x] An E2E job in `ci.yml`, running after smoke; keep the trace on failure
- [x] Green locally

**Implementation decisions (2026-11-02):**
- New workspace `e2e/` (`@ecommerce/e2e`, added to `pnpm-workspace.yaml`), `@playwright/test` 1.64.1 (pinned exactly), one project `chromium`. Root `pnpm e2e` = `pnpm --filter @ecommerce/e2e e2e`; `pnpm typecheck` includes `e2e`. `E2E_BASE_URL` defaults to `http://localhost:8081` (the smoke stack). `E2E_CHANNEL=msedge` uses the Edge already on the machine instead of a downloaded Chromium; this machine runs locally with Edge and has not downloaded Chromium. CI installs `playwright install --with-deps chromium`.
- `workers: 1`, no retries, `trace: retain-on-failure`, screenshot on failure. `test-results/`, `playwright-report/` go into `.gitignore` and the eslint ignore.
- `e2e/support/global-setup.ts` adds data that the smoke seed lacks, rerunnable: `PUT /api/admin/shipping-fees` (default 50,000, province 79 at 30,000); the `chinh-sach-bao-mat` page (`policy`) created and published if missing; staff member `kho-e2e@example.com` with role `warehouse` through the staff API; a stock count raising `AM90-DEN-40` again when none is sellable. The owner signs in to the API once (`X-Client: mobile`), the token passed to tests through the environment variable `E2E_OWNER_ACCESS_TOKEN`, since sign-in is limited to 10 times per email per 15 minutes.
- `tests/purchase.spec.ts`: a guest (a fresh email and phone number each run) adds `AM90-DEN-40` to the cart, checks out in province 79 (checking shipping fee and total), goes to the simulated gateway (checking the amount), "Giả lập đã thanh toán" (simulate paid), back to the order page. Warehouse staff sign in through the form in a separate context: "Bắt đầu chuẩn bị" (start preparing), handover (carrier, tracking number), "Đã giao" (delivered). The customer reopens the order and sees it completed with the tracking number. After each step, checks through the admin API: the order's three statuses, `onHand`/`reserved`, the variant's ledger line count. Handover checks a `sale` line `-1` with `orderCode` and `onHandAfter`; payment checks one `simulator`-source transaction. Stock and ledger are checked as differences from the start, so reruns on the same stack work.
- Selectors by role or label. `data-testid` only for values inside `<dl>` (order status, shipping fee, total, simulated amount, tracking number, the admin handover block) and the `dashboard-to-pick` card. The province and ward fields are selected with `select[name=province]`, `select[name=ward]`.
- **Deviation from the ticket (admin scenario):** warehouse having `catalog.edit` is intentional (the user decided: the warehouse may edit products and categories), so the dashboard **does** have the "Cây Danh mục" (category tree) shortcut. `tests/admin-dashboard.spec.ts` checks what the retro wanted to keep, shortcuts following permissions: the warehouse sees exactly the three shortcuts Products, Brands, Category tree; does not see "Soạn Chính sách" (write policies, `content.edit`) nor the audit block (`audit.view`); sees the "Đơn chờ soạn" (orders awaiting picking) card. The owner part "edit, save variants, publish" of the M0–M1 admin smoke item is not done here.
- CI: job `e2e` (`needs: smoke`) on its own machine: `pnpm install`, install Chromium, `pnpm smoke --keep`, `pnpm e2e`; on failure uploads `e2e/test-results/` (trace) and `e2e/playwright-report/` as artifact `playwright-trace`, kept 7 days. The stack is rebuilt instead of merging into the smoke job, so a red smoke skips E2E and failures stay separate.
- `CODING_STANDARDS.md` "Tests" section adds the E2E conventions (selectors; building data and checking results through the admin API).
- Green locally on a freshly built stack (Edge); 4 consecutive reruns on the same stack stay green. The limit of 5 checkouts per IP per hour allows about 4 runs per hour on one stack. No run on GitHub seen yet.
- Accessibility findings (not fixed): the label wrapping `<select>` on `/dat-mua` takes in the option text, so `getByLabel('Tỉnh/thành')` also matches the ward field (option "Chọn tỉnh/thành trước", choose a province first); the accessible name of the cart link is "Giỏ hàng , 1 món" (an extra space before the comma). No functional bugs seen in the flow.
