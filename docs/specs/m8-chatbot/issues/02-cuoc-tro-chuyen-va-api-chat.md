# 02: Conversations and the chat API

**What to build:** Customers send messages and get answers streamed through the API, with no tools yet. Messages are stored per conversation, with rate limits, the owner's on/off switch and daily token logging. Old conversations are deleted after 90 days.

**Blocked by:** 01

**Status:** resolved

- [x] Migration:
  - `chat_conversation`, `chat_message`, `chat_usage_day` (day × model; plus the day's exhaustion count);
  - a chatbot settings row: on/off (off by default), the response time sentence.
- [x] A new permission `chatbot.manage`, owner only. `GET/PUT /api/admin/chatbot/settings` writes through `audited()`; no change means no audit.
- [x] `GET /api/chat/status`: whether it can answer (off, no model, exhausted), the privacy sentence.
- [x] `POST /api/chat/messages` (SSE): conversation id (may be empty), content of 1–500 characters, slug of the product being viewed.
  - with no id, or a conversation silent for over 24 hours, open a new conversation and return its id;
  - send the system prompt and the 10 latest messages; stream text; store the customer message and the answer with the model;
  - record calls and tokens in `chat_usage_day`;
  - on failure or exhaustion: store the customer message with the error, send a status event so the widget shows the request button.
- [x] `GET /api/chat/conversations/:id`: the messages to redisplay.
- [x] `RATE_LIMITS`: 30 customer messages per conversation, 60 messages per hour per IP.
- [x] A job deleting conversations whose last message is over 90 days old. The "except conversations attached to a support request" part moves to ticket 05, when the link exists.
- [x] The system prompt lives in code, versioned, following the points in the spec's "The tool-calling loop" section.
- [x] Tests:
  - off, no key, exhausted call no model;
  - a 501-character message is 400; the 31st message per conversation and the 61st per IP per hour are 429;
  - 24 hours of silence opens a new conversation; the model only gets the 10 latest messages;
  - a failed turn still stores the customer message; tokens recorded against the right model;
  - without `chatbot.manage`, 403 on settings; changing settings is audited;
  - the job deletes exactly the expired conversations (keeping those attached to a request: ticket 05).

Spec: "The tool-calling loop", "Model", "Limits and on failure", "API".

## Implementation decisions

- **JSON instead of SSE.** `POST /api/chat/messages` returns `{ conversationId, outcome, reply }` once. Reason: the adapter does not stream (ticket 01), and the API sits behind the Netlify proxy (ADR 0011), which may buffer SSE until done. The widget (ticket 04) shows "answering…" while waiting. Product cards (ticket 03) will be added to the same body.
- **`outcome`:** `answered`; `exhausted`/`failed` (the customer message stored with `error`, no answer); `disabled`/`unconfigured` (nothing stored, `conversationId: null`). HTTP is always 200, except input errors (400) and limits (429).
- **The 30 messages per conversation limit** is counted with the column `customer_message_count`, locking the conversation row on write, not with `RATE_LIMITS`. At 30 it returns 429 with a sentence telling the customer to click "Bắt đầu lại" (start over), and `GET` on that conversation returns `active: false`. The 60 messages per hour per IP limit uses `RATE_LIMITS.chatMessagePerIp`, applied even when the chatbot is off.
- **Exhaustion has no column of its own.** The number of times customers were told quota is exhausted is counted from `chat_message.error = 'exhausted'`. `chat_usage_day` keeps only per-model figures: actual calls (skipped models not counted), tokens of the answering model, 429 count, other error count. To have the 429 count of models before the answering one, `LlmResult` gains `attempts` (a change to ticket 01's adapter).
- **Model calls happen outside transactions.** The customer message is written first in transaction one; the answer and calls are written in transaction two.
- **The conversation id is a secret uuid.** Whoever has the id can read the conversation. No customer account is stored in this ticket: ticket 05 attaches the account on handoff. `ip_hash` is the SHA-256 of the IP.
- **The language reminder** (`LANGUAGE_REMINDER`) is a system message placed after the customer's message. No automatic language detection, since Vietnamese customers often type without diacritics.
- **The system prompt** lives in `api/src/chat/prompt.ts`, `PROMPT_VERSION = 1`, recorded on each chatbot message. The prompt already mentions ticket 03's tools; until there are tools, the chatbot stays off by default.
- `scripts/chatbot-check.ts` uses the API's `promptMessages`, so it checks the prompt actually running.
- **Settings:** `GET/PUT /api/admin/chatbot/settings` (replacing both fields), locked with `pg_advisory_xact_lock`, audit `chatbot.settings.update`. The admin page is built in ticket 06.
- **The deletion job** lives in `deleteExpiredRecords` (running at 3 a.m.), deleting conversations whose last message is over 90 days old; messages are deleted along with them (`ON DELETE CASCADE`). Ticket 05 adds the condition keeping conversations attached to a request.
- The migration was written by hand; compared against the schema with `prisma migrate diff` on a temporary Postgres, no drift on the chat tables.

### `pnpm chatbot-check` with the official prompt (2026-11-21)

- English questions are answered in English; `gpt-oss` no longer mixes languages.
- Two points left for ticket 03 to recheck with real tools: `qwen` still says "handed off" before the customer confirms; the pre-order question only reads the policy, not the product detail.
