# 01: Move voucher writes into `vouchers/voucher-admin.ts`

**What to build:**
- Creating, editing and disabling vouchers become module functions. The `admin-vouchers.ts` route keeps only the HTTP part.

**Blocked by:** —

**Status:** resolved

- [x] `vouchers/voucher-admin.ts` exports `createVoucher(tx, audit, staffId, input)` (returns the id), `updateVoucher(tx, audit, id, input)` and `disableVoucher(tx, audit, id)`.
- [x] `checkScope`, `normalize`, `columns` and `draftOf` move along, not exported unless the route needs them.
- [x] Locking the voucher row, the edit rules once there are redemptions, total uses not below the number used, rechecking `VoucherDraft`: unchanged. No change means no audit record, unchanged.
- [x] The route keeps parsing, `requirePermission`, `audited(...)` calling the module, and `loadVoucher` for the response. The GETs are unchanged.
- [x] `vouchers-admin.test.ts`, `checkout-voucher.test.ts` and the whole API suite pass without changes.

Spec: "Solution" section.

**Implementation decisions (2026-11-25):**
- `vouchers/voucher-admin.ts` (208 lines) exports `createVoucher`, `updateVoucher` and `disableVoucher`; the helpers are not exported. `updateVoucher` takes the parsed input and calls `normalize` itself. The route shrank from 291 to 120 lines.
- Input uses the parsed type (`z.output`); the `normalize` helper was previously typed as `z.input`, now corrected.
- `pnpm --filter api test`: 84 files, 821 tests green, no test changes. Typecheck, ESLint, Prettier clean.
