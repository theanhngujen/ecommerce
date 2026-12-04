# 04: The catalog and product group

**What to build:**
- The remaining catalog modules.

**Blocked by:** 02, 03

**Status:** resolved

- [x] Each module (`brand`, `attribute-schema`, `commitment-type`, `product`, `product-import`) has every layer per the spec's "Folder structure" section; other modules import only through `index.ts`.
- [x] This group's old code (routes in `routes/`, files in the old domain folders) is deleted; `app.ts`/`modules/index.ts` mount the new modules.
- [x] Every state transition locks the row; audit inside the transaction; error messages, `fields` and audit content unchanged word for word.
- [x] Typecheck, lint, the API suite (CI) and `pnpm smoke` pass without changing tests.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- One commit per module: `brand` 3c44c6f, `commitment-type` d9b11fe, `attribute-schema` 6ca7fd0, `product` c5b7d08, `product-import` 9a4ceb0.
- `brand` and `commitment-type` use `BaseCrudService`. `attribute-schema` is keyed by product type, so its service is a plain class; the read part is split into `AttributeSchemaQuery`, the same way as `category.query.ts`; old code not yet moved uses `attributeSchemaQuery` exported from `index.ts`.
- `product` includes images, documents, commitments, publishing, search and customer routes, because they had to move together: the `/products` router has a shared `.use(requirePermission(...))`, and mounting it before the old routers would wrongly block child routers with their own permissions. The module has three services (`ProductService`; `ProductMediaService` for images and documents; `ProductCommitmentService`) and three matching controllers, sharing `ProductRepository`. `product.model.ts` holds `ProductSnapshot`; `catalog/search.ts` moved as is (git mv) to `product-search.repository.ts`.
- Old code not yet moved: the chatbot builds its query through `createProductQuery`; order placement, pre-orders and exchanges read cart variants through the `cartVariants` function exported from `index.ts`; stock and pre-order offers are ports.
- `product-import`: `catalog/import.ts` moved as is (git mv) to `product-import.plan.ts` (reading Excel, the template file, planning; still reads the DB through the `db` passed in). The write part moved into the repository and service; opening stock goes through the stock port.
- Parse order is kept on every route: the URL id before the body, so controllers parse themselves instead of using `validate`.
- `deleteImageFilesQuietly` and `deleteDocumentFileQuietly` take `{ log }` (`req` still fits the type), so services do not need `req`.
- `app.ts`: the `staff` mount skips sign-in when `req.staff` is already set, because nested paths (`/products/:id/images`, `/products/:id`, `/products`) pass through several mounts; previously each mount re-read the staff member from the DB.
- The `catalog/` folder is gone. The API suite (needs Docker) runs in CI.
