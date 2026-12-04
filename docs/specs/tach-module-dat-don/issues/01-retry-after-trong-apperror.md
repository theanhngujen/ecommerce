# 01: `Retry-After` travels with `AppError`

**What to build:**
- A 429 error carries the number of seconds to wait inside the `AppError` itself, and `errorHandler` sets the `Retry-After` header from it. `enforcePendingOrderLimit` no longer needs Express `res`. This prepares for the order placement module (tickets 04, 05) not taking Express types.

**Blocked by:** —

**Status:** resolved

- [x] `AppError` gains an optional field `retryAfter?: number` (seconds). Existing places that create `AppError` need no changes.
- [x] `errorHandler` sets `Retry-After` when the error has `retryAfter`. The response has no such header when the error carries no value.
- [x] `enforcePendingOrderLimit(tx, contact, now?)` drops the `res` parameter and throws 429 with `retryAfter`. The message, `fields` and the way seconds are computed are unchanged.
- [x] The checkout and pre-order routes call the new signature.
- [x] `enforceRateLimits` is unchanged, as it is outside the spec's scope.
- [x] `checkout-guards.test.ts` and every other test pass without changes. If no test holds the `Retry-After` header of the pending-order limit on the pre-order route, add an HTTP test.

Spec: "Changes outside the module" section.

**Implementation decisions (2026-11-24):**
- `retryAfter` is the sixth parameter of the `AppError` constructor, after `details`, so no caller needs changing. `enforcePendingOrderLimit` passes `undefined` for `details`.
- The pre-order route had no test for the pending-order limit. Added one to `test/preorders.test.ts`: an email with 3 pending orders gets 429 on the fourth pre-order, with `fields` `address.email` and `Retry-After`. The test passes both before and after the code change.
- Ran `pnpm --filter api test`: 84 files, 820 tests green. Typecheck, ESLint and Prettier clean.
