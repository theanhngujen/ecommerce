# 07: Admin features `account`, `content`, `report`, `chatbot`

**What to build:**
- Move the remaining admin pages. After this ticket every `/admin/**` page is in the SPA.

**Blocked by:** 02

**Status:** resolved

- [x] `account`: `staff`, `audit` (added to the feature that exists since ticket 02).
- [x] `content`: `pages/index`, `pages/[id]`, `legal-info`.
- [x] `report`: `reports` (including `reports.vue` and `reports/*`: index, revenue, stock, vouchers, returns, cancellations, collections); ReportExportButton, useReportPeriod.
- [x] `chatbot`: `chatbot/index`, `chatbot/report`, `chatbot/conversations/index`, `chatbot/conversations/[id]`.
- [x] Compare the SPA's route list with `web/app/pages/admin`: no page missing.
- [ ] Try: add a staff member, view the audit log, export a report, view chatbot conversations. Ran against a mock API; not yet against the real API, see below.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- Reports use nested routes: `/admin/reports` (the parent page holding the tabs and the period form) has `children` for the 6 tabs. Child tabs inherit the parent's `meta.permission`, because Vue Router merges meta. Nuxt's index page (which only redirected to the revenue tab) became a `redirect` in the route, keeping the query.
- `shared/PageView.vue` and `shared/pageKey.ts` replace `<NuxtPage>` at every level. A page's key is the route at that level with params filled in, ignoring the query, as in Nuxt:
  - changing the id (`/admin/products/1` → `/2`) rebuilds the page;
  - changing the report tab keeps the parent page.

  `App.vue` uses `PageView` at level 0, the report page at level 1. `pageKey` has a unit test.
- `useReportPeriod`, `formatReportPeriod`, `formatReportRate` live in `features/report/composables/`. Report exports them through `index.ts` for the chatbot report page. `contentPageKind.ts` moved into `features/content/`.
- The Collections page used `resolveComponent('NuxtLink')`, now replaced by an explicitly imported `RouterLink`.
- The conversion script missed variables after a spread (`...WARRANTY_OUTCOME_LABELS`), because the regex took it for a property access. The script was fixed; missed imports were added by hand.
- Compared the route list with `web/app/pages/admin`: every page is present. `/admin/reports` maps to both the parent page and the redirect.
- Checked locally: typecheck, lint, tests (admin 11) green; `vite build` passes. Docker Desktop still off, so ran Chromium (Playwright) against a mock API, 25/25 steps passed. The sample data for content, legal and chatbot was validated against shared's schemas.
  - 9 pages (staff, audit log, content pages, page detail, legal, chatbot, chatbot report, conversation list and detail) show the right titles.
  - `/admin/reports?from…&to…` redirects to the revenue tab and keeps the period. Changing tabs keeps the period and the parent page is not rebuilt. Clicking "Xem" (view) with a new period reloads the tab for that period. "Xuất Excel" (export to Excel) downloads `bao-cao-doanh-thu-<from>-<to>.xlsx`.
  - Creating a staff member sends a `POST` with every field. Creating a content page sends `body: ''` and then opens the editor; saving the draft sends a `PUT` with the new title.
  - Saving legal information and chatbot settings sends a `PUT`. Conversation detail shows the messages.
  - Reran the scenarios of tickets 02–06 after switching to `PageView`: no new errors. Ticket 02's "page not yet moved shows 404" step uses `/admin/reconciliation`, which now exists, so that step fails as expected.
  - Not yet tried against the real API. Data for each report tab was not mocked to the schema; the tabs' templates are unchanged and pass typecheck.
