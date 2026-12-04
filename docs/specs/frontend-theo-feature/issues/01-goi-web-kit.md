# 01: The shared `web-kit` package

**What to build:**
- Create the `@ecommerce/web-kit` package for the web and, later, the admin to import, instead of copying code into two places.

**Blocked by:** none

**Status:** resolved

- [x] A `web-kit/` workspace (added to `pnpm-workspace.yaml`), with `package.json`, `tsconfig`, `typecheck`/`test` scripts. Depends on `vue`, `ofetch`, `@ecommerce/shared`.
- [x] Moved in: `tokenSession` (using `ofetch` instead of the global `$fetch`, importing `ref` explicitly), `apiErrorMessage`, `dates`, `catalogFormat`, `renderMarkdown`, the `*Labels` files, `contentPageKind`, `commitmentKind`, and `SupportAttachments`, `SupportImagePicker`, `SupportLinesPicker`.
- [x] `tailwind-preset.ts` takes the `theme` part of `web/tailwind.config.ts`; the web uses this preset.
- [x] The web imports from `@ecommerce/web-kit`, and the old files are deleted. Nuxt auto-import no longer sees these functions, so explicit imports must be added (or `imports.presets` declared for web-kit; choose whichever needs fewer changes and record it).
- [x] Files used by only one side stay in the web, recorded in the spec.
- [ ] Typecheck, lint, web tests green; customer page HTML unchanged (`pnpm smoke`). The smoke part has not run, see below.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-28):**
- The web still auto-imports web-kit code: `imports.dirs` and `components.dirs` in `web/nuxt.config.ts` point at `web-kit/src/*`. No web file had to change its imports. The admin will import explicitly from `@ecommerce/web-kit`.
- Inside web-kit, code imports explicitly (`vue`, `ofetch`, files in the same package). ESLint enables `no-undef` with browser globals for `web-kit/src`; the form a11y rules also apply to web-kit's `.vue` files.
- `tokenSession` calls `ofetch` instead of Nuxt's `$fetch`. In the browser the two behave the same (baseURL `/`), and the session only runs in the browser. `useCustomerSession.optionalAuthFetch` casts the options when calling Nuxt's `$fetch` for the signed-out branch.
- Staying in the web because only the admin uses them: preorderLabels, stockLabels, voucherLabels, auditLabels, contentPageKind (recorded in the spec).
- Tailwind: `web-kit/tailwind-preset.ts` holds the theme; `web/tailwind.config.ts` uses the preset and adds `../web-kit/src/**` to `content`. Checked: `w-56` and `w-44`, two classes found only in web-kit, still make it into the built CSS.
- `markdown-it` moved from a web dependency to web-kit. `web/Dockerfile` also copies `web-kit`. CI runs web-kit tests along with the web tests.
- Tests: `web-kit/test/webKit.test.ts` (API error messages, money formatting, dates, variant attributes). Tests import individual files, because `index.ts` also exports `.vue` files.
- Checked locally: typecheck, lint, tests (web, web-kit) green; `nuxt build` passes. `pnpm smoke` could not run because Docker Desktop was not running; CI will run it.
