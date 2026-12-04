# 02: Template module `category`

**What to build:**
- Categories are the first CRUD module going through `BaseCrudService`: this settles the pattern for CRUD modules.

**Blocked by:** 01

**Status:** resolved

- [x] `modules/category/` with every layer, generated with `gen:module` and then filled in. Admin (`/api/admin/categories`) and public (`/api/categories`) routes.
- [x] `lockTree` (`pg_advisory_xact_lock`) and `assertValidParent` become repository/service methods; lock order kept.
- [x] Hide/show, and edits that change nothing, return 200 and write no audit (through `beforeUpdate` returning `null`).
- [x] Delete `routes/admin-categories.ts`, the category part of `routes/public-catalog.ts`, and `catalog/categories.ts`.
- [x] If the pattern must change, change the generator templates too, and record it in the ticket's decisions.
- [x] `categories.test.ts` and the whole API suite pass without changes.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- Skeleton generated with `gen:module`, then filled in. The module also has `category.query.ts` (`CategoryQuery`): the tree-reading part for other modules. It only needs the repository, so old code not yet moved (`catalog/public-products.ts`, `routes/public-sitemap.ts`) uses a `categoryQuery` instance exported from `index.ts`. Remove it when those parts move (tickets 04, 09).
- Pattern changes (made in the base layer; templates did not need changes):
  - `BaseCrudService`: added `updateWith(id, ctx, action, change)` for updates with their own rules (hide, show) and a `lockForUpdate` hook. Categories lock the tree (advisory lock) before locking the row in every write, in the same order as delete, to avoid deadlocks between deleting and changing parents. Previously edit/hide/show did not lock the row; now it is stricter, with unchanged results.
  - `BaseCrudController` takes a structural `CrudService` (`getItem`, `create`, `update`) instead of `BaseCrudService` with exact type parameters, because the service writes a type wider than the DTO (hide writes `{ hidden: true }`). Added an overridable `idOf(req)`: categories parse `z.uuid()` so a bad id is still 400 as before.
- The service's `Update` type is `Prisma.CategoryUncheckedUpdateInput`; PUT accepts `UpdateCategoryInput` through an `update` override.
- The API suite (needs Docker) runs in CI.
