# 01: The discount function

**What to build:**
- A pure module (no DB, no HTTP) that takes the order lines, the voucher and its loaded scope, and returns the order's discount and each line's discount, or the reason the voucher does not apply because of the subtotal or the products. Tickets 03 and 04 call this module; quotes and order creation share one function, so they never compute differently.

**Blocked by:** none

**Status:** resolved

- [x] Input: the lines (variant id, brand, category with its chain of ancestors, price, quantity), the voucher (kind `fixed`/`percent`, value, maximum discount, minimum order, list of brands, list of categories). Output: `{ discount, lines: [{ variantId, discount }] }` or `{ reason: 'not_applicable' | 'below_minimum', shortfall? }`
- [x] A line is in scope when its brand is in the list (if any) **and** its category is in the list or a descendant of one (if any). Both lists empty means everything
- [x] Steps in the exact order of the spec's "Computing the discount" section: in-scope subtotal → minimum order → discount (`percent` rounded down to 1,000 VND, then the min with the maximum discount) → the 50% cap on the in-scope subtotal (rounded down to 1,000) → split across lines proportionally, rounded down to the dong, the remainder on the line with the largest amount (ties go to the first line)
- [x] Every amount is a `bigint` in VND, like the existing `subtotal` column
- [x] Unit tests (Vitest, no DB needed): `fixed`, `percent`; rounding; the maximum; the 50% cap including a `fixed` above the cap; the minimum order counts only the in-scope subtotal; scope by brand, by a parent category when the line is in a grandchild category, and both at once; no line in scope; line discounts always sum to the order's discount (plus some randomly generated cases); out-of-scope lines have a discount of 0

Spec: "Computing the discount" section.

**Implementation decisions (2026-11-16):**
- `api/src/vouchers/discount.ts`: `computeDiscount(lines, rule)` and `inScope(line, rule)`. `DiscountRule` is a union by `kind` (`fixed` has `amount`; `percent` has `percent` and `maxDiscount`), plus the minimum order and the two scope lists. The result is `{ ok: true, discount, lines }` or `{ ok: false, reason }`; `below_minimum` carries `shortfall`.
- Callers pass `categoryPath` holding the product's category and every ancestor; the module does not read the category tree. Validity period, disabled state, sale type and redemptions are checked by the caller (ticket 03).
- The returned `lines` covers every line in input order; out-of-scope lines have a discount of 0. Each variant is assumed to appear once, as in the cart.
- The discount can be 0 when a very small rate meets a small subtotal (under 1,000 after rounding); it still counts as applicable, since the `discount >= 0` check allows it.
- The test `api/test/voucher-discount.test.ts` calls the function directly (an exception to CODING_STANDARDS, with a comment at the top of the file); it still runs through the api globalSetup, so it needs Docker. It includes 500 random rounds with a fixed seed, checking that lines sum to the discount and no line is negative.
