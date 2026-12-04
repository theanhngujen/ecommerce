# Spec: M0 + M1 — System foundation and product catalogue

**Status:** resolved

Sources: `docs/project-overview.md` and the requirements clarification session of 2026-10-21. This is the first spec in the M0 → M9 roadmap of phase 1 (opening for sale).

## Problem Statement

A business importing and retailing branded goods (footwear, clothing, watches, bags, fragrance) has no website. Before it can sell anything, it needs two things:

- **Staff** need one central place to manage brands, categories, products, variants, prices and images. Each product group has different attributes: shoes have size systems, fragrances have volume and concentration, watches have movements. The system must not force every product into one shared set of fields. Price editing must be limited to the right people, and it must always be possible to trace who changed what.
- **Customers** must be able to browse, search and filter products on their phones without signing in. Search must work in Vietnamese without diacritics, by name, by code, by brand. Customers see each variant clearly (colour, size, volume) and its price, along with the origin information and policies the business publishes.

There is also no technical foundation yet: accounts, permissions, action history, file storage, backups, monitoring. Every later milestone (stock, purchasing, deposits, payments) builds on this foundation. One person develops and operates it, so the foundation must have few parts and be easy to run.

## Solution

After this milestone, the product has:

- **A customer website** (Nuxt, SSR, mobile first): a minimal home page, category pages, brand pages, search, product detail pages, content pages (about, import/inspection process, policies), and sign-up / sign-in / forgotten password.
- **An admin** at `/admin` (Nuxt SPA): staff sign-in, managing staff and roles, managing brands, categories and each product group's attribute schema, editing products and variants, uploading images and documents, editing content pages, viewing the audit log.
- **The API** (Express) is the single source of truth.
  - JWT authentication: short-lived access tokens, refresh tokens with rotation that can be revoked.
  - Customers and staff use two separate authentication domains.
  - Permission-based authorisation.
  - Every sensitive action writes the audit log.
- **Infrastructure**:
  - Three environments, local, staging, production, running Docker Compose on a VPS behind Caddy. (2026-11-12: the temporary demo runs on Netlify + Render + Neon + R2, see `docs/adr/0011-trien-khai-demo-netlify-render-neon.md`; the VPS remains the target for real sales.)
  - Images and documents stored on S3-compatible object storage (R2).
  - A nightly Postgres backup, encrypted and pushed to R2.
  - Error monitoring with Sentry, health checks through `/healthz`.

This milestone has **no stock and no purchasing yet**. Product pages show prices and variants, but not availability or pre-order status; that belongs to M2 and M4.

## User Stories

### Customers: browsing and searching products

1. As a customer, I want to view the product catalogue without signing in, to learn about products before deciding to buy.
2. As a customer, I want to browse products by product group (footwear, clothing, watches, bags, fragrance), to see only the kind of goods I care about.
3. As a customer, I want to browse products by brand, to see all of a brand I trust.
4. As a customer, I want to search product names in Vietnamese without diacritics (typing "giay da" still finds "giày da"), so I don't have to type diacritics on my phone.
5. As a customer, I want to search by model code or SKU, to find exactly the model I saw elsewhere.
6. As a customer, I want results even when I make small typos or type only part of a name, so I don't hit a "not found" page.
7. As a customer, I want to filter by price range, to see only goods within my budget.
8. As a customer, I want to filter by product-group-specific attributes (shoe size, colour, fragrance volume, bag material, watch movement type), to narrow down to exactly what I need.
9. As a customer, I want filters to show only the attributes that apply to the product group I'm viewing, so I'm not confused by meaningless options.
10. As a customer, I want to sort results by newest or by price ascending/descending, to compare easily.
11. As a customer, I want lists paged and fast to load on my phone, to browse comfortably over 4G.
12. As a customer, I want the product card to show the lowest price among the variants ("từ 2.500.000 ₫", from 2,500,000 ₫) and the struck-through brand price if any, to judge quickly.

