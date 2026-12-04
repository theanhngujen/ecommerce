# The frontend is organised by feature; the admin is a separate Vue 3 SPA

The frontend moves to a feature-based layout. Code is grouped by business domain, not by file type. The admin (`/admin/**`) leaves Nuxt and becomes a separate Vue 3 + Vite project in `admin/` within the same monorepo. The project owner chose this direction on 2026-11-28, after the backend refactor into modules (ADR 0018). The reason is the same as for the backend: one consistent pattern, so newcomers know where a feature's files are.

- **The customer web (Nuxt) uses Nuxt Layers:** each feature is a layer in `web/layers/<feature>/`, holding its own pages, components, composables and utils. Nuxt 4 picks up the `layers/` folder automatically. `web/app/` keeps only the shell: `app.vue`, `error.vue`, layouts and assets.
- **The admin is a separate Vue 3 SPA:** `/admin/**` already ran with `ssr: false` and used very little of Nuxt's API (`NuxtLink`, `definePageMeta`, `navigateTo`, `useRoute`), so it does not need Nuxt. Separating it makes the customer bundle lighter and keeps the two sides' components apart. Each admin feature lives in `admin/src/features/<feature>/`.
- **The admin stays on the same origin as `/api`, under the `/admin/` path:** the staff refresh cookie is host-only, `SameSite=Strict`, path `/api/admin/auth` (ADR 0001). Serving the admin at its old URL means no API changes and no CORS. On the demo, the admin is built together with the web and copied into `web/dist/admin` (ADR 0011). Locally, Caddy forwards `/admin*` to the `admin` service.
- **Pages do not call the API directly:** API calls and parsing with shared schemas live in the feature's `api.ts` or composables; pages only handle display.
- **Feature boundaries:** a feature uses only what another feature exports. Code shared by the web and the admin (session tokens, API error messages, date formatting, status labels, the Tailwind preset, the image/line pickers of support requests) moves into the `web-kit` package.

## Considered Options

- **`web/app/features/*`, with pages still in `app/pages`:** needs no layers, but a feature's pages still sit outside its folder. Not chosen.
- **Keep the admin in Nuxt:** less work, but the project owner wants the admin as a separate project. Not chosen.
- **The admin on its own domain or Netlify site:** fully separated, but needs another site and a separate `/api` proxy, and the cookie is bound to another host. Not chosen, since serving from the same origin is enough.

## Consequences

- All of the admin's roughly 12,700 lines must be rewritten for plain Vue Router: explicit imports instead of auto-import, `RouterLink` instead of `NuxtLink`, `meta.permission` in routes instead of `definePageMeta`.
- URLs do not change, so the E2E suite and `scripts/smoke.ts` are the safety net: tests are not changed during the whole move.
- Build and deploy gain a step (build the admin, then copy it into `web/dist/admin`). Docker gains an `admin` service.
- Nuxt auto-imports every export in `utils/` and `composables/` of every layer into one shared namespace, so feature boundaries on the web are held only by convention, and names must be unique. Boundaries in the admin are enforced by ESLint.
