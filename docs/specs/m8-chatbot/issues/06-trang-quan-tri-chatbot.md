# 06: Chatbot admin page

**What to build:** The owner has a Chatbot page in the admin: on/off, editing the response time sentence, viewing the conversation list and reading each conversation.

**Blocked by:** 05

**Status:** resolved

- [x] `GET /api/admin/chatbot/conversations`: filters by date range (Vietnam time), handed off or not, with errors or not; paged.
- [x] `GET /api/admin/chatbot/conversations/:id`: messages, product cards, answering model, errors, a link to the handed-off request.
- [x] Web: the Chatbot menu entry shows only with `chatbot.manage`; a Settings tab (switch, response time sentence, each model's state: has a key, exhausted until when) and a Conversations tab.
- [x] Tests: without `chatbot.manage`, 403; filters are right; detail does not expose the original IP.

Spec: "API" (admin), "Web" (admin).

## Implementation decisions

- **API** (`routes/admin-chatbot.ts`, permission `chatbot.manage`):
  - `GET /api/admin/chatbot/status`: `configured` (whether the server has any model key) and each model in the chain with `exhaustedUntil`. The state lives in the memory of the API process answering the request (ADR 0017); with several instances, each has its own state. `adminRoutes` also takes `llm`.
  - `GET /api/admin/chatbot/conversations`: filters `from`, `to` (Vietnam dates, by last message), `handedOff` (`true`/`false`), `failed` (`true`: has a customer message with an error); newest first; 50 per page. Each row has the first question (cut to 120 characters), the number of questions, the number of unanswered turns, the request number.
  - `GET /api/admin/chatbot/conversations/:id`: messages with `model`, `promptVersion`, `error`, `handoffSummary`, suggested products; never returns `ip_hash`.
- **Web:** the menu entry "Chatbot" in the Sales group (`chatbot.manage`); pages `/admin/chatbot` (settings and model table), `/admin/chatbot/conversations` (registered in `ADMIN_SUBPAGES`), `/admin/chatbot/conversations/[id]`. Separate pages linked by buttons instead of tabs, like other admin pages.
- Full product cards are not stored (ticket 03), so detail only shows the names of suggested products with links.
- **Run on the local stack** (Playwright, demo owner): Chatbot menu → the settings page shows three models "Dùng được" (usable) → a list of 50 conversations, filtering "Đã chuyển" (handed off) leaves 1 → detail has model `groq:qwen/qwen3.8-27b`, prompt v1, link #YC1001; no JavaScript errors.
