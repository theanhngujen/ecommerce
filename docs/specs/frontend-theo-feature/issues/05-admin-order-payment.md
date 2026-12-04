# 05: Admin features `order` and `payment`

**What to build:**
- Move the order and payment pages into `admin/src/features/order/` and `admin/src/features/payment/`.

**Blocked by:** 02

**Status:** resolved

- [x] `order`: `orders/index`, `orders/[code]`; FulfillmentPanel, ExceptionsPanel, CancelPaidForm.
- [x] `payment`: `reconciliation`; ReconciliationPanel, RefundPanel. The order detail page uses RefundPanel through `features/payment/index.ts`.
- [x] API calls through `api.ts`. Fulfillment steps, paid cancellation and refunds still send the right bodies and show the right errors as before.
- [ ] Try: take one order from preparing to delivered, cancel a paid order, reconcile. Ran against a mock API; not yet against the real API, see below.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- ExceptionsPanel already moved to `features/report` in ticket 02 (the overview page uses it), so this ticket does not move it again.
- Every order action (cancel unpaid, cancel paid, fulfillment steps, reconciliation, refunds) returns an `AdminOrder` already parsed in `api.ts`. So the detail page's `setOrder` takes an `AdminOrder` directly, and FulfillmentPanel emits `AdminOrder` instead of `unknown`.
- The order detail page takes ReconciliationPanel and RefundPanel from `features/payment/index.ts` and `voucherValueLabel` from `features/voucher/index.ts`. Order exports `CancelPaidForm` for the support request page (ticket 06).
- `voucherLabels.ts` moved ahead into `features/voucher/` (adding a `formatVnd` import), because orders, vouchers and reports all use it. The voucher pages move in ticket 06.
- The paid cancellation body is typed with shared's `CancelPaidOrderRequest`. Fulfillment step and refund bodies are `Record<string, unknown>`, since each step has its own shape; the API validates as before.
- Checked locally: typecheck, lint, tests green; `vite build` passes. Docker Desktop still off, so ran Chromium (Playwright) against a mock API, 19/19 steps passed. The sample `AdminOrder` data was validated against shared's own schema before use.
  - The order list and the reconciliation page display correctly.
  - Order detail shows the order code, lines, customer and voucher ("10%, tối đa 500.000 ₫").
  - "Bắt đầu chuẩn bị" (start preparing) sends `POST …/prepare`, and the status changes to "Đang chuẩn bị" (preparing).
  - Recording a refund transfer sends `{ bankReference, transferredOn }`, and the refund changes to "Đã hoàn" (refunded).
  - Cancelling a paid order sends `{ cause, refundAmount }`; the form closes and the order is "Đã hủy" (cancelled).
  - Reconciliation block: clicking refund on an "Trả thừa" (overpaid) item sends `POST /api/admin/reconciliation/:id/refund` and shows "Đã tạo khoản hoàn tiền" (refund created).
  - Not yet tried against the real API, nor the deliver, failed delivery and return to stock steps.