### Customers: product detail

13. As a customer, I want to see several large product images, to look closely before buying.
14. As a customer, I want to choose a variant (colour, size, volume) and see that variant's price, SKU and image, to know exactly what I'm looking at.
15. As a customer, I want variant selection to allow only combinations that exist (e.g. size 40 only in black), so I don't pick a combination that doesn't exist.
16. As a customer, I want to see the brand price and sale price of each variant, to know how much cheaper than the brand price I'm buying.
17. As a customer, I want to see the product group's characteristic specs (watch dial, movement, fragrance concentration, scent family, bag dimensions, included accessories), to compare.
18. As a customer, I want to see the size chart and size guide for shoes and clothing, to choose a good fit.
19. As a customer, I want to see usage and care instructions, to use the product properly.
20. As a customer, I want to see the origin information published by the business, clearly distinguished from commitments backed by evidence, to know how much to trust it.
21. As a customer, I want to see a warranty only when that product has a warranty commitment backed by documents, so I'm not misled into thinking every product has an official warranty.
22. As a customer, I want links to the return and warranty policies that apply to the product, to understand the conditions before buying.
23. As a customer, I want each variant to have its own shareable link, to send the exact model to friends.

### Customers: content and account

24. As a customer, I want to read the business's about page and import/inspection process, to trust the source of goods.
25. As a customer, I want to read the privacy, return, warranty, delivery and deposit policies, to know my rights.
26. As a customer, I want to see the business's legal information and the Ministry of Industry and Trade notification logo in the footer, to be reassured this is a legitimate website.
27. As a customer, I want to sign up with email and password, with a consent checkbox for the personal data processing policy, to manage my purchase information later.
28. As a customer, I want to receive an email verification email after signing up, to prove the email is mine.
29. As a customer, I want to sign in and stay signed in on my phone for many days, so I don't have to sign in again constantly.
30. As a customer, I want to reset my password by email when I forget it, to recover my account.
31. As a customer, I want every other device to be signed out when I change my password, to be safe if my account was ever exposed.
32. As a customer, I want to sign out of the current device, so nobody using my device can access my account.

### Staff: accounts, permissions and history

33. As the owner, I want a first owner account created when the system is installed, to start administering.
34. As the owner, I want to create staff accounts and assign one or more roles (owner, sales, warehouse, accountant), so one person can cover several jobs in the early stage.
35. As the owner, I want staff to be unable to sign up by themselves, so only people I allow can enter the admin.
36. As the owner, I want to lock a staff account and have all their sessions invalidated immediately, to handle staff leaving.
37. As the owner, I want role changes to take effect on the staff member's next request, so there is no permission gap.
38. As a staff member, I want the admin session to expire after a work shift, to reduce the risk of forgetting to sign out.
39. As a staff member, I want to see and use only the features my roles allow, so I don't act by mistake outside my responsibilities.
40. As the owner, I want customer account tokens never to access the admin API, even with the same email as a staff member, to keep the two domains apart.
41. As the owner, I want every sensitive action (editing prices, creating/editing/deleting products, changing roles, locking staff, editing policy content) recorded: who did it, when, what it looked like before and after, to look things up when mistakes happen.
42. As the owner, I want to view and filter the audit log by person, entity type and time, to investigate quickly.
43. As the owner, I want nobody to be able to edit or delete the audit log, not even the owner, so it has value as evidence.

### Staff: catalogue

