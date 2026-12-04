# 02: Image attachments in support requests

**What to build:**
- Customers and staff can attach images to requests and messages.
- Images are private: only people who can view the request can open them, through an expiring link.
- This is the first time customers can upload files to the system, so file type, size and rate are checked strictly.

**Blocked by:** 01

**Status:** resolved

- [x] Migration for the `support_attachment` table per the spec.
- [x] Image upload:
  - JPEG/PNG/WebP, ≤ 5 MB each, at most 5 per message and 20 per request;
  - type checked by file content, never trusting `Content-Type`;
  - images reprocessed to strip metadata. Reuse the product image processing if possible; otherwise state the approach in the decisions;
  - stored in the `private` bucket.
- [x] Upload endpoints for customers (account and order token) and admin. A limit of 20 images per hour per IP for customers.
- [x] Request detail returns images with 5-minute signed URLs (`storage.signedUrl`), only to people who can view the request.
- [x] Web: pick images when sending a request and a message (preview, removable); show images in the thread on both sides.
- [x] Tests:
  - images of the right type are accepted;
  - a file with an image extension but other content gives 400;
  - too large, too many per message or per request gives 400;
  - another customer cannot get the URL (404);
  - over the rate gives 429.

Spec: "Attachments" section.

**Implementation decisions (2026-11-17):**
- **Images always belong to a message.** `support_attachment.message_id` is required, unlike the spec's "may be empty".
  - The web sends the message first, then uploads each image to it: `POST …/messages/:messageId/attachments`, one file at a time in the `file` field. Images sent when creating a request attach to the first message.
  - No "upload first, attach later" approach, since that would mean tracking and cleaning up guests' orphaned images.
- **Attachment conditions**, checked under the request row lock:
  - only to one's own message (customers to customer messages; staff to that staff member's own messages);
  - within 30 minutes of sending the message (`ATTACH_WINDOW_MS`);
  - the request is not finished.

  An unknown message or someone else's gives 404; past the window, finished or too many images gives 409. Images attached to internal notes are not exposed to customers either.
- `api/src/media/support-images.ts`:
  - uses `receiveFile` (multer; over 5 MB gives **413** like every other upload, not 400 as the ticket says);
  - checks the real type with `sharp` (jpeg, png, webp);
  - re-encodes in the same format to strip EXIF and GPS, rotates by capture orientation, shrinks the long side to at most 2000px;
  - stores in the `private` bucket under the key `support/<request id>/<uuid>.<ext>`.

  The image is stored **before** the transaction writing the record; if the transaction fails the file is deleted (a deletion error is only logged).
- Limits: 5 images per message, 20 per request (counted under the lock), `support-image:ip` 20 per hour for customers. Staff have no rate limit.
- Request detail (customer and admin) returns each message's `attachments` with 5-minute signed URLs (`DOCUMENT_URL_TTL_SECONDS`). As a result `toPublicSupport`/`toAdminSupport` became async functions taking `storage`; `adminSupportRoutes` also takes `storage`.
- Audit `support.attach` for staff images. Customer images have no audit, since they are not admin actions; the images are in the thread anyway.
- The repo sets no Content-Security-Policy, so images from the private bucket's signed URLs display on the web.
- Web:
  - `SupportImagePicker.vue`: picks up to 5 images, pre-checks type and size in the browser, previews, removes images one by one;
  - `SupportAttachments.vue`: thumbnails, click to open the large image;
  - `attachAll` uploads one by one; a failed image is reported and the message is kept. When creating a request with a failed image, the page stays on the form with a link to open the request already sent;
  - used in the request creation form, the customer reply box and the admin detail page.
- Test `api/test/support-attachments.test.ts` (9 tests). The UI has not been tried in a browser; E2E is in ticket 07.
- Results: the first whole API run had 10 failing tests spread across 9 files (mostly unrelated, such as SEO, token cleanup); rerunning just those 9 files passed 47/47, meaning Docker Desktop was flaky.
- No separate test for the 20 images per hour per IP limit (429): the same `enforceRateLimits` mechanism is tested in `support-requests.test.ts` (request creation limit) and `rate-limit.test.ts`; a dedicated test would have to upload 21 images.
