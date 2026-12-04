# 06: Bulk image upload by SKU

**What to build:**
- Staff select many image files at once. File names `<SKU>.<ext>` or `<SKU>_<n>.<ext>`; the system attaches each image to that SKU's product and ties it to that variant, in `n` order.
- Files matching no SKU, in the wrong format or too large are reported and skipped; the other files still upload.

**Blocked by:** none (builds on M0+M1)

**Status:** resolved

- [x] `POST /api/admin/images/by-sku` (multipart, one file per request, needs `media.upload`): reads the SKU and `n` from the file name (no `n` means 0), matching the SKU case-insensitively; no match gives a clear error
- [x] Images are appended after the product's existing images; images of the same SKU are ordered by `n`. Tied to the SKU's variant. Reuses the existing media module: real MIME and size checks, EXIF stripped, webp sizes generated. Audited like single image uploads
- [x] Admin: a **Ảnh hàng loạt** (bulk images) page that selects many files, sends them one by one, shows progress, and finally lists failed files with reasons. No all-or-nothing
- [x] HTTP tests for:
  - correct file names attach images to the right product and variant, in `n` order, after existing images;
  - a lowercase SKU still matches;
  - a nonexistent SKU is an error, and no image is stored;
  - a wrong MIME type or too large a file is rejected;
  - without `media.upload`, 403

**Implementation decisions (2026-10-29):**
- `POST /api/admin/images/by-sku` (`adminBulkImageRoutes` in `api/src/routes/admin-product-images.ts`) returns `BulkImageResult` (`productId`, `sku`, `image`), schema in `shared/src/media.ts`. The single-image route and the by-SKU route share the `appendImage` function (process the image, push to storage, append, tie to the variant, audit `media.product_image.upload`, delete the file on a DB error).
- **Ordering by `n` is ensured by the browser**: the admin sorts files by SKU then `n` before sending them one by one; the API does not store `n` and simply appends. Calling the API directly in another order puts images in the order sent.
- SKUs may contain `_`, so the API first tries the whole file name (without extension) as the SKU, and only if none matches strips a trailing `_<n>`.
- The default alt text is the product name; edited on the product editor.
- The too-large-file test for this route was added after the whole-branch review (2026-10-30).
- Admin `/admin/bulk-images` (menu "Ảnh hàng loạt", permission `media.upload`).
- The code review (2026-10-29) noted that browser-ensured `n` ordering deviates from the spec's wording; the user decided to **keep it** (only the admin calls this API).
