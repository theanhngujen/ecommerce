# 10: Cleanup and recording the conventions

**What to build:**
- No code left in the old style; the new conventions are in the documentation.

**Blocked by:** 04, 05, 06, 07, 08, 09

**Status:** resolved

- [x] `api/src` holds only `app.ts`, `server.ts`, `core/`, `modules/`, `generated/`, `cli/`; no `routes/` and no old domain folders; no temporary adapters.
- [x] `CODING_STANDARDS.md`: a new "Modules" section (structure, the spec's eight rules, how to use `gen:module`); fix passages mentioning old paths.
- [x] `README.md`, `docs/agents/*`: fix old paths if any.
- [x] Typecheck, lint, the API suite (CI), `pnpm smoke` and E2E pass without changing tests.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- `api/src` also has `jobs/`, beyond the list above. The pg-boss worker (`jobs/worker.ts`, formerly `core/jobs/jobs.ts`) and expired-data cleanup (`jobs/cleanup.ts`) call functions of the order, pre-order, support and chatbot modules, so they cannot live in `core/`. They are a wiring point like `server.ts`. The queue types modules use (`CustomerMail`, `EmailQueue`, `OrderExpiryQueue`) live in `core/jobs/queues.ts`.
- ESLint adds a rule: `core/` does not import `modules/`.
- Temporary adapters removed: `createProductQuery`, `createOrderQuery`, `categoryQuery`, `attributeSchemaQuery`. The chatbot tools and product import receive the product and schema modules' queries through their constructors.
- Kept and recorded as a convention (CODING_STANDARDS "Modules"): stateless functions and objects exported from `index.ts` for business files to call inside another module's transaction (`stockLedger`, `preorderApi`, `cartVariants`, the payment- and refund-writing functions); `createOrderService` for the worker, `expireOverdueOrders` for the worker and tests.
- Every "not moved yet / remove when…" comment has been fixed. The README and `docs/agents/*` do not mention old paths; old specs and ADRs stay as they are because they are history.
- Tests only changed import paths (`Jobs`, `deleteExpiredRecords`).
