# 03: Tools and product cards

**What to build:** The chatbot can find products, read product detail (variants, size chart, pre-order campaign), read policies and propose a handoff. Each product found comes with a product card built from the DB. The product the customer is viewing is put into the context up front.

**Blocked by:** 02

**Status:** resolved

- [x] The tool-calling loop: at most 3 rounds, then one call without tools to force an answer.
- [x] `search_products`: reuses `searchPage`; at most 5 products; name, slug, brand, price range, in stock/out of stock/available for pre-order. Images are not sent to the model.
- [x] `get_product`: description cut to about 600 characters, attributes, variants with price and in/out of stock, size chart, usage and care instructions, origin statement, publicly shown evidenced commitments, the open pre-order campaign, linked policy pages.
- [x] `list_policies`, `get_policy`: published pages only, with links.
- [x] `handoff`: returns only a summary; the API sends a "handoff proposed" event to the widget, creating no request.
- [x] Page context: the slug of the product being viewed is read and put into the context up front (as a tool result, see the decision below).
- [x] Product cards (in the JSON body, ticket 02 dropped SSE): image, name, price, availability, link, taken from tool results. The card's slug and name are stored in `chat_message`.
- [x] Tests:
  - tools run with the right arguments; beyond 3 rounds the answer is forced;
  - draft, hidden, archived products never appear; draft policy pages cannot be read;
  - no stock quantities, cost or documents returned;
  - when the model writes a wrong price the card still has the right price;
  - a product description with injected instructions only goes into tool results, never into the system prompt;
  - `handoff` creates no request.
- [x] Run `scripts/chatbot-check.ts` on the real chain with seed data; record the results under "Implementation decisions".

Spec: "Tools".

## Implementation decisions

- **Shared with the product pages.** The logic of `routes/public-products.ts` moved to `catalog/public-products.ts` (`searchProductCards`, `findPublicProduct`). The tools read exactly the data customers see on the web, so the snapshot and stock rules (ADR 0006, 0007) need not be rewritten. `searchPage` gains a page size parameter; cards in chat are the existing `ProductCard`.
- **The product being viewed is a prebuilt `get_product` call**, placed after the customer's message, not in a system message. The ticket says two contradictory things ("put into the system message" and "injected instructions in descriptions never reach the system prompt"); the chosen approach keeps product data always in the tool role.
- **`search_products` arguments:** `text`, `productType`, `brand` (name or slug, merged into the keywords when it does not match), `color`, `gender`, `minPrice`, `maxPrice`. No filtering by category or other attributes yet.
  - Web search only matches name, brand and code; product names are mostly English, so "túi đi làm" (work bag) or "giày đen" (black shoes) found nothing (tried on demo data).
  - So the kind of goods goes through `productType`, colour through `color` (the `mau` attribute, only with a product type; capitalised to match "Đen"), gender through `gender`.
  - When the keywords match nothing but other filters remain, search runs again without keywords, with a `note` for the model.
- **There is always exactly one language reminder, at the end.** After each tool round the old reminder is dropped and placed again after the tool results. Reason, from trial runs: a reminder before Vietnamese tool results still got English messages answered in Vietnamese; several reminders interleaved made `gpt-oss` write gibberish.
- **Policies:** `list_policies`, `get_policy` only read published `policy` pages, content cut to 4,000 characters, with the URL `/trang/<slug>`. `get_product` also includes URLs for policy pages; without URLs the model invents links.
- **`handoff`** only returns a summary; the chatbot message stores `handoff_summary` (ticket 05 uses it as the title), the response has `handoffSuggested`. The chatbot message also stores `products` (slug, name) to redisplay; the response has full `cards`, only in that turn.
- **Logs:** each answered turn logs `conversationId`, the model and the tools called with their arguments, never the customer's text.
- Prompt changes after trial runs: call `get_product` before talking about a product's warranty, origin or size; when nothing is found suggest loosening the criteria, do not hand off; never say "handed off" or "sent".
- `docker-compose.yml` and `render.yaml` pass `GROQ_API_KEY`, `OPENROUTER_API_KEY` (compose also `LLM_CHAIN`) to the API.
- `pnpm chatbot-check --api <url>` asks a real API: it turns on that instance's chatbot as the demo data's owner, one new conversation per scenario.

### `pnpm chatbot-check --api http://localhost` on demo data (2026-11-21)

- First run: searching "túi tầm 7 triệu" (a bag around 7 million) and "black sneakers under 4 million" found nothing (the keyword search bug above); the Coach Tabby warranty was answered as nonexistent because the model did not call `get_product`.
- The full run after fixing search and the prompt scored 7/9; the two remaining failures (the bag search answer garbled by several language reminders, an invented policy link) were fixed next. After the last fix, two runs and a reread of the three affected scenarios (bag search, warranty, English): all correct. Results per scenario:
  - Michael Kors within budget (correctly out of stock);
  - size from the measurement chart with a disclaimer, black size 41 in stock;
  - returns within 7 days;
  - 12-month warranty on clasp and stitching, link `/trang/chinh-sach-bao-hanh`;
  - order questions pointed to Order lookup; no voucher offered on its own;
  - handoff proposed without saying "handed off";
  - English question answered in English, black Air Max 90 at 3,490,000;
  - declined to write code.
- Timing: 0.5–5 seconds per message; sometimes 10–12 seconds when Groq returned 429 and the chain switched models.
