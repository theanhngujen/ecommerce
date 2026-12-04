# 04: `adminRoutes` takes `deps`

**What to build:**
- `adminRoutes` takes one object like `checkoutRoutes(deps)` and the other routers, instead of five positional parameters.

**Blocked by:** —

**Status:** resolved

- [x] `routes/admin.ts`: `adminRoutes(deps: Pick<AppDeps, 'prisma' | 'storage' | 'payments' | 'emails' | 'siteUrl' | 'llm'>)`. Inside, it still passes values on to child routers as now; child router signatures do not change in this ticket.
- [x] `app.ts` calls `adminRoutes(deps)`.
- [x] Typecheck, lint and the whole API suite pass without changes.

Spec: "Problem Statement" 4.

**Implementation decisions (2026-11-27):**
- The function starts by taking `prisma`, `storage`, `payments`, `llm` out of `deps` and building `mail` from `emails` and `siteUrl`, so the body of `adminRoutes` does not change.
- The API suite (needs Docker) runs in CI.
