# 02: Cart

**What to build:**
- The customer adds the selected variant to the cart from the product page, sees the item count in the header on every page, changes quantities or removes lines on the cart page.
- The cart lives in localStorage and survives a page reload. The cart page calls `quote` to show current prices and flag lines whose price changed, that are out of stock or discontinued.

**Blocked by:** 01 (Shipping fees by province)

**Status:** resolved

- [x] A web cart composable stores variant id, quantity and the price when added in localStorage. Every read and write is wrapped in try/catch; a broken or unusable localStorage counts as an empty cart
- [x] An "Thêm vào giỏ" (add to cart) button on the product page for the selected variant, disabled when out of stock or discontinued. At most 5 per variant; at 5 the button states the limit clearly
- [x] A cart icon with the item count in the customer layout header. The count renders on the client so it does not mismatch SSR
- [x] The `/gio-hang` page:
  - list of lines, change quantity 1–5, remove a line;
  - calls `quote` and shows per-line changes (new price, out of stock, discontinued);
  - goods subtotal, a button to the checkout page (built in ticket 03);
  - `noindex`, no SSR of cart data.
- [x] `scripts/smoke.ts` checks `/gio-hang` returns 200 and has `noindex`
- [x] Pure cart logic (merging the same variant, blocking over 5, reading broken localStorage) is split into pure functions with tests. The UI is covered by E2E (ticket 14)

**Implementation decisions (2026-11-02):**
- `PublicProduct.variants[]` gains `id` (the variant id in the published version). The cart stores this id. The `product-publishing` test checks `id`.
- Pure logic in `web/app/utils/cart.ts` (auto-imported by Nuxt):
  - type `SavedCartLine` (`variantId`, `quantity`, `price` being the price the customer saw when adding);
  - `readCart(raw)`: uses shared's `CartLines` and checks prices; broken or malformed data returns an empty cart;
  - `addToCart` merges and takes the price just seen; returns `{ ok: false, reason: 'limit' | 'full' }` when the variant already has 5 or the cart already has `MAX_CART_LINES` lines;
  - `setQuantity` clamps to 1–5, `removeLine`, `cartCount`;
  - `cartChanges(lines, quote.lines)` returns `Map<variantId, { kind: 'price', from, to } | { kind: 'discontinued' } | { kind: 'out_of_stock' }>`;
  - `acceptQuotedPrices(lines, quote.lines)` stores current prices as the seen prices.
- Ticket 03 reuses `cartChanges`, `acceptQuotedPrices` and the price in `SavedCartLine` to send "the price the customer saw".
- Test runner: vitest added to `web` (`web/vitest.config.ts`, only `web/test/**/*.test.ts`, no Nuxt environment; `pnpm --filter @ecommerce/web test`). CI runs this step in the `lint` job. Not added to shared since the cart logic belongs to the web.
- Composable `useCart()` (`web/app/composables/useCart.ts`): state `useState('cart')`, localStorage key `cart`. The cart only loads in `onMounted`, so SSR and hydration both see an empty cart and `ready = false`. The `ready` flag disables buttons and hides the count until loading finishes. A cart changed in another tab updates through the `storage` event.
- Product page: the "Thêm vào giỏ" button (`data-testid="add-to-cart"`) is disabled when out of stock (label "Hết hàng", out of stock) or when there are already 5 (label "Đã có 5 cái trong giỏ, tối đa 5 cái", already 5 in the cart, at most 5). The button is also disabled until the cart has loaded. Discontinued variants are not in `variants`, so they need no separate disabling.
- Header: a `/gio-hang` link with a cart icon. The count (`data-testid="cart-count"`) is the total number of items, shown only when the cart has loaded and is non-zero.
- The `/gio-hang` page:
  - calls `quote` without `provinceCode` whenever the cart changes, only taking the result of the last call;
  - each line shows the current price; a line whose price changed shows the old and new price, with one shared "Đồng ý giá mới" (accept new prices) button;
  - shows no shipping fee; has a "mua thêm X để được miễn phí giao" (buy X more for free shipping) hint when there is a threshold, and a note when the cart has ground-shipping-only items;
  - the "Đặt mua" (checkout) button links to `/dat-mua` (ticket 03 builds that page). It is enabled only when no line has a changed price, is discontinued or out of stock. This is the conservative choice per user story 12.
- Variant attributes on the cart page are shown as values joined by " · ", without units, since `QuoteLine` has no attribute schema.
- Smoke additionally checks:
  - `/gio-hang`: 200, `<h1>Giỏ hàng</h1>`, "Đang tải" (loading), `noindex`;
  - the home page has `href="/gio-hang"`;
  - the product page has the add to cart button.
- Checked the SSR of `/gio-hang` with `nuxt dev` (page frame, `noindex`, cart link in the header). The add to cart flow was not tried in a browser; ticket 14 covers it.
- Needs owner confirmation: "Đặt mua" is blocked on the cart page when there are discontinued lines, out of stock lines or price changes not yet accepted. The customer must remove the line or accept the price first.

**Fixes after the whole-branch code review (see `implement-spec/review-fixes.md`):**
- The quote's `inStock` now follows the quantity the customer wants, so the cart page reports a shortage as soon as the quantity is raised. The label became "Không đủ hàng, hãy giảm số lượng hoặc bỏ khỏi giỏ" (not enough stock, reduce the quantity or remove it from the cart); since stock figures are not exposed it does not distinguish sold out from not enough. The decision above to block "Đặt mua" applies to lines without enough stock too.
