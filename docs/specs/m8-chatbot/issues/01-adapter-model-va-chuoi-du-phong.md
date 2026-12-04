# 01: Model adapter and fallback chain

**What to build:** A module calling models through OpenAI-style chat completions, going through the chain of models in `LLM_CHAIN` and switching model on 429, 5xx or timeout. Plus a fake adapter for tests and a manual script running the trial's nine scenarios on the real chain. No routes or tables yet; later tickets use this module.

**Blocked by:** none

**Status:** resolved

- [x] `api/src/adapters/llm.ts`:
  - takes `messages`, `tools`, tool calling allowed or not; returns content, tool calls, `usage` and the model that answered;
  - calls with `fetch`, no added SDK.
- [x] `LLM_CHAIN` defaults to `groq:openai/gpt-oss-120b,groq:qwen/qwen3.8-27b,openrouter:nvidia/nemotron-3-ultra-550b-a55b:free`; keys come from `GROQ_API_KEY`, `OPENROUTER_API_KEY`.
  - `gpt-oss` is sent `reasoning_effort: low`.
  - A missing key for a provider drops that provider's models; with no model left, the chatbot is reported unusable.
- [x] Switching models:
  - 429, 5xx, timeout (20 seconds Groq, 30 seconds OpenRouter) immediately call the next model;
  - a model returning 429 is marked exhausted until `retry-after` (60 seconds without the header), kept in process memory;
  - when the whole chain fails, the error distinguishes "exhausted" (every model exhausted) from "failed".
- [x] A scripted fake adapter, selected by an environment variable for tests and E2E.
- [x] Script `scripts/chatbot-check.ts`: the trial's nine scenarios (ADR 0017), printing tools called, timings and answers. Not run in CI.
- [x] `.env.example` has `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `LLM_CHAIN` (with explanatory comments).
- [x] Tests (fake adapter or fake `fetch`):
  - the first model returns 429 so the second answers, the result records the right model;
  - a model that returned 429 is skipped until `retry-after` ends, then called again;
  - without an OpenRouter key the chain has only the two Groq models;
  - the whole chain exhausted gives "exhausted", the whole chain 5xx gives "failed".

Spec: "Model sources (ADR 0017)".

## Implementation decisions

- **No streaming in the adapter.** `complete()` returns the whole answer at once. Reason: when switching models midway, a half-streamed response cannot be continued; Groq answers in 0.5–2 seconds so waiting for the whole answer is still fast. Ticket 02 decides whether to stream or send the whole answer as one SSE event.
- **Errors other than 429 also switch models**, including other 4xx (for example a model removed from the free tier), network errors, broken JSON, empty answers. Only 429 marks a model exhausted.
- `LlmUnavailableError.reason`: `exhausted` when no model failed with anything other than 429 (all 429 or skipped); `failed` when at least one other error occurred. `attempts` records each model so ticket 02 can add them to `chat_usage_day`.
- `max_tokens` 1024 per call.
- `LLM_CHAIN=fake` uses `ScriptedLlm`: without a script it echoes the customer's last message. API tests (ticket 02) pass a scripted `ScriptedLlm` through `AppDeps`.
- `llm.ts` does not use parameter properties, so `scripts/chatbot-check.ts` can import it when run directly with `node` (type stripping).
- The script runs with `pnpm chatbot-check` (`node --env-file=.env`). The catalog, policies and tools in the script are fakes; ticket 03 connects the real tools.
- Tests run locally with a config without global setup (Docker not running); CI runs them like every other test.

### The `pnpm chatbot-check` run of 2026-11-21

- First run with a draft prompt containing "with no basis, call handoff": the model handed off even for policy and order questions, and guessed product slugs.
- The draft prompt was fixed: search before fetching detail; policy questions read the policy page; order questions do not hand off; hand off only when the customer asks, complains, needs verification or tools have no information.
- The second run passed 8/9. The chain switched models correctly on 429: one turn went through all three models.
- **Remaining bug:** when the customer writes English, `qwen` and Nemotron still answer in Vietnamese. The English reminder in the prompt also made `gpt-oss` mix languages ("If you cần hỗ trợ thêm"). Proposal for ticket 02: the API detects a message without Vietnamese diacritics and inserts a short system message right after the customer's message, telling the model to answer in English; drop the English sentence from the system prompt.