44. As a catalogue staff member, I want to manage brands (name, slug, logo, description), so customers can browse by brand.
45. As a catalogue staff member, I want to manage a category tree with subcategories (e.g. Footwear > Sneakers), to organise goods.
46. As the owner, I want each product group to have its own attribute schema (name, data type, required or not, allowed values, unit, product or variant level, whether used as a filter), so information fits each kind of goods.
47. As a staff member, I want the system to refuse to save products missing required attributes or with values invalid under the schema, and to say clearly which field is wrong, so data stays clean.
48. As a staff member, I want to create products as drafts, preview them, then publish, so customers don't see unfinished products.
49. As a staff member, I want to hide or archive a product without losing history, to stop showing goods no longer sold.
50. As a staff member, I want to create a product's variants from its variant-level attributes (colour × size), each with a unique SKU, to manage the exact items customers buy.
51. As a staff member, I want the system to reject two variants with the same attribute combination or the same SKU, so there are no duplicates.
52. As a staff member with price permission, I want to set the sale price and brand price for each variant, so customers see the difference from the brand's official retail price.
53. As the owner, I want only people with price permission to change prices, and the sale price never to exceed the brand price, to avoid mistakes.
54. As a staff member, I want to write the description, usage/care instructions, size chart and published origin information for each product, so the product page is complete.
55. As a staff member, I want to attach the applicable policies (returns, warranty) to a product, so customers read the right policy for that item.
56. As a staff member, I want to mark a product "ground shipping only" (fragrance), so later shipping milestones can use it.
57. As a staff member, I want to upload several images to a product, order them and attach images to specific variants, so the image changes when the customer changes colour.
58. As a staff member, I want the system to reject files that are not images or exceed the allowed size, so the website is not slowed down.
59. As a staff member, I want to attach internal sourcing documents to a product, viewable only by people with permission through time-limited links, to keep evidence without publishing partners' documents.
60. As a staff member, I want to write and publish content pages (about, import process, policies), to update them without a developer.

### Operations and SEO

61. As the owner, I want product and category pages to be read well by search engines (server rendering, sitemap, Product structured data), to get customers from Google.
62. As the operator, I want data backed up nightly, encrypted and stored off the server, with a restore procedure tried on staging, so no data is lost when the server fails.
63. As the operator, I want API and website errors sent to Sentry and uptime checks, to know about incidents before customers report them.
64. As the operator, I want a staging environment with a DB separate from production, so the customer can review each milestone before it goes live.
65. As the operator, I want every code push to be linted, typechecked, tested, built into images and deployed automatically, to release safely working alone.
66. As the future developer of the mobile app, I want the same authentication API to work for mobile (refresh token sent in the body instead of a cookie), so sign-in doesn't need rewriting.

## Implementation Decisions

### Architecture and organisation

- A pnpm monorepo with 3 parts:
  - **api**: Express + TypeScript.
  - **web**: Nuxt, containing both the customer website and `/admin`.
  - **shared**: Zod schemas, types, status constants. This is the shared API contract: Express uses it to validate input, Nuxt to define types and validate forms.
- REST-style API. Two spaces, `/api/*` (public and customer) and `/api/admin/*` (staff). Uniform error codes and error structure, with per-field validation errors.
- PostgreSQL + Prisma. Extensions `unaccent` and `pg_trgm` enabled. Search queries needing specific SQL are written as raw SQL through Prisma.
- pg-boss as the background job queue: sending email, cleaning up expired tokens. No Redis.
- Nuxt renders the website with SSR, applying short-cache `routeRules` to category and product pages. `/admin/**` sets `ssr: false`.
- Caddy as reverse proxy, handling HTTPS. Nuxt and the API run on the same domain.

### Authentication module (customers and staff)

- Two separate tables `customer` and `staff`. The two domains' JWTs are signed with **different audiences**. The `/api/admin/*` middleware accepts only the staff audience.
- Access tokens live 15 minutes. The payload holds only the identifier and audience, **no permissions**.
- Refresh tokens live 30 days for customers, 12 hours for staff. Tokens are stored hashed in a refresh token table, with a `family_id`.
  - Each refresh: issue a new token, invalidate the old one (rotation).
  - A used token being reused: revoke the whole family.
  - Changing the password, locking the account or changing roles: revoke all of that person's refresh tokens.
