# 13: Private documents and evidence-backed commitments

**What to build:**
- Staff attach internal sourcing documents (import invoices, supplier papers) to a product. Documents are never public.
- Only people with `document.view` can open documents, through a time-limited link. Each opening is recorded.
- People with `commitment.edit` (a new permission, owner only by default) record **evidence-backed commitments** for a product (e.g. "bảo hành chính hãng", official warranty), referencing attached documents, and manage the list of **commitment types**.
- Warranties are only shown to customers as evidence-backed commitments of a warranty type; products have no separate warranty field (ADR 0005).
- The product detail page shows evidence-backed commitments separately from ordinary published information, so customers know how much to trust them. Document content is never exposed.

**Blocked by:** 10 (Product images and brand logos)

**Status:** resolved

- [x] Documents are stored in the private bucket through ticket 10's storage interface. Accepts pdf, jpeg, png, webp; checks the real MIME type and limits size
- [x] No public URL exists for documents. People with `document.view` get a time-limited signed URL; without permission, 403
- [x] Each signed URL issue writes an audit record (who opened, which document, when)
- [x] Add the permission `commitment.edit` to the shared permission list; only owner has it by default
- [x] Commitment types are a closed, seeded list (at least: Bảo hành chính hãng, Bảo hành quốc tế, Có hóa đơn nhập khẩu, i.e. official warranty, international warranty, has an import invoice); rerunning the seed creates no duplicates. Adding and editing commitment types requires `commitment.edit` and writes an audit
- [x] Evidence-backed commitments attach at product level, with a commitment type from the list, customer-facing text and references to one or more of that product's own documents. A commitment cannot be created without documents. Creating, editing and removing commitments requires `commitment.edit` and writes an audit
- [x] A document referenced by a commitment cannot be deleted; the error lists those commitments
- [x] The public product detail API returns evidence-backed commitments (type and customer-facing text), never documents or document URLs
- [x] The admin product editor has a documents section (upload, view through a signed URL) and a commitments section. The product detail page shows evidence-backed commitments with a distinguishing label _(attached to the product detail page in ticket 11)_
- [x] HTTP tests with the fake storage for:
  - without `document.view` no URL can be obtained;
  - each URL issue writes an audit;
  - the public API contains no documents;
  - a commitment without documents is rejected;
  - `catalog.edit` without `commitment.edit` gets 403 when creating a commitment;
  - a commitment with a type not in the list is rejected;
  - deleting a referenced document is rejected;
  - a product without a warranty commitment returns no warranty in the public API

**Implementation decisions (2026-10-23):**
- Storage: migration `20261025001300_documents_commitments`. Tables `product_document` (files in the private bucket, key `products/<productId>/documents/<id>`, `file_name`, the real `content_type`, `size_bytes`), `commitment_type` (unique `name`, `kind` enum `warranty | other`), `product_commitment` (`product_id`, `type_id`, `statement`; unique `(product_id, type_id)`: at most one commitment per type per product), `product_commitment_document` (FK to the document `ON DELETE RESTRICT` as the last line of defence). The 3 types (Bảo hành chính hãng, Bảo hành quốc tế: `warranty`; Có hóa đơn nhập khẩu: `other`) are seeded in the migration itself with `ON CONFLICT ("name") DO NOTHING`, the way ticket 08 seeds attribute schemas.
- "Warranty type" is determined by the commitment type's `kind = 'warranty'`, not by its name. Commitment types cannot be deleted (only added and edited), so recorded commitments always point at an existing type.
- Upload: `api/src/media/upload.ts` extracts ticket 10's multer setup (`receiveFile(maxBytes, msg)`, `requiredFile`, `fileError`; adding `defParamCharset: 'utf8'` to keep Vietnamese file names). `api/src/media/documents.ts` checks the real type from the file's leading signature (`%PDF-`, JPEG, PNG, RIFF/WEBP); otherwise 400 on `file`. Limit `MAX_DOCUMENT_BYTES` = 20 MB (413). Signed URLs live `DOCUMENT_URL_TTL_SECONDS` = 300 seconds.
- Admin API (shared schemas in `shared/src/commitments.ts`):
  - `GET|POST /api/admin/products/:id/documents` (`AdminProductDocumentList`, multipart `file` → 201 `AdminProductDocument`), `POST …/documents/:documentId/url` → `DocumentUrl { url, expiresAt }` (POST since each issue writes an audit), `DELETE …/documents/:documentId` (204; referenced by a commitment is 409 `CONFLICT`, with `fields` holding `{ path: 'commitments.<id>', message: '<type name>: <text>' }` for each commitment).
  - `GET /api/admin/commitment-types` (`CommitmentTypeList`, sorted by name), `POST` (201), `PUT /:id`; a duplicate name is 409 on `name`.
  - `GET|POST /api/admin/products/:id/commitments`, `PUT|DELETE …/commitments/:commitmentId`. Body `CommitmentRequest { typeId, statement, documentIds (≥1) }`; returns `AdminCommitment { id, typeId, typeName, kind, statement, documentIds }`. No documents is 400 on `documentIds`; another product's document is 400 on `documentIds.N`; a type not in the list is 400 on `typeId`; a repeated type is 409 on `typeId`.
