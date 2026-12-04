# /implement-spec progress: updated 2026-10-24 (session 2)

Integration branch: `spec/m0-m1-nen-mong-danh-muc` (tip `fd0ffbc` before this notes commit), branched from `main` (`e3aa9f9`).
Notes for subagents: `implement-spec-notes.md`. Fixes after code review: `review-fixes.md` (same folder).

## Done
- Merged and resolved: 04 (status change only), 17, 08, 05, 06, 09, 10, 13, 11, 12, 14. After merging 14: typecheck, lint, 238/238 tests, smoke all pass.
- 15, 16: `ready-for-human`, outside this round's scope.
- Whole-branch code review (Standards + Spec) ran; results gathered in `review-fixes.md`.

## Done in session 2
- Step 7: all 11 items of `review-fixes.md` on `fix/review`, merged (`fd0ffbc`). After merging: typecheck, lint, 244/244 tests, smoke all pass.
- Random 500s in tests (item 5): the test Postgres stalls on I/O, and Prisma transactions over 5s expire. Turned off fsync for the test Postgres and set a small pool; before that about 1 in 3 full test runs failed, now about 1 in 14 runs has one failing test (a timeout acquiring a connection, or a 500 of unknown cause). Still open, not pursued further.
- Step 3: deleted every agent worktree and the merged ticket/*, fix/review branches.

## Remaining
1. Tailwind UI: moved directly onto the integration branch (`b3dbbda`, 2026-10-28), without merging `ui/tailwind`. The website uses Tailwind/Shadcn, the admin keeps `admin.css` (shared selectors scoped to `.admin-shell`). Typecheck, lint, smoke pass; the customer pages and /admin/login were checked by eye (fixed /admin/login to drop the website layout, `b32274a`). Left: look at the admin pages after sign-in, decide whether to delete the `ui/tailwind` branch.
2. Report on the integration branch and the list needing owner confirmation (below).

## Needs owner confirmation
- 07: hiding a category hides its whole subtree on the website.
- 08: the seeded attribute schema values; free-text size/colour.
- 05: Resend as the email provider; blocking sign-up (503) until the privacy policy is published.
- 06: rate limit thresholds (sign-in 10/15 minutes per email, 50 per IP; forgotten password 3/hour per email, 20 per IP); reset links expire after 1 hour.
- 12: typo threshold 0.6; SKU prefix matching from 3 characters; without a product group selected only gender, price and product group can be filtered; the search index updates only on publish.
- Decided during review (done): price changes on a published product reach the website immediately, without republishing; evidence-backed commitments follow the published version.

## Diagnosing flaky tests (/diagnosing-bugs), 2026-10-28
- Symptom: `Connection terminated due to connection timeout` (pg-pool). Reproduction: 3 full suites in parallel fail 5 runs out of 6.
- Cause (measured): there are 10–40 second windows in which new connections from Windows into the test Postgres container never reach Postgres. Meanwhile Postgres stays healthy (`pg_isready` inside the container runs steadily, the log has no `connection received` from the tests), the Node workers stay healthy (event loop latency around 50 ms), TCP to Docker's local proxy completes immediately (`SYN_SENT`=0). Stalls happen per container. So Docker Desktop's port forwarding layer on Windows freezes.
- Ruled out: Postgres short of CPU; a blocked event loop; ephemeral port exhaustion (about 1,600 TIME_WAIT/15,700); the IPv6 path alone (127.0.0.1 still fails); opening connections too often (removing pg-boss from tests that send no mail cut about 75% of connections, still stalled and even worse because pg-boss's first query waits 10s then swallows the error, accidentally masking stalls for Prisma). Restored.
- Not fixed. The app code has no bug; an environment approach is needed (run API tests in a Linux container, rely on Linux CI, or loosen the connection timeout in tests).

## Running locally to see the product (2026-10-28)
- The local `.env` sets `COMPOSE_PROFILES=local` (SeaweedFS as S3, `s3.localhost:9000`); `pnpm demo-seed` builds a sample shop. Demo owner: `chu-shop@example.com` / `mat-khau-demo-local`.
- The dev DB still has junk data from 22–23/10: page `smoke-chinh-sach` (title with broken encoding, shown in the footer), 3 old staff accounts with unknown passwords.
- The project owner is holding off on VPS/Cloudflare/Sentry for now (tickets 15/16).