- The token channel follows the header `X-Client: web|mobile`:
  - **web**: the refresh token is in an httpOnly, Secure, SameSite=Strict cookie whose path is only the refresh endpoint. The access token is returned in the body and kept in memory by the client.
  - **mobile**: the refresh token is returned and received in the body.
- Passwords hashed with argon2id. Sign-in and forgotten password are rate limited. Error messages do not reveal whether an email exists.
- Customers: sign-up (consent to the personal data policy is a required tick, storing the consent time and policy version), email verification (not blocking use), forgotten/reset password with a time-limited single-use token.
- Staff: no sign-up. The first owner is created by a seed command or CLI at installation. Other staff are created by people with `staff.manage`. The staff table leaves room for 2FA but it is not enabled.

### Authorisation module (RBAC)

- Four fixed roles: `owner`, `sales`, `warehouse`, `accountant`. Each role is a set of permissions defined in code. A staff member can have several roles.
- M0/M1 permissions: `staff.manage`, `catalog.edit`, `price.edit`, `media.upload`, `document.view`, `content.edit`, `audit.view`, `commitment.edit` (creating evidence-backed commitments and managing commitment types; owner only by default). Owner has all of them. Later milestones add permissions such as `stock.adjust` or `refund.approve`.
- On each request, permissions are computed from the current roles read from the DB, so changes take effect immediately.
- Admin endpoints declare the permission they need. Missing it returns 403 with a uniform error code.

### Audit log module

- An append-only table, each row holding: the actor (staff), action, entity type and id, before/after data (or a diff), IP, user agent, time.
- Audit records are written **in the same transaction** as the business change.
- No endpoint to edit or delete the audit log. The read endpoint requires `audit.view`, filterable by person, entity type and time range.
- Actions that must be recorded in this milestone: creating/editing staff, changing roles, locking/unlocking staff (staff are never deleted, only locked), price changes (recorded as a separate action `price.change` with the variant, old price, new price), creating/editing/publishing/archiving products and variants, editing attribute schemas, editing and publishing content pages, viewing private documents.

### Catalogue module

- **Brand**: name, unique slug, logo, description, visibility.
- **Category**: a parent–child tree, unique slug. Each category belongs to a **product group** (footwear, clothing, watches, bags, fragrance). The attribute schema is attached to the product group; subcategories inherit it.
- A product group's **attribute schema** is a list of attribute definitions. Each definition has:
  - a stable key, a Vietnamese label;
  - type `enum | multi_enum | text | number | boolean`;
  - required or not, a list of allowed values (for enum types), a unit (for number);
  - level `product | variant`;
  - whether it is used as a filter, display order.

  The schemas for the 5 product groups are seeded from the table in section 3.1 of `docs/project-overview.md`.

- Changing a schema already used by products: adding an optional attribute is always allowed. Adding a required attribute, removing an attribute or removing enum values while products violate it is rejected, with the list of affected products.
- **Product**:
  - General information: brand, category, name, slug, model code, description, usage/care instructions, size chart (structured table content).
  - **Published origin information** and **evidence-backed commitments** are two separate fields. An evidence-backed commitment records the commitment type (e.g. "bảo hành chính hãng", official warranty) and a reference to an internal document.
  - No separate warranty field: a warranty only shows as an evidence-backed commitment of a warranty type (ADR 0005). Commitment types are a closed, seeded list, managed with `commitment.edit`. Commitments attach at product level. A document referenced by a commitment cannot be deleted.
  - Product-level attributes stored as JSONB, validated against the schema.
  - A `ground_shipping_only` flag. Links to the applicable policy pages.
  - Status `draft | published | archived`.
- **Variant**:
  - SKU unique across the system. Variant-level attributes stored as JSONB, validated against the schema, and this combination is unique within the product.
  - `price` and `compare_at_price` stored as integer VND, VAT included. Constraints: `price > 0`; `compare_at_price` empty or `>= price`.
  - Display order, status on sale / discontinued.
