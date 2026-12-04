# 10: Product images and brand logos

**What to build:**
- Staff with `media.upload` upload several images to a product, order them, enter alt text, and attach images to one or more variants, so the image changes when the customer changes colour.
- Staff can upload a brand logo.
- Images are stored on public object storage and served through a CDN. On upload, the system generates webp sizes up front for fast loading on phones.

This ticket builds the storage interface: R2 in real use, an in-memory fake in tests. Ticket 13 reuses this interface for the private bucket.

**Blocked by:** 09 (Draft products and variants, prices under their own permission)

**Status:** resolved

- [x] The storage interface has the operations: upload a file, build a public URL, build a time-limited signed URL, delete. The R2 implementation uses the S3-compatible API. Tests use the fake, injected through app configuration
- [x] Uploads go through the API. The API checks the real MIME type from the file content (not trusting the extension), accepts only jpeg, png, webp, and limits size. A wrong type or oversized file is rejected with a clear error
- [x] On upload, webp sizes are generated with sharp and the original is kept too. The API returns each size's URL
- [x] Images belong to a product, are ordered, have alt text, and optionally attach to one or more variants of that same product
- [x] Brands have a logo
- [x] Deleting an image also deletes its files on storage. Every action writes an audit record; without `media.upload`, 403
- [x] The admin product editor has an image upload area, drag-and-drop ordering, alt text editing and attaching images to variants. The brand screen has a logo upload
- [x] HTTP tests with the fake storage for:
  - a valid upload creates all the sizes;
  - a file with a spoofed extension is rejected;
  - an oversized file is rejected;
  - attaching an image to another product's variant is rejected;
  - permission checks

**Implementation decisions (2026-10-23):**
- Storage (`api/src/adapters/storage.ts`): the interface stays (`put`, `publicUrl`, `signedUrl`, `delete`), stating that `publicUrl` is only for the `public` bucket and `signedUrl` only for the `private` bucket. Added `R2Storage` (`@aws-sdk/client-s3` + `s3-request-presigner`, region `auto`); public files get `Cache-Control: immutable` since keys are never overwritten. Chosen through `storageFromEnv`: `STORAGE_PROVIDER=r2` needs `R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_BUCKET, R2_PRIVATE_BUCKET, MEDIA_PUBLIC_URL` (the CDN root); `memory` for local use (the docker-compose default, images cannot be viewed in the browser). Ticket 13 uses `storage.put({ bucket: 'private', … })` and `signedUrl`.
- Image module `api/src/media/images.ts`: `receiveImage` (multer, one file in multipart field `file`, at most `MAX_IMAGE_BYTES` = 10 MB, over that is 413 on `file`), `uploadedFile`, `storeImage(storage, key, file, widths)` checks the real type with `sharp().metadata()` (jpeg/png/webp; otherwise 400 on `file`), keeps the original `<key>/original.<jpg|png|webp>` and generates `<key>/w<size>.webp` (rotated per EXIF, never upscaled), `imageRenditions`, `deleteImageFiles(Quietly)`. Ticket 13 also accepts pdf so it needs its own check; it can reuse the multer setup. Product image sizes 320/640/1024/1600, logos 160/320. New libraries: `sharp`, `multer`, `@aws-sdk/*`.
- Storage: migration `20261025001000_product_images_brand_logo`, table `product_image` (`storage_key` is the prefix `products/<productId>/<imageId>`, `content_type`, `width`, `height` after rotation, `widths` the generated sizes, `alt`, `sort_order`) and `product_image_variant` (key `(image_id, variant_id)`). `brand.logo` JSONB `StoredImage` or null; each logo change uses a new prefix `brands/<brandId>/<uuid>` so the CDN does not keep the old logo.
- API (shared schemas in `shared/src/media.ts`): `GET /api/admin/products/:id/images` (`AdminProductImageList`, in order), `POST …/images` (multipart `file`, optional `alt`; new images go last; 201 `AdminProductImage`), `PUT …/images/order` (`{ imageIds }` must be exactly all of the product's images, each once, otherwise 400 on `imageIds`), `PUT …/images/:imageId` (`{ alt, variantIds }`; a variant not belonging to the product is 400 on `variantIds.N`), `DELETE …/images/:imageId` (204, files deleted after commit). `PUT /api/admin/brands/:id/logo` (multipart `file`) and `DELETE /api/admin/brands/:id/logo` return `AdminBrand`, which now has `logo: ImageRenditions | null`. `ImageRenditions` = `{ originalUrl, width, height, sizes: [{ width, url }] }`; ticket 11 builds `srcset` from it. `GET /api/admin/products/:id` is unchanged (images come through their own route).
- Permissions: the existing `media.upload` for every image and logo write (the image routes are mounted before the product router, the logo routes are declared before the brand router's `catalog.edit`). Viewing images needs `catalog.edit`, `price.edit` or `media.upload`.
- Audit: `media.product_image.upload|update|delete` (`entityType: 'product_image'`, with `productId, storageKey, contentType, width, height, alt, sortOrder, variantIds`), `media.product_image.reorder` (`entityType: 'product'`, `{ imageIds }` before/after), `media.brand_logo.upload|delete` (`entityType: 'brand'`, `{ logo }` before/after). Saving with no changes writes nothing. Image writes lock the product row `FOR UPDATE` (the same lock as variants), logo changes lock the brand row.
- Files on storage: uploads push the file first, then write the DB; a DB error deletes the file just pushed; deleting an image/changing a logo deletes files after commit. Storage errors on deletion are only logged (orphan files, referenced by nothing).
- Web: component `ProductImages` in `/admin/products/:id` (a drag-and-drop/multi-select area, sequential uploads, drag-and-drop ordering, alt text editing, variant ticks, delete); `/admin/brands` has a logo column (upload, change, remove). No customer page changed so `scripts/smoke.ts` is unchanged; the public brand API does not return logos yet (left for ticket 11/12 when building brand pages with products).
- Still open: the original is kept byte for byte on the public bucket, so photos keep their EXIF metadata (possibly GPS location). **Needs owner confirmation** whether to strip EXIF from the original (requires re-encoding) or move originals to the private bucket. The rule "the last image of a `published` product cannot be removed" belongs to ticket 11, not done here. `R2Storage` has not been tested against real R2 (no account in this environment).
- After code review (2026-10-24): the original stored on public storage is rotated per EXIF then re-encoded in the same format (jpeg/webp quality 90, png at unchanged quality), so it no longer has EXIF/GPS; this applies to brand logos too (sharing `storeImage`). The occasional 500 when reordering images was not caused by the route: under the full test suite's load, Postgres in Docker stalls on I/O (each test clones a DB from the template), and Prisma's interactive transaction expires mid-way after 5s ("A query cannot be executed on an expired transaction"; the adapter sometimes returns `null` from `create` instead of raising an error). Fixed in the test environment (fsync off, small pool); the app's transaction timeout is unchanged.
