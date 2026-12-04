# 02: The payment link does not take `req`

**What to build:**
- `createOrderPaymentLink` takes exactly what it uses: the gateway, the website address, the customer IP and a logger. It no longer takes Express `req`.

**Blocked by:** —

**Status:** resolved

- [x] New signature: `createOrderPaymentLink(tx, { payments, siteUrl, clientIp, log }, order, link)`.
- [x] Stripping the IPv4-mapped prefix (`::ffff:`) and defaulting to `127.0.0.1` when there is no IP live in one place only. Record in the ticket which place.
- [x] A gateway error still logs `{ err, orderCode }` with the old message, then throws 502 as before.
- [x] The checkout and pre-order routes follow, as does `createRemainderLink` (`preorders/remainder.ts`). `createRemainderLink` still takes `req`/`res` for `enforceRateLimits`.
- [x] `payment-links.test.ts`, `preorder-remainder.test.ts`, `checkout*.test.ts` and `preorder*.test.ts` pass without changes.

Spec: "Changes outside the module" section.

**Implementation decisions (2026-11-24):**
- Stripping the `::ffff:` prefix and the `127.0.0.1` default live inside `createOrderPaymentLink`. Callers pass `req.ip` as is (`clientIp: string | undefined`), so no caller has to normalise it.
- `createRemainderLink` keeps its signature (`req`, `res`) and only changes its inner call to `{ ...deps, clientIp: deps.req.ip, log: deps.req.log }`.
- `pnpm --filter api test`: 84 files, 820 tests green. Typecheck, ESLint and Prettier clean.
