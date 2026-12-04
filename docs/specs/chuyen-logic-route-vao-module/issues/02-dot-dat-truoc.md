# 02: Move opening, editing and closing pre-order campaigns into `preorders/campaign-admin.ts`

**What to build:**
- Opening, editing and closing pre-order campaigns become module functions. The `admin-preorder-campaigns.ts` route keeps only the HTTP part.

**Blocked by:** —

**Status:** resolved

- [x] `preorders/campaign-admin.ts` exports:
  - `openCampaign(tx, audit, staffId, input, now)`, returning the id;
  - `updateCampaign(tx, audit, mail, staffId, id, input, now)`;
  - `closeCampaign(tx, audit, id)`.
- [x] `checkNewVariants` and `mustBeFuture` move along.
- [x] Unchanged:
  - lock order: the product when opening; the campaign then its allocation rows by `variant_id` when editing;
  - the rules once there are orders;
  - notifying customers when the delivery window changes (`notifyDeliveryChange`) and `notifiedOrders` in the audit;
  - no change means no audit record.
- [x] The route keeps parsing, `requirePermission`, `audited(...)` calling the module, and `loadCampaign` for the response. The GETs and `cancel-unsupplied` are unchanged.
- [x] `preorder-campaigns.test.ts`, `preorder-admin.test.ts`, `preorder-delivery.test.ts` and the whole API suite pass without changes.

Spec: "Solution" section.

**Implementation decisions (2026-11-25):**
- `preorders/campaign-admin.ts` (240 lines) exports `openCampaign`, `updateCampaign` and `closeCampaign`. `conflict`, `notFound`, `checkNewVariants` and `mustBeFuture` move along, not exported. Function bodies moved verbatim; `currentStaff(req).id` is replaced by the `staffId` parameter. The route shrank from 380 to 171 lines.
- `mustBeFuture` when opening a campaign now runs inside the transaction instead of just before it; it still throws before any write, so the response is unchanged.
- The route uses the `CustomerMail` type instead of a locally declared `{ emails, siteUrl }` type (same shape).
- `pnpm --filter api test`: 84 files, 821 tests green, no test changes. Typecheck, ESLint, Prettier clean.
