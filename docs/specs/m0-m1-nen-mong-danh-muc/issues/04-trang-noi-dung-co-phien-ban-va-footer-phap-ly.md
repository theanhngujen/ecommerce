# 04: Versioned content pages and the legal footer

**What to build:**
- Staff with `content.edit` write and publish content pages: the business's about page, the import and inspection process, and the policies (privacy, returns, warranty, delivery, deposits).
- Each publish creates a new version; old versions remain and can be read again.
- Customers read the published pages on the website.
- The website footer shows the business's legal information and the Ministry of Industry and Trade notification logo, both taken from system configuration.

Ticket 05 needs this ticket to record which **version** of the privacy policy a customer consented to. Ticket 11 needs this ticket to attach policies to products.

**Blocked by:** 03 (Permissions, staff management and the audit log)

**Status:** resolved

- [x] A content page has: a unique slug, title, markdown or rich text content, kind (about / process / policy), draft/published status
- [x] Publishing creates a new version with a version number and publish time. Old versions are readable through the API
- [x] The public API returns a page's published version by slug. Draft pages are not exposed
- [x] There is a way to get the current version of the privacy policy for other modules to reference
- [x] Editing and publishing both write audit records; without `content.edit`, 403
- [x] The business's legal information and the Ministry of Industry and Trade logo image are system configuration, editable in the admin and shown in the footer of every page
- [x] The admin has a content page list, an editor, a publish button and version history. The website has a page showing content by slug, SSR rendered
- [x] HTTP tests for:
  - publishing creates a new version, old versions stay readable;
  - draft pages do not appear in the public API;
  - permission checks on editing and publishing

**Implementation decisions (2026-10-23):**
- Slug and page kind are fixed at creation; editing only changes title and content (markdown). So URLs and other modules referencing by slug stay stable, and customers never see any value from the draft being edited.
- Status is derived from versions: `draft` when never published, `published` when there is at least one version; `hasUnpublishedChanges` when the draft differs from the latest version. Publishing with no changes returns the existing version, creating no duplicate and writing no audit.
- `content_page_version` is append-only through a trigger, like `audit_log`. Old versions are read through `GET /api/admin/pages/:id/versions[/:version]`, requiring `content.edit`.
- The privacy policy is a `policy` page with slug `PRIVACY_POLICY_SLUG = 'chinh-sach-bao-mat'` (`@ecommerce/shared`). Ticket 05 uses `findCurrentPrivacyPolicy` in `api/src/content/pages.ts`, which returns `null` when the page has not been created or published yet. The system does not create this page itself; the admin page reminds when it is missing.
- Public API: `GET /api/pages`, `GET /api/pages/:slug`, `GET /api/legal-info`. Website: `/trang/[slug]`, SSR rendered. The footer (`layouts/default.vue`, error page included) shows the legal information, the Ministry logo and links to the published pages.
- Legal information is stored in the `system_config` table (key `legal_info`), edited with `content.edit`, audited as `legal_info.change`. The Ministry logo is an image URL plus the URL of the registration record on online.gov.vn; no upload yet since the upload flow belongs to ticket 10.
- Fixed `web/app/app.vue` missing `<NuxtLayout>`; before that no layout was rendered at all, including the admin layout.
- Still open: two people editing the same page means whoever saves last overwrites (no optimistic locking yet). "Content page" is not in the GLOSSARY yet; the Draft/Published statuses there are currently only defined for products.
