# 02: The admin SPA shell

**What to build:**
- Set up the `admin/` project (Vue 3 + Vite + vue-router, base `/admin/`), enough to sign in and see the overview page. It is also the template for the features moved later.

**Blocked by:** 01

**Status:** resolved

- [x] The `@ecommerce/admin` workspace: `vite.config.ts` (base `/admin/`, `/api` proxy in dev), Tailwind using the web-kit preset plus `admin.css`, `dev`/`build`/`typecheck`/`test` scripts.
- [x] `src/app/`: `router.ts` merging the features' routes, `AdminLayout.vue` (moved from `layouts/admin.vue`), `menu.ts` (moved from `utils/adminMenu.ts`; the web keeps the old copy until ticket 08), `HomePage.vue` (from `pages/admin/index.vue`).
- [x] `src/shared/useAdminSession.ts`: like the web version, but navigating through the router; uses web-kit's `createTokenSession`.
- [x] Guard: when not signed in, try refresh before going to `/admin/login`, load the profile, and go to `/admin` when lacking `meta.permission`. Unit tests for the guard and `canOpen`.
- [x] The `account` feature: the login page (also the template feature: `routes.ts`, `api.ts`, `pages/`, `index.ts`).
- [x] ESLint: add `admin/` to the config, add `no-restricted-imports` blocking imports of another feature's internal files.
- [ ] Run dev, sign in with the seed account, see the menu and the overview page. Links to pages not yet moved temporarily return the SPA's 404. Ran against a mock API; not yet against the real API, see below.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- The router uses history base `/`, and route paths keep the `/admin/...` prefix. Vite uses base `/admin/` only for assets. So every `to="/admin/..."` and `ADMIN_PAGE_PERMISSIONS` stay unchanged when pages move.
- `menu.ts` lives in `src/shared/`, not `src/app/`: the session's `canOpen` needs it, and `shared` may not depend on `app`. The overview page lives in `src/app/home/` (with `HomePage.vue` and `homeApi.ts`). The spec's folder tree was corrected.
- Permissions split into pure functions (`shared/permissions.ts`: `hasPermission`, `canOpenPage`) so they are testable; the session only wraps them.
- `useAdminSession` does not import the router. The router registers where to go when the session ends through `onSignedOut(...)`, avoiding an import cycle with the pages. `adminFetch` is exported separately for features' `api.ts` to call directly.
- The guard (`app/guard.ts`) keeps the old middleware's behaviour. One addition: a 401 while loading the profile goes to `/admin/login`, instead of letting the error break the navigation. Routes with `meta.public` (the login page) skip the guard; `meta.layout: false` skips the layout.
- The router drops the trailing `/` (`/admin/` → `/admin`), so the menu and breadcrumbs recognise the page. Dev/preview: a Vite middleware redirects `/admin` to `/admin/`, because Vite serves the entry only under the base. Ticket 08 must handle `/admin` without a trailing `/` on Caddy and Netlify.
- `mount` runs after `router.isReady()`, so the page shows only after the guard finishes, with no layout flash before the login page. `scrollBehavior` matches Nuxt.
- The overview page needs ProductStatusBadge, ExceptionsPanel and auditActionLabel. These three were copied ahead into `features/catalog`, `features/report` and `features/account` (the web copies are deleted in ticket 08). ExceptionsPanel calls the API through `features/report/api.ts`.
- Colour variables (`:root`, `.dark`) moved from `web/app/assets/css/tailwind.css` to `web-kit/src/styles/tokens.css`; web and admin both `@import` it. Checked that the web's built CSS still has every variable.
- `web-kit/tailwind-preset.ts` is typed `Partial<Config>`, because `satisfies` turns `darkMode` into `string[]`, which Tailwind rejects.
- `index.html` has `<title>Quản trị Atelier</title>` and `robots noindex` (the Nuxt version had no title of its own). The "Xem website khách" (view the customer site) link is a plain `<a href="/">`, because customer pages are outside the SPA.
- ESLint: `admin/src` enables `no-undef` with browser globals and applies the form a11y rules. Boundary rule: other features are imported only through `@/features/<name>/index.ts`; relative imports may not leave the feature (files in a feature are at most one folder deep). Tried a violating file; ESLint reported exactly two errors.
- Checked locally: typecheck, lint, tests (web 18, web-kit 3, admin 8) green; `vite build` and `nuxt build` pass. Docker Desktop was off, so no sign-in against the real API yet. Ran the SPA in Chromium (Playwright) against a mock API via `page.route`, 18/18 steps passed: not signed in leads to the login page, the login page has no sidebar; after sign-in the overview page shows the right counts; the menu is filtered by permission; no ExceptionsPanel without `report.view`; pages not yet moved show the SPA's 404; breadcrumbs are right; reloading keeps the session thanks to refresh; `/admin` opens directly; sign-out returns to login; tokens are loaded; no JS errors.
