# 07: Chatbot report

**What to build:** M7's Reports page gains a Chatbot tab for people with `chatbot.manage`: conversations, messages, handoff rate, tokens and errors per model, exhaustion count, by date range.

**Blocked by:** 05

**Status:** resolved

- [x] `GET /api/admin/reports/chatbot?from&to`: uses M7's `period.ts`.
  - conversations, customer messages, per day and in total;
  - conversations handed off, the handoff rate (a zero denominator returns `null`);
  - per model: calls, input tokens, output tokens, 429 count, error count;
  - the number of times customers were told quota is exhausted.
- [x] Web: the Chatbot tab shows with `chatbot.manage`, even for people without `report.view`.
- [x] Tests: without `chatbot.manage`, 403; a message at 23:30 Vietnam time falls on the right day; token totals per model match `chat_usage_day`.

Spec: "Report".

## Implementation decisions

- **A separate route before the M7 router:** `adminReportRoutes` applies `report.view` to every path below it, so `/reports/chatbot` is mounted with `adminChatbotReportRoutes` (permission `chatbot.manage`) **before** `/reports` in `routes/admin.ts`. The accountant, with `report.view` but without `chatbot.manage`, gets 403 (tested).
- **A separate web page `/admin/chatbot/report`**, not a subpage of `/admin/reports` (that parent page requires `report.view`). The Reports page gains a "Chatbot" tab (shown only when `canOpen`) leading to this page, keeping the selected period; the Chatbot page has a "Báo cáo" (report) button. Uses `useReportPeriod` like the M7 reports, including grouping by day or month.
- **How it is computed** (`reports/chatbot.ts`):
  - conversations by opening time; handed-off conversations are those opened in the period with a `support_request_id`; a zero denominator for the handoff rate gives `null`;
  - questions (customer messages), exhaustion and errors by sending time;
  - per-model figures sum `chat_usage_day` by day (already Vietnam dates), models with more calls first.
- Conversations are deleted after 90 days (except handed-off ones), so older periods lack conversation and message counts; per-model figures are still complete. The page notes this.
- No Excel export: the ticket does not ask for one.
- **Run on the local stack** (Playwright): Reports page → Chatbot tab → `/admin/chatbot/report` shows totals, a per-day table, a per-model table; no JavaScript errors.
- **Real local figures** (demo data, trial runs since ticket 03): 51 questions, 119 calls, about 129,000 input tokens, that is about **2,500 tokens per question**, far above ADR 0017's target of about 1,000. With 200,000 tokens per day per Groq model, the real capacity is only about 150 questions per day for both models (including output tokens, about 2,670 tokens per question), not counting OpenRouter. The prompt and tool results need more trimming before launch.
