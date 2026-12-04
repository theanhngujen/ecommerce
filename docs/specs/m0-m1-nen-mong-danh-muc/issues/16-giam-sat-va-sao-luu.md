# 16: Monitoring and backups

**What to build:**
- API and website errors are sent to Sentry, with source maps and the right environment name.
- Uptime Kuma checks `/healthz` of both environments and alerts on incidents.
- Every night production Postgres is dumped, encrypted with an age key and pushed to a backup bucket on R2, kept 30 days.
- A documented restore procedure, rehearsed for real once on staging.

This ticket needs a human: Sentry and the age key are created through the wizard `bash scripts/setup-infra.sh`. Only the operator holds the age secret key, so the restore step must be done by a human.

**Blocked by:** 15 (CI/CD and staging/production environments)

**Status:** wontfix

**Closed (2026-11-23):** the user settled the scope: no VPS, so no Sentry, Uptime Kuma or backups to R2. The product runs on the Netlify + Render + Neon demo (ADR 0011, `docs/deploy.md`).

- [ ] Sentry installed for the API (Express) and web (Nuxt), using `SENTRY_DSN_API` and `SENTRY_DSN_WEB`. CI uploads source maps with `SENTRY_AUTH_TOKEN`. A test error on staging shows in the right project and environment
- [ ] Uptime Kuma monitors `/healthz` of staging and production. Kuma runs somewhere other than the main VPS, or the reason is stated if running on the same VPS is accepted
- [ ] A nightly job runs `pg_dump` for production, encrypts with `BACKUP_AGE_RECIPIENT`, pushes to `BACKUP_R2_BUCKET` with a dedicated backup token, and deletes copies older than 30 days
- [ ] A failed backup job raises an alert, through Sentry or an email to the owner
- [ ] A restore document: download the backup, decrypt with the age secret key, restore into a DB
- [ ] A restore rehearsed once onto staging, recording the date and how long it took

## Comments

- 2026-11-25: deleted `scripts/setup-infra.sh` (the VPS infrastructure wizard) since this ticket is wontfix. Recover it from git history if moving to a VPS later.