- A `published` product must have at least one variant on sale and at least one image. The last on-sale variant of a `published` product cannot be discontinued; to stop selling, archive the product. Likewise, the last image of a `published` product cannot be removed.
- Product status transitions: Draft → Published, Draft → Archived, Published → Archived, Archived → Draft. No direct unpublish back to Draft; archiving is the only way to take a product off the website.
- Changing `price` or `compare_at_price` requires `price.edit`, separate from `catalog.edit`. Someone with only `catalog.edit` sending a price change gets 403.

### Media module

- An abstract storage interface with the operations: upload a file, build a public URL, build a time-limited signed URL, delete. Production uses R2 (S3-compatible); tests store in memory.
- Two buckets:
  - **public**: product images, brand logos, served through a CDN.
  - **private**: sourcing documents. Only accessible through time-limited signed URLs, issued to people with `document.view`, each issue written to the audit.
- Uploads go through the API. The API checks the real MIME type from the file content (not trusting the extension) and limits size. Images accept jpeg, png, webp; documents also accept pdf.
- Images belong to a product, are ordered, and optionally attach to one or more variants. They have alt text.

### Content module

- Content pages have: slug, title, rich text/markdown content, kind (about, process, policy), draft/published status, versions.
- Each publish creates a new version, keeping the old ones. Reason: customer consent and orders in later milestones must reference exactly the policy version in force at that time.
- The business's legal information and the Ministry of Industry and Trade logo are system configuration, shown in the footer.

### Search and browsing module

- The public product list endpoint takes the parameters:
  - keyword;
  - brand, category (including subcategories);
  - price range, compared against on-sale variant prices;
  - attribute filters marked `filterable` in the schema;
  - sort `newest | price_asc | price_desc`;
  - paging.

  Only `published` products are returned.

- Keyword search:
  - Normalise away diacritics with `unaccent`, using full-text combined with trigram similarity over product name, brand name and model code.
  - Exact or prefix SKU matches are ranked first.
  - Matching indexes: GIN on the tsvector and trigrams. The tsvector is updated when a product or variant changes.
- Results come with filter **facets** (selectable attribute values, count per value) for the product group being viewed, plus the lowest and highest product price.
- The product detail endpoint by slug returns: product information, the attribute schema used to display labels, the variant list with attribute combinations, prices, images, and linked policies. The variant is chosen through an SKU parameter in the URL.

### SEO

- Product and category pages are server rendered, with meta tags and canonical. A sitemap is generated from `published` products.
- schema.org Product/Offer structured data with VND prices. `availability` is not declared until M2.

### Infrastructure and operations

- Docker Compose for local; staging and production share a VPS with separate DBs and buckets.
- CI (GitHub Actions): lint, typecheck, test (Testcontainers), build images pushed to GHCR, deploy over SSH + `docker compose pull`. Prisma migrations run as a separate step before the app starts.
- JSON logs with pino, a request id per request. Sentry for both API and Nuxt. `/healthz` checks the DB connection; Uptime Kuma monitors this endpoint.
- A nightly `pg_dump`, encrypted then pushed to a separate R2 bucket, kept 30 days. A documented restore procedure, tried once on staging in this milestone.
- An abstract email sending interface: production uses a transactional email provider, tests use an in-memory recorder. Emails are sent through a pg-boss job.

## Testing Decisions

- **A good test** checks only externally visible behaviour: send an HTTP request, then check status, body and later behaviour through the API. No asserting on internal services or repositories, no asserting on table structure. Tests must stay green through internal refactors.
- **The only seam** (agreed with the user): Express's HTTP API, called in-process through supertest, running on **real PostgreSQL through Testcontainers** (with `unaccent` and `pg_trgm`). Two external dependencies are replaced by in-memory fakes, injected through app configuration:
  - storage;
  - email sending (mailer). Tests read "sent" emails, such as verification or password reset links, from this fake.
