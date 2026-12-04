# 07: The voucher, shipping fee and support group

**What to build:**
- The remaining sales and after-sales modules.

**Blocked by:** 02, 03

**Status:** resolved

- [x] Each module (`voucher`, `shipping-fee`, `support`, `return-window`) has every layer per the spec's "Folder structure" section; other modules import only through `index.ts`.
- [x] This group's old code (routes in `routes/`, files in the old domain folders) is deleted; `app.ts`/`modules/index.ts` mount the new modules.
- [x] Every state transition locks the row; audit inside the transaction; error messages, `fields` and audit content unchanged word for word.
- [x] Typecheck, lint, the API suite (CI) and `pnpm smoke` pass without changing tests.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- Same approach as tickets 05 and 06: business files moved as is with git mv (`vouchers/*` to `voucher/voucher.{apply,discount,admin,query}.ts`, `shipping/shipping-fees.ts` to `shipping-fee/shipping-fee.query.ts`, `support/*` to `support/support-{request,return,exchange,warranty,email}.ts`); the HTTP layer is written to the pattern. **Not all queries of the support business files are in the repository yet.**
- `toVoucher` and `VOUCHER_INCLUDE` split into `voucher.mapper.ts`; `loadVoucher` became `VoucherService.get`.
- `quoteVoucher` takes the IP instead of `req`; `CheckoutService` no longer takes `req`.
- `return-window` was rewritten with every layer (it used to live in `support/returns.ts`). Saving the return window now takes an advisory lock like the shipping fee, so the audit `before` matches the version being replaced. `returnWindowSnapshot` stays in the support module.
- Customer-side support: the three paths (account, order lookup link, contact token) share one route and controller, differing in `SupportViewer`. Scope is still checked before the request code, as before.
- `storeSupportImage` and `deleteSupportImageQuietly` take the file and a logger instead of `req`.
- Tests only changed import paths (3 files). The API suite (needs Docker) runs in CI.
