# 09: The content, report and chatbot group

**What to build:**
- Content pages, legal information, the sitemap, reports, the chatbot, the health check.

**Blocked by:** 02, 03

**Status:** resolved

- [x] Each module (`content-page`, `legal-info`, `sitemap`, `report`, `chatbot`, `health`) has every layer per the spec's "Folder structure" section; other modules import only through `index.ts`.
- [x] This group's old code (routes in `routes/`, files in the old domain folders) is deleted; `app.ts`/`modules/index.ts` mount the new modules.
- [x] Every state transition locks the row; audit inside the transaction; error messages, `fields` and audit content unchanged word for word.
- [x] Typecheck, lint, the API suite (CI) and `pnpm smoke` pass without changing tests.

Spec: `docs/specs/kien-truc-module-nhieu-lop/spec.md`.

**Implementation decisions (2026-11-28):**
- Same approach as tickets 05–08: business files moved as is with git mv (`content/pages.ts` to `content-page/content-page.query.ts`, `reports/*` to `report/report-*.ts`, `chat/*` to `chatbot/chatbot-*.ts`); the HTTP layer is written to the pattern. Reports have no repository: each report is its own SQL in `report-*.ts`.
- The chatbot report (`reports/chatbot.ts`) belongs to the `chatbot` module, mounted at `/admin/reports/chatbot` before the `report` module as before.
- The product being viewed in the chatbot is read through `ProductModule.query`. The model's tools (`chatbot-tools.ts`) still use `createProductQuery` and the shared instances, removed in ticket 10.
- Editing a content page draft now locks the `content_page` row like publishing; saving legal information takes an advisory lock like the shipping fee.
- `health` is not in `createModules`: the `/healthz` route mounts at the root, outside `/api`, as before.
- `/admin/me` moved into the `auth` module. `routes/` is gone; `app.ts` only mounts modules, plus a sign-in gate for `/admin/…` paths with no module, so they still return 401 before 404 like the old `/admin` router.
- Tests only changed import paths (the chatbot test files). The API suite (needs Docker) runs in CI.
