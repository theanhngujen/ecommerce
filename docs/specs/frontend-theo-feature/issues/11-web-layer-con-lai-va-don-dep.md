# 11: Web: the `account`, `support`, `content`, `chatbot` layers and cleanup

**What to build:**
- Move the remaining customer pages; `web/app/` keeps only the shell.

**Blocked by:** 10

**Status:** resolved

- [x] `account`: `dang-ky`, `dang-nhap`, `quen-mat-khau`, `dat-lai-mat-khau`, `xac-minh-email`, `tai-khoan/index`; useCustomerSession.
- [x] `support`: `yeu-cau/[code]`, `tai-khoan/yeu-cau/[code]`; SupportRequests, SupportThread; supportClient.
- [x] `content`: `trang/[slug]`.
- [x] `chatbot`: ChatWidget, chat. The `chat.test.ts` test changes its import.
- [x] `web/app/` keeps only `app.vue`, `error.vue`, `layouts/default.vue`, `assets/`. Drop the `components.dirs` declaration in `nuxt.config.ts` if no longer needed.
- [x] Update the "Web" section of `CODING_STANDARDS.md`: layer rules, the no-API-calls-in-pages rule, feature boundaries.
- [x] Typecheck, lint, tests, `pnpm smoke`, `pnpm e2e` green.

Spec: `docs/specs/frontend-theo-feature/spec.md`.

**Implementation decisions (2026-11-29):**
- `account`:
  - `accountApi` (forgotten password, password reset, email verification, resending the verification email) and `useAccountApi()`, `useEmailVerification(token)` (keeping the `verify-email` key, running during server render).
  - `useCustomerSession` lives in this layer. Every other layer uses it through auto-import to get `accountFetch` and `optionalAuthFetch`.
- `support`: `supportClient.ts` already was support's API layer (clients for the account, the order link, the contact link), so it keeps its name and content and only moves into the layer.
- `content`:
  - `contentApi` (`page`, `footer`) and `useContentPage(slug)`, `useSiteFooter()` (keeping the keys `page-<slug>`, `site-footer`).
  - The footer in `layouts/default.vue` now uses `useSiteFooter()`; the menu has used `useSiteMenu()` since ticket 09. The layout no longer calls `$fetch`.
- `chatbot`: `chatApi` (`status`, `conversation`, `send`, `handoff`) and `useChatApi()`. Handoff goes through `optionalAuthFetch`, so the request is attached to the account when the customer is signed in.
- `components.dirs` keeps only web-kit's component folder. Components in `layers/*/app/components` are scanned by Nuxt itself.
- The "Web" section of `CODING_STANDARDS.md` adds the customer web's layer rules:
  - a layer's folder pattern;
  - pages do not call the API, `<feature>Api.ts` takes a fetch function;
  - export names must be unique;
  - no functions from another layer's `utils/`;
  - no `~/` inside a layer.

  The README updates the description of `web/`.
- Tests:
  - `chat.test.ts` changed its import.
  - `accountContentChatApi.test.ts` (5 tests): the fetch kind of each call, slug encoding, the footer calling two APIs in parallel, chatbot handoff through `optionalAuth`.
- Checked locally:
  - Web tests 34/34; typecheck, lint green; `nuxt build` passes.
  - `pnpm smoke` 35/35.
  - `pnpm e2e` 14/14 (including support and chatbot).
