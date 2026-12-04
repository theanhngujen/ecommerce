# 03: Move creating and editing variants into `catalog/variants.ts`

**What to build:**
- Creating and editing variants become module functions that do not take `req`. The rule "which field change needs which permission" lives in the module.

**Blocked by:** —

**Status:** resolved

- [x] `catalog/variants.ts` exports `createVariant(tx, audit, actor, productId, input)` and `updateVariant(tx, audit, actor, productId, variantId, input)`, with `actor: { staffId, canEditCatalog, canEditPrice }`.
- [x] `resolveFields`, `assertVariant` and the variant audit helpers move along if only used here.
- [x] Unchanged:
  - permissions: creating with a price needs `price.edit`; changing fields needs `catalog.edit`; changing the price needs `price.edit`;
  - the rules: no duplicate combinations, at least one variant still on sale, a published product must have a price;
  - a price change goes live through `publishPrice` with the `catalog.product.publish` audit;
  - no change returns the current variant and writes nothing.
- [x] The route builds `actor` from `currentStaff(req)` and `hasPermission`, then calls the module inside `audited()`.
- [x] `products.test.ts`, `product-publishing.test.ts` and the whole API suite pass without changes.

Spec: "Solution" section.

**Implementation decisions (2026-11-25):**
- `catalog/variants.ts` (173 lines) exports `createVariant`, `updateVariant` and the `VariantActor` type. `resolveFields`, `assertVariant` and `skuTaken` move along, not exported. The variant audit helpers stay in `catalog/products.ts`, where they already were. The route shrank from 325 to 169 lines.
- The route builds `actor` with `variantActor(req)`. Permissions are now read once when building it, instead of when needed; `hasPermission` only reads already loaded permissions, so results do not change.
- `pnpm --filter api test`: 84 files, 821 tests green, no test changes. Typecheck, ESLint, Prettier clean.