- Code is developed with `/tdd`, one red-green slice at a time.
- Behaviours that must be tested:
  - **Authentication:** sign-up (including rejection without consent), sign-in, refresh with rotation, reusing an old refresh token revokes the whole family, changing password revokes sessions, locking staff makes refresh fail, both the `web` (cookie) and `mobile` (body) channels, sign-in rate limiting.
  - **Domain separation:** a customer token calling `/api/admin/*` gets 401/403.
  - **Authorisation:** missing permission gives 403. Role changes take effect immediately for access tokens still valid. `catalog.edit` without `price.edit` cannot change prices.
  - **Audit:** a price edit creates a record with the old and new price. A failed or rolled-back action leaves no audit record. There is no way to edit or delete audit records.
  - **Attribute schema:** missing required fields, wrong types, invalid enum values return per-field errors. Changing a schema with violating products is rejected with the product list.
  - **Variants:** duplicate SKU, duplicate combination, `compare_at_price < price` are all rejected. Publishing a product without variants or without images is rejected.
  - **Search:** "giay" finds "Giày". Searching by SKU puts that SKU first. Price filtering uses variant prices. Facets match the product group. Draft or archived products do not appear.
  - **Media:** wrong MIME type or oversized files are rejected. Private document signed URLs are only available with `document.view`, and each issue writes an audit record.
  - **Content:** publishing creates a new version, old versions stay readable.
- Each test gets a clean DB: one container for the whole run, each test in its own schema or truncated beforehand. Data is built with builders or factories through the API itself, or minimal seeds.
- There is no test precedent in the repo since this is a new project; this spec's tests set the precedent for later milestones.
- No Nuxt or E2E tests in this milestone. Playwright starts in M3, with the purchase flow.

## Out of Scope

- Stock, the stock ledger, in stock/out of stock/pre-order status on product pages (M2, M4).
- Importing products, variants and opening stock by CSV/Excel, bulk image upload matched by SKU (end of M2).
- Cart, checkout, reservation, PayOS payments (later switched to ZaloPay, ADR 0009, then VNPAY, ADR 0010), shipping quotes, two-level province/ward addresses (M3).
- Pre-orders, deposits, pre-order campaigns (M4). Vouchers (M5). Order cancellation, refunds, returns, warranty, support tickets (M6). Reports (M7). Chatbot (M8).
- Order lookup for customers without an account through email OTP (M3).
- Customer requests to delete personal data (recorded for the after-sales milestone).
- 2FA for staff, owner-defined roles, Zalo ZNS, Google sign-in.
- Automatic sales by brand or category. Product reviews, wishlists (phase 2).

## Further Notes

- The project folder is **not a git repo yet** and has no remote. The CI/CD step needs a GitHub repo (for Actions and GHCR), even though tickets stay as local markdown. `git init` and a remote are needed before the infrastructure ticket.
- Terms in this spec follow `GLOSSARY.md` at the repo root; hard-to-reverse decisions are recorded in `docs/adr/` (2026-10-22).
- The category tree's roots are the 5 product groups; gender (Men / Women / Unisex) is a product-level attribute in every product group's schema, and the Men/Women menus are search pages filtered by gender (ADR 0004). Collections (grouping products from several product groups) come later.
- Hiding a brand or category only removes it from menus and its own page; published products inside still show in search and elsewhere.
- The brand price is the brand's official retail price, not a pre-promotion price; promotional discounts belong to the promotions milestone. The owner needs to confirm that the way the brand price is shown complies with the law on pricing and promotions.
- Decided (2026-10-21) how images are processed on upload: generate the webp sizes with sharp right at upload, keeping the original too. No dependency on a CDN's paid image transformation features.
- Content the owner provides is still open: the origin and warranty policies, the policy pages' content, the legal information and notifying the Ministry of Industry and Trade about the website. The system only provides a place to write and display it, it does not fill in content itself.
- The choice of transactional email provider (Resend, SES, SMTP) sits behind the mailer interface and can be decided in the email ticket.
