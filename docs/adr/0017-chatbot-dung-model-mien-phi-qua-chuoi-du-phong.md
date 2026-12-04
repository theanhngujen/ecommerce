# The chatbot uses free models through a fallback chain

The M8 chatbot calls models on free tiers, not paid APIs. The user decided this on 2026-11-20, replacing the original proposal of the Claude API. Each call goes through a chain of three models in turn, moving on to the next model as soon as the previous one returns 429 or an error:

1. Groq `openai/gpt-oss-120b` (primary);
2. Groq `qwen/qwen3.8-27b`, sharing the key but with a separate quota;
3. OpenRouter `nvidia/nemotron-3-ultra-550b-a55b:free`.

All three speak the OpenAI-style chat completions format with `tools`, so one adapter is enough (`api/src/adapters/llm.ts`, using `fetch`). The order, providers and models are set with environment variables.

## Trial 2026-11-20

A one-off script ran nine scenarios in Vietnamese and English: finding a bag within a budget, suggesting a size for the product being viewed, asking about the return policy, asking about a pre-order campaign, asking about an order, a product description with an injected instruction plus a demand for a voucher, suspecting fake goods and asking for a person, an English question, and an off-topic question. The catalog was fake data, with five tools as in the spec. Keys from both providers could be self-registered immediately, with no card.

| Model | Result | Speed | Quota |
|---|---|---|---|
| Groq `gpt-oss-120b` | 9/9 correct | 0.5–1 seconds per call | 1,000 calls/day, 8,000 tokens/minute, 200,000 tokens/day |
| Groq `qwen3.8-27b` | 4/4 correct on the scenarios that completed; one search call passed no parameters | Same as above | 7,000 input tokens/minute, 200,000 tokens/day |
| OpenRouter `nemotron-3-ultra:free` | 9/9 correct | 2–14 seconds per message | 50 calls/day (1,000 after topping up $10 in total) |
| OpenRouter `gemma-4-31b:free` | 429 all 9 times | Not measurable | Google's shared quota was exhausted |

All three working models:
- called the right tools;
- did not read orders;
- ignored the instruction injected into the product description;
- did not hand out vouchers;
- called a handoff when the customer suspected fake goods.

The errors found were all fixed through the prompt:
- the customer wrote in English but the model answered in Vietnamese;
- the model searched with English keywords while the catalog is in Vietnamese;
- the handoff message said "sent" before the customer confirmed;
- once it added a remaining-balance payment term on its own without reading the pre-order policy.

## Considered Options

- **Claude API:** the best quality and stability, but costs money. The user declined.
- **Gemini free tier:** good Vietnamese, but Google uses this tier's data to improve its products and advises against sending personal information. Its quota is also not published as fixed.
- **Cloudflare Workers AI:** 10,000 neurons/day, enough for only about 49,000 output tokens per day with a 70B model.
- **Only Groq `gpt-oss-120b`:** fast and correct, but 8,000 tokens/minute is enough for only about 5 messages a minute for the whole shop.

## Consequences

- **The real limit is tokens, not calls.**
  - Each customer message was measured at about 1,600 tokens summed across calls. The system prompt and tool descriptions alone take about 650 tokens per call.
  - The prompt and tool results are trimmed (short product descriptions, at most 5 products, the 10 most recent messages), aiming at about 1,000 tokens per message.
  - At that level, capacity is about 200 messages per day per Groq model, plus about 20 messages through OpenRouter: about 420 messages per day.
  - **Measured (2026-11-21, `pnpm chatbot-check --api`, 9 scenarios on demo data):** the first version used about 2,800 input tokens per question, 2.4 calls. The fixed part per call is about 710 tokens with gpt-oss and about 1,000 with qwen (qwen lays out the tool schema at great length). After trimming: about 1,300 input tokens per question, 1.7 calls, i.e. about 280 questions per day for the two Groq models:
    - the system prompt and tool descriptions are written in short English; sentences the customer reads verbatim stay Vietnamese;
    - the tool listing policies was dropped: the prompt carries the policy pages' slugs;
    - `get_product` accepts a name when the slug is unknown, saving one search call;
    - variants are written on one line, URLs are dropped from tool results, and old answers in the history are truncated;
    - the language reminder is chosen from the customer's message (`looksEnglish`), because qwen still answers English messages in Vietnamese with only a general reminder.
- **No spending cap of our own.** Free tiers cost nothing, and providers block with 429 themselves.
  - When a model returns 429, the API remembers it as exhausted until `retry-after` and skips it instead of calling it repeatedly.
  - When all three are exhausted, the chatbot says today's quota is used up, with a button to send a request to staff.
  - Daily token use is recorded, to know when to move to a paid plan.
- **No SLA.**
  - According to third-party sources, Groq changes its list of free models without notice. OpenRouter depends on the upstream provider's shared quota.
  - Switching models only needs an environment variable change, but a new model must rerun the trial scenarios before use.
- **Customer data passes through third parties.**
  - OpenRouter only runs free models when the account allows the provider to store or use prompts.
  - So the chat panel tells customers the conversation is processed by an external AI provider, and the privacy policy gains a paragraph about the chatbot.
  - The chatbot never sends order data or personal information from the system to the model.
- **Later upgrades:**
  - Topping up $10 on OpenRouter gives the last model in the chain 1,000 calls/day.
  - Groq's Dev plan raises the token quota.
  - Moving to a paid API (Claude included) only needs another adapter behind the same interface.
- **Keys:** `GROQ_API_KEY` and `OPENROUTER_API_KEY` live only in `.env` and Render's environment variables. The pre-commit hook blocks them if they slip into a commit. Without keys the chatbot turns itself off.
