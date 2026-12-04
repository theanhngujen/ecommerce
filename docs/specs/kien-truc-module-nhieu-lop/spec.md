# Spec: A backend of layered modules

**Status:** resolved

Source: review of the repo [TamokiLoi/ecommerce-franchise-training-nodejs](https://github.com/TamokiLoi/ecommerce-franchise-training-nodejs) on 2026-11-28; the project owner chose to adopt that repo's pattern as is. The decision is recorded in ADR 0018. This is a large refactor: no HTTP contract change, no migration. This spec replaces the spec `chuyen-route-vao-thu-muc-mien` (dropped with its branch, never merged).

## Problem Statement

`api/src` has no common pattern across domains:
- Routers live separately in `routes/` (42 files, about 5,000 lines), apart from the domain folders.
- Each domain folder is organised its own way: `orders/` by task (`cancel-order.ts`, `fulfill-order.ts`), `catalog/` by entity, `payments/` mixed with the payment gateway adapter.
- There are no boundaries between modules: one module imports another module's internal functions directly.

Newcomers cannot guess which file a feature lives in. Adding a new domain has no template to follow.

## Solution

### Folder structure

```
api/src/
├── app.ts                    # createApp(deps): wire modules, mount routes (signature kept for tests)
├── server.ts
├── core/
│   ├── module/base.module.ts         # BaseModule, IRoute
│   ├── controller/base-crud.controller.ts
│   ├── service/base-crud.service.ts
│   ├── repository/base.repository.ts
│   ├── middleware/                   # validate, require-auth, staff-context (permissions), error, rate-limit
│   ├── context/request-context.ts    # RequestContext: actor, ip, user agent
│   ├── audit/audited.ts              # audited(db, ctx, fn): takes ctx instead of req
│   ├── db.ts, errors.ts, pagination.ts
│   ├── adapters/                     # llm, mailer, storage (unchanged)
│   ├── jobs/                         # pg-boss
│   └── media/                        # upload, image processing, PDF
├── modules/
│   ├── index.ts                      # createModules(deps): instantiate in dependency order
│   └── <module>/
│       ├── <module>.module.ts        # wiring: repository → service → controller → route
│       ├── <module>.route.ts         # paths, permissions, validation
│       ├── <module>.controller.ts    # reads the validated dto + ctx, calls the service, returns the response
│       ├── <module>.service.ts       # business logic; opens the transaction; writes audit inside it
│       ├── <module>.repository.ts    # Prisma/SQL queries; always takes db
│       ├── <module>.mapper.ts        # Prisma record → response type from shared
│       ├── <module>.interface.ts     # I<Module>Query: what other modules may call
│       ├── dto/                      # re-exports zod schemas from @ecommerce/shared
│       └── index.ts                  # exports only the Module and interfaces
└── generated/prisma/
api/plop-templates/  +  api/plopfile.js     # `pnpm --filter api gen:module`
```

### Shape of the layers

```ts
// core/module/base.module.ts
export interface IRoute { path: string; router: Router }
export abstract class BaseModule { abstract readonly routes: IRoute[] }

// core/repository/base.repository.ts: every method takes db (tx or client), no default db
export abstract class BaseRepository<Row, Create, Update> {
  findById(db: DbClient, id: string): Promise<Row | null>
  lockById(db: Prisma.TransactionClient, id: string): Promise<Row | null>   // SELECT … FOR UPDATE
  create(db: DbClient, data: Create): Promise<Row>
  update(db: DbClient, id: string, data: Update): Promise<Row>
}

// core/service/base-crud.service.ts: hooks like the reference repo, but running in one audited transaction
export abstract class BaseCrudService<Row, Create, Update> {
  create(input: Create, ctx: RequestContext): Promise<Row>   // audited(db, ctx, tx => beforeCreate → create → audit)
  update(id: string, input: Update, ctx: RequestContext): Promise<Row>  // lockById → beforeUpdate → no change, no write
  protected beforeCreate?(tx, input): Promise<void>
  protected beforeUpdate?(tx, current: Row, input): Promise<Update | null>  // null = no change
  protected abstract auditOf(row: Row): AuditSnapshot
}

// <module>.route.ts
this.router.post('/', requirePermission('catalog.edit'), validate(CreateCategoryDto), this.controller.create)

// <module>.controller.ts: no try/catch (Express 5)
create = async (req: Request, res: Response) => {
  const body: AdminCategory = toAdminCategory(await this.service.create(dtoOf(res), contextOf(req)))
  res.status(201).json(body)
}
```

### Rules

1. **The service opens the transaction.** Repositories never open one themselves. When a service calls another module inside a transaction, it passes `tx` through that module's interface; the `tx` parameter is mandatory.
2. **Audit inside the transaction** (ADR 0003): through `audited(db, ctx, fn)`. Never write audit after commit.
3. **State transitions must lock the row:** `lockById` (`FOR UPDATE`) before checking, or `updateMany` with a condition on the source state. Never read then write without a lock.
4. **A module imports only from `modules/<other>/index.ts`**, i.e. that module's `Module` and `I…Query`, never its internal files. ESLint blocks this with `no-restricted-imports`.
5. **Permissions are declared on the route:** `requirePermission(...)` (ADR 0002). Ownership (a customer's order, a lookup token) is checked in the service.
6. **DTOs:** `dto/*.dto.ts` re-export zod schemas from `@ecommerce/shared` (for example `export { CreateCategoryRequest as CreateCategoryDto }`). The `validate(Schema, 'body' | 'query')` middleware parses once; the controller reads the result through `dtoOf(res)`.
7. **Errors:** use `AppError` and `ErrorCode` as today; not found is 404.
8. **The HTTP contract stays:** paths, status codes, bodies, headers (`Cache-Control`, `Retry-After`).

### Module table

| Module | Taken from (current) |
|---|---|
| `auth` | `routes/admin-auth.ts`, `auth/session-routes.ts`, `auth/refresh-tokens.ts`, `access-token.ts`, `password.ts` |
| `staff` | `routes/admin-staff.ts`, `auth/staff.ts` |
| `customer-auth` | `routes/customer-auth.ts`, `customers/*` |
| `customer` | `routes/account.ts` |
| `audit-log` | `routes/admin-audit.ts` |
| `category` | `routes/admin-categories.ts`, the category part of `routes/public-catalog.ts`, `catalog/categories.ts` |
| `brand` | `routes/admin-brands.ts`, the brand part of `routes/public-catalog.ts` |
| `attribute-schema` | `routes/admin-attribute-schemas.ts`, the schema part of `routes/public-catalog.ts`, `catalog/attribute-schemas.ts` |
| `commitment-type` | `routes/admin-commitment-types.ts` |
| `product` | `routes/admin-products.ts`, `admin-product-publishing.ts`, `admin-product-images.ts`, `admin-product-documents.ts`, `admin-product-commitments.ts`, `public-products.ts`; `catalog/products.ts`, `variants.ts`, `publication.ts`, `search.ts`, `live-variants.ts`, `public-products.ts`, `commitments.ts` |
| `product-import` | `routes/admin-import.ts`, `catalog/import.ts` |
| `stock` | `routes/admin-stock.ts`, `stock/stock.ts` |
| `stock-receipt` | `routes/admin-stock-receipts.ts` |
| `order` | `routes/admin-orders.ts`, `account-orders.ts`, `public-orders.ts`, `orders/*` |
| `checkout` | `routes/checkout.ts`, `routes/preorders.ts`, `placement/*` |
| `preorder-campaign` | `routes/admin-preorder-campaigns.ts`, `preorders/*` |
| `payment` | `routes/payments.ts`, `payments/gateway*.ts`, `vnpay.ts`, `record-payment.ts`, `payment-link.ts` |
| `reconciliation` | `routes/admin-reconciliation.ts`, `payments/reconciliation.ts` |
| `refund` | `routes/admin-refunds.ts`, `payments/refunds.ts`, `gateway-refund.ts` |
| `voucher` | `routes/admin-vouchers.ts`, `vouchers/*` |
| `shipping-fee` | `routes/admin-shipping-fees.ts`, `shipping/*` |
| `support` | `routes/admin-support.ts`, `routes/support-customer.ts`, `support/*` |
| `return-window` | `routes/admin-return-windows.ts` |
| `content-page` | `routes/admin-pages.ts`, `routes/public-pages.ts`, `content/pages.ts` |
| `legal-info` | `routes/legal-info.ts` |
| `sitemap` | `routes/public-sitemap.ts` |
| `report` | `routes/admin-reports.ts`, `reports/*` |
| `chatbot` | `routes/chat.ts`, `routes/admin-chatbot.ts`, `chat/*` |
| `health` | `routes/health.ts` |

The payment gateway (`PaymentGateway`, `VnpayGateway`) is an adapter, living in `core/adapters/payment/`. The `payment`, `refund` and `order` modules receive it through `deps`.

## Implementation Decisions

- **One module at a time.** During the move, `app.ts` mounts both old routes and new modules; each ticket moves one group of routes completely and deletes that group's old code. No ticket leaves two copies handling the same path.
- **Two template modules go first.** `category` (CRUD through `BaseCrudService`) and `order` (business logic with locks, calling other modules) settle the pattern. Pattern changes after these two also change the generator.
- **Logic stays word for word:** error messages, `fields`, audit content, lock order (email → phone → variant → voucher), rate limits.
- **Code is moved, not rewritten from scratch.** Existing business function bodies become service methods; SQL/Prisma queries become repository methods; `to…` functions move into mappers.
- `createApp(deps)` keeps its signature, so `test/support/test-app.ts` does not change.
- Comments in short English (CODING_STANDARDS).

## Testing Decisions

- The HTTP test suite (84 files) is the safety net. Every ticket must pass without changing tests. Having to change a test is a sign that behaviour changed.
- No tests calling services or repositories directly (CODING_STANDARDS: when an HTTP path exists, go through HTTP).
- Each ticket runs `pnpm typecheck`, `pnpm lint`, the API suite in CI (the dev machine has no Docker) and `pnpm smoke`.

## Out of Scope

- Changing the HTTP contract: wrapping responses in `{ data }` as the reference repo does, changing status codes, changing paths.
- Changing the ORM or database, or the job queue.
- The web (`web/`) and `shared/`: only existing schemas are reused.
- Swagger: the reference repo has it, but it is a new feature; do it separately if needed.

## Further Notes

- Tickets: 01 base layer and generator → 02 `category`, 03 `order` (can run in parallel) → 04–09 by module group (parallel once 02 and 03 are done) → 10 cleanup.
- Work on a separate branch per ticket or per group, one PR per group, so it can be reviewed. While the move is in progress, do not open new feature branches touching `api/src`.
