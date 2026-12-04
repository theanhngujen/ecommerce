# 04: The chat widget on the customer web

**What to build:** A floating chat button on every customer page except checkout and payment. It opens a chat panel with the privacy line, text appearing as it streams, product cards, a "Gặp nhân viên" (talk to staff) button. When the chatbot cannot answer, the panel says so clearly and still allows sending a request. Widget failures never affect the page.

**Blocked by:** 03

**Status:** resolved

- [x] The component loads after the page (lazy); absent on checkout and payment pages.
- [x] Phones: full screen; desktop: a panel in the bottom corner.
- [x] The privacy line with a link to the privacy policy.
- [x] The conversation id kept in `localStorage` (wrapped in try/catch); messages reloaded on open; a "Bắt đầu lại" (start over) button.
- [x] The product page sends the viewed slug with each message.
- [x] Product cards with image, name, price, availability, link. (No streamed text: the API returns JSON since ticket 02; shows "Đang trả lời…", answering….)
- [x] Off / exhausted / failed states: a matching message with a request button and a link to the policy pages.
- [x] The "Gặp nhân viên" button always shows; on a "handoff proposed" event the button is highlighted. The handoff form is built in ticket 05; this ticket only opens an empty form or points to the contact page.
- [x] Draft the chatbot paragraph for the privacy policy, written in the ticket's Comments section for the business owner to approve.
- [ ] Component tests (vitest): not possible, the web's vitest only runs pure logic and does not build Nuxt. Replaced by pure logic tests (`web/test/chat.test.ts`), a manual run on the local stack with Playwright (below), and E2E in ticket 08.

Spec: "Web".

## Implementation decisions

- **Mounted in the customer layout** (`layouts/default.vue`) inside `<ClientOnly>` as `LazyChatWidget`: the server-rendered HTML is unchanged (smoke needs no change), the component loads after the page and its failures never block the page. Hidden on `/dat-mua`, `/dat-truoc/*`, `/thanh-toan-gia-lap` and `/admin` (`chatHiddenOn`).
- **No streaming** (ticket 02 returns JSON): the customer message shows immediately, with an "Đang trả lời…" line until the answer comes.
- **Answers render markdown** with `renderMarkdown` (HTML escaped and `javascript:` links blocked), since the model returns bold text, lists and `/trang/...` links.
- **Product cards** (image, brand, name, "Từ" (from) price, availability) exist only in the turn just answered. When a conversation is reopened, that message shows links by name (the stored `products`), without calling the API again for prices.
- **A new conversation when the old one has expired:** when the API returns a different id, the widget drops the old messages on screen, keeping only the question just asked.
- **429 or network loss:** removes the message just shown, puts the question back in the input and shows the API's error message. Off, exhausted, model failure: the customer message carries the line "Chưa có trả lời" (no answer yet), with a sentence below according to the reason (`unavailableText`).
- **The "Gặp nhân viên" button** always shows, highlighted when the chatbot proposes a handoff or cannot answer. In this ticket the button opens a passage pointing to the account page and the order lookup link; ticket 05 replaces it with a form.
- Phones: the panel takes the whole screen and closes on navigation. Desktop: a 384px panel in the bottom right corner, staying open across navigation. Esc closes the panel.
- Tests: `web/test/chat.test.ts` for pure logic (storing the id, hidden pages, viewed slug, sentence by reason). The web has no component tests; the UI is covered by ticket 08's E2E.
- **Run on the local stack** with Playwright (Edge), desktop 1280px and phone 390px:
  - on the Air Max 90 page, asking "cái này màu đen size 41 còn không?" (is this black, size 41, still available?) got a correct answer about the product being viewed;
  - asking for bags under 15 million gave two cards (Michael Kors, Coach) with price and availability;
  - reloading the page kept the conversation, cards became links;
  - when the owner turned the chatbot off, the panel said "Trợ lý đang tạm nghỉ" (the assistant is taking a break) and the "Gặp nhân viên" button was highlighted;
  - `/dat-mua` has no chat button; no JavaScript errors.

## Comments

**Draft chatbot paragraph for the privacy policy** (awaiting the business owner's approval before publishing in the "Chính sách bảo mật" (privacy policy) page). The published text is in Vietnamese:

> **Trợ lý tư vấn (chatbot)**
>
> Website có trợ lý tư vấn tự động giúp bạn tìm sản phẩm và đọc chính sách. Khi bạn trò chuyện với trợ lý:
>
> - Nội dung bạn gõ được gửi tới nhà cung cấp trí tuệ nhân tạo bên ngoài (hiện là Groq và OpenRouter) để tạo câu trả lời. Các nhà cung cấp này có thể lưu nội dung theo chính sách của họ. Vì vậy, xin đừng nhập số điện thoại, địa chỉ, số tài khoản hay thông tin nhạy cảm khác vào khung chat.
> - Cửa hàng lưu cuộc trò chuyện trong 90 ngày để kiểm tra chất lượng tư vấn, rồi xóa. Cuộc trò chuyện bạn chọn chuyển cho nhân viên được giữ cùng yêu cầu hỗ trợ.
> - Trợ lý không xem được đơn hàng hay thông tin tài khoản của bạn, và không tự thay đổi đơn, giá hay mã giảm giá.
> - Câu trả lời của trợ lý chỉ để tham khảo; giá, tình trạng hàng và chính sách chính thức là nội dung hiện trên trang sản phẩm và trang chính sách.

English translation, for reference:

> **Shopping assistant (chatbot)**
>
> The website has an automated shopping assistant that helps you find products and read policies. When you chat with the assistant:
>
> - What you type is sent to external artificial intelligence providers (currently Groq and OpenRouter) to generate answers. These providers may store the content under their own policies. So please do not enter phone numbers, addresses, account numbers or other sensitive information in the chat.
> - The shop keeps conversations for 90 days to check the quality of advice, then deletes them. Conversations you choose to hand off to staff are kept with the support request.
> - The assistant cannot see your orders or account information, and never changes orders, prices or vouchers by itself.
> - The assistant's answers are for reference only; official prices, availability and policies are what the product pages and policy pages show.
