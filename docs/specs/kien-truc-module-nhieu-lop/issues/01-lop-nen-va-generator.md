# 01: The `core/` base layer and the generator

**What to build:**
- The shared base layer and the module generator, with no domain moved yet.

**Blocked by:** —

**Status:** resolved

- [x] `core/`: `BaseModule`, `IRoute`, `BaseRepository` (every method takes `db`), `BaseCrudService` (hooks, audited transaction, no change means no write), `BaseCrudController`, `RequestContext` + `contextOf(req)`, middleware `validate(Schema, part)` + `dtoOf(res)`.
- [x] `audited(db, ctx, fn)` takes a `RequestContext`; existing callers move to `audited(prisma, contextOf(req), fn)`. Behaviour unchanged.
- [x] Move `http/`, `audit/`, `adapters/`, `jobs/`, `media/`, `db.ts` and the shared part of `auth/` (`require-auth`, `staff-context`, `permissions`, `opaque-token`) into `core/`; fix imports.
- [x] `modules/index.ts` with `createModules(deps)` (empty for now); `app.ts` mounts `module.routes`.
- [x] ESLint `no-restricted-imports`: block `modules/*/` from importing another module's internal files (only `modules/<x>/index.ts` allowed).
- [x] `plopfile.js` + `plop-templates/` generate a module's full set of files; a `gen:module` script in `api/package.json`.
- [x] Typecheck, lint, the API suite (CI) and `pnpm smoke` pass without changing tests.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- Locations in `core/`: `db.ts`, `errors.ts`, `pagination.ts` at the root; `middleware/` has `rate-limit`, `validation` (adding `validate`, `dtoOf`), `require-auth`, `staff-context`; `auth/` has `permissions`, `opaque-token`; `audit/`, `adapters/`, `jobs/`, `media/` keep their folder names; added `context/`, `module/`, `repository/`, `service/`, `controller/`.
- Moved by script (`git mv`, then recomputing relative imports in `src/` and `test/`): 19 files renamed, 129 files with only import changes. **Tests were changed, but only their import paths** (21 files); no assertions changed. `scripts/chatbot-check.ts` had one import fixed.
- `audited(prisma, contextOf(req), fn)`: 65 calls in 25 files changed by script. `contextOf` reads the staff member, IP and user agent at call time, as before.
- `IRoute` also has `access: 'public' | 'customer' | 'staff'`; `app.ts` mounts modules before the old routers and sets up sign-in by `access` (`staff` goes under `/api/admin`, through `requireAuth` + `loadStaff`).
- `BaseRepository` takes a structural `ModelDelegate`; checked that `db.category` is assignable (Prisma 7). `lockById` uses `$queryRawUnsafe` with the table name as a class constant.
- `BaseCrudService.getItem(id, db = prisma)`: services have a default `db`; only repositories must take `db`.
- ESLint `no-restricted-imports` (regex) for `api/src/modules/**`, except `modules/index.ts`. Tried: importing `../x/x.service.ts` is blocked; `../x/index.ts` and `../../core/…` pass.
- Generator: `pnpm --filter @ecommerce/api gen:module` asks for the name, path, permission, audit prefix and the names of the create/update schemas in shared. A trial module (`brand`) passed typecheck, lint and Prettier, then was deleted.
- The pre-commit hook adds `--max-arg-length 4000` for lint-staged: the commit moving over 140 files exceeded Windows' command line limit (separate commit 6c57b62).
- Still temporary: `core/jobs/jobs.ts` still imports business functions (`orders/cancel-order.ts`, `preorders/deadlines.ts`, `support/exchanges.ts`). Turn them into interfaces when those modules move (tickets 03, 05, 07).
