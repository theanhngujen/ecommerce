# /implement-spec M3 progress: agent work done, updated 2026-11-12

Integration branch: `spec/m3-mua-hang`. Notes for subagents: `implement-spec-notes.md`. Fixes after code review: `review-fixes.md`.

## Done
- Tickets 01–15 merged and resolved.
- Whole-branch code review (Standards + Spec) ran; the fixes are merged (`d571fc0`).
- Gateway changed PayOS → ZaloPay (ADR 0009, ticket 17), then ZaloPay → VNPAY (ADR 0010, ticket 18, 2026-11-11), because the ZaloPay sandbox needs test accounts issued by hand by ZaloPay. The user only uses the sandbox; `VNPAY_ENV` defaults to `sandbox`.
- Ticket 16 (VNPAY sandbox trial) done 2026-11-12: paid with the NCB test card, recorded through the return page (sandbox `querydr` fails with `99`, see ticket 16). Every M3 ticket is now resolved.
- CI on GitHub ran for the first time (2026-11-10): all 5 jobs green.
- All agent worktrees and the merged `ticket/m3-*`, `fix/m3-review` branches have been deleted.

## Remaining
1. Ticket 13 still has the "watch a real CI run" box unticked (CI was green 2026-11-10).
2. Items needing owner confirmation: the spec's "Further Notes" and each ticket's "Needs owner confirmation" section.
3. Real-money trial through VNPAY: before opening for sale, outside M3 (merchant contract, production URL, fees, payouts to TPBank; ask VNPAY about the `querydr` error; test IPN through a tunnel).
4. Merge `ticket/m3-18-vnpay` into `spec/m3-mua-hang`, push, run CI.