- Public API: the function `publicCommitments(db, productId): Promise<PublicCommitment[]>` in `api/src/catalog/commitments.ts`, returning `{ type, kind, statement }[]` (never documents or URLs), sorted by type name. Ticket 11 merges it into `GET /api/products/:slug` as the `commitments` field and drops the temporary route `GET /api/products/:slug/commitments` along with `PublicCommitmentList`. Warranty for customers = the items with `kind === 'warranty'`; none means no warranty is shown.
- Web: `ProductDocuments` (upload, open through a signed URL in a new tab, delete; shown only with `document.view`) and `ProductCommitments` in `/admin/products/:id`; the page `/admin/commitment-types` (menu "Loại cam kết", commitment types, needs `commitment.edit`). The customer component `EvidencedCommitments` (prop `commitments: PublicCommitment[]`, a "Cam kết có chứng từ" (commitments backed by documents) box with labels "Bảo hành"/"Đã xác minh" (warranty / verified), showing nothing when empty) for ticket 11 to place apart from the published origin information. No customer page uses it yet so `scripts/smoke.ts` is unchanged.
- Permissions: `commitment.edit` added to `Permission` (only owner has it, since owner has everything). `document.view` is used for every document action (list, upload, get a signed URL, delete): documents belong to partners, so people who may not view them may not upload or delete them either; the accountant (without `media.upload`) can still upload import invoices. Viewing commitments and commitment types: `catalog.edit`, `price.edit`, `document.view` or `commitment.edit`. Writing commitments and commitment types: `commitment.edit`.
- Audit: `document.upload|delete` and `document.view` (each signed URL issue; `entityType: 'product_document'`, `after: { productId, fileName, expiresAt }`, the opener is the actor); `commitment_type.create|update` (`{ name, kind }`); `commitment.create|update|delete` (`entityType: 'product_commitment'`, `{ productId, typeId, statement, documentIds }`). Writing commitments and deleting documents both lock the product row `FOR UPDATE`. Saving with no changes writes nothing.
- Still open: commitments do not go through ticket 11's draft/published snapshot: an owner's edit is visible to customers immediately (commitments already have their own permission and documents as grounds). **Needs owner confirmation** of this, or ticket 11 copies commitments into the snapshot at publish. `R2Storage` signed URLs have not been tested against real R2.
- After code review (2026-10-24): decided: commitments follow the published version (ticket 11 copies them into the snapshot), commitment edits only show to customers after republishing. Document upload permission stays `document.view` (the ticket names no separate permission). Commitment type labels are shared through `web/app/utils/commitmentKind.ts`.
