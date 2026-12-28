# Install and run the Next.js app

The Next.js app uses PostgreSQL from server-side code. The browser calls Next.js API routes; it never connects directly to PostgreSQL.

## Requirements

- Node.js 20.19 or newer and npm
- PostgreSQL with `psql` available for applying migrations
- A PostgreSQL database hosted by Neon or another compatible provider

## 1. Create the database and connection strings

Create a PostgreSQL database and copy two connection strings from your provider:

- **Pooled connection** for app requests. This is configured as `DATABASE_URL`.
- **Direct connection** for migrations. This is configured as `DATABASE_URL_DIRECT` only in the migration shell or your secret manager.

Keep both strings private. Never add them to source control or a `NEXT_PUBLIC_*` variable. The `frontend/.gitignore` ignores local environment files.

## 2. Apply migrations

Set `DATABASE_URL_DIRECT` using your secret manager or secure shell environment. From the `hevi` directory, apply all migrations in numeric order:

```powershell
if ([string]::IsNullOrWhiteSpace($env:DATABASE_URL_DIRECT)) {
    throw "Set DATABASE_URL_DIRECT through a secret manager before applying migrations"
}
psql "$env:DATABASE_URL_DIRECT" -v ON_ERROR_STOP=1 -f ".\database\migrations\001_initial_schema.sql"
if ($LASTEXITCODE -ne 0) { throw "Initial schema migration failed" }
psql "$env:DATABASE_URL_DIRECT" -v ON_ERROR_STOP=1 -f ".\database\migrations\002_seed_reference_data.sql"
if ($LASTEXITCODE -ne 0) { throw "Reference data migration failed" }
psql "$env:DATABASE_URL_DIRECT" -v ON_ERROR_STOP=1 -f ".\database\migrations\003_listing_slugs_and_enquiry_duration_units.sql"
if ($LASTEXITCODE -ne 0) { throw "Listing and enquiry migration failed" }
psql "$env:DATABASE_URL_DIRECT" -v ON_ERROR_STOP=1 -f ".\database\migrations\004_application_admins.sql"
if ($LASTEXITCODE -ne 0) { throw "Application admin migration failed" }
```

Verify the reference data:

```powershell
psql "$env:DATABASE_URL_DIRECT" -v ON_ERROR_STOP=1 -c "SELECT role_code FROM roles ORDER BY role_code;"
psql "$env:DATABASE_URL_DIRECT" -v ON_ERROR_STOP=1 -c "SELECT slug, name FROM equipment_categories WHERE is_active ORDER BY name;"
```

The reference migration seeds roles and categories, but no equipment or listings. The public catalogue will show no results until real supplier, equipment, and published listing records are added.

The configured Neon production branch also contains an intentionally retained end-to-end test supplier, equipment record, and listing (`neon-e2e-verification-1bd390587f874768b17ffd35a0c47c0a`). The test listing is paused so it does not appear in public search; its synthetic enquiry is marked as spam, and its consent records are retained. Fresh databases do not include this fixture.

## 3. Configure the app

Create `frontend/.env.local` and add the pooled runtime URL:

```dotenv
DATABASE_URL="postgresql://<runtime-user>:<password>@<pooled-host>/<database>?sslmode=require"
NEON_AUTH_BASE_URL="<Managed Auth URL for this Neon branch>"
NEON_AUTH_COOKIE_SECRET="<random secret of at least 32 characters>"
```

The Neon branch must have Managed Better Auth enabled. Get its Auth URL from the branch settings and generate a new cookie secret (for example, `openssl rand -base64 32`). Add both values only to server-side environment settings; never use a `NEXT_PUBLIC_*` name. The `.env.local` file is ignored by Git.

For production, add the site origin to the branch's trusted domains and configure a custom SMTP provider. Enable email verification at sign-up, require verified email, and select the **OTP verification code** method; the app's `/auth/verify-email` page accepts that code. Test verification and password-reset messages before launch. Keep localhost access enabled only on development branches. Auth settings are managed per branch; preview/staging and production should use their matching Auth URL.

## 4. Provision listing image storage and prepare admin access

The repository's `neon.ts` declares the private `listing-images` bucket. From the repository root, inspect the currently linked branch and bucket changes before provisioning:

```powershell
neon config status
neon config plan
```

Only after confirming the linked branch is the intended environment, apply the bucket declaration:

```powershell
neon deploy
```

The bucket and its AWS-compatible credentials are branch-specific. Do not apply a production storage change until you have reviewed the plan. Set these server-only values in `frontend/.env.local` for local development and in Vercel's matching Production/Preview environment settings; retrieve them from that Neon branch:

```dotenv
AWS_ACCESS_KEY_ID="<branch storage access key>"
AWS_SECRET_ACCESS_KEY="<branch storage secret key>"
AWS_ENDPOINT_URL_S3="<branch S3 endpoint>"
AWS_REGION="<branch region>"
```

Never commit these values, place them in source control, or prefix them with `NEXT_PUBLIC_`. Use isolated Neon branches and matching storage credentials for Vercel Preview deployments.

After the initial Vercel deployment is available, sign up using an email you control and complete email verification. In the Neon SQL editor for that same branch, find the account ID:

```sql
SELECT id, email
FROM neon_auth."user"
WHERE lower(email) = lower('admin@example.com');
```

After confirming that the result is the verified account, grant it access:

```sql
INSERT INTO app_admins (auth_user_id)
VALUES ('<neon-auth-user-id>');
```

The `/admin` page and admin APIs require both a verified session and this database grant. Admin-created suppliers are marked verified only after explicit confirmation, and listings are published immediately. The dashboard stores an optional JPEG, PNG, or WebP primary photo (up to 4 MiB) in the private bucket; the app serves it only while its listing is published.

## 5. Install and launch

From the `hevi` directory:

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app provides:

- `GET /api/listings` with `q`, `category`, and `county` filters
- `GET /api/listings/{slug}` for a published listing
- `POST /api/enquiries` to validate and save an enquiry with consent records
- `POST /api/auth/*` and related methods proxied to Neon Managed Auth
- `/auth/sign-up`, `/auth/sign-in`, `/auth/forgot-password`, `/auth/reset-password`, and `/auth/verify-email`
- `/account`, protected by the Next.js auth proxy and a server-side session check

Listing search/detail pages read PostgreSQL on the server. An enquiry is committed together with its sharing and marketing consent records, and the form reports success only after the transaction commits.

## 6. Verify a production build

From `frontend`:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Set `DATABASE_URL` in the deployment platform's server-side secret settings before launching the deployed app. Do not set a database URL as `NEXT_PUBLIC_*`.

## 7. Deploy on Vercel

1. Push the reviewed launch commit to the Git provider connected to Vercel. In the Vercel dashboard, import the repository and set **Root Directory** to `frontend`. Let Vercel detect the Next.js framework.
2. Use Node.js 22.x or newer. Keep the detected npm install command (`npm ci` from `package-lock.json`) and build command (`npm run build`); leave the output directory at the Next.js default.
3. Before the production deployment, confirm that the isolated production Neon branch has the migrations applied and that the catalogue contains only verified listings. The configured production branch has a paused E2E test listing and synthetic enquiry/consent records; review and remove those separately if they should not be retained.
4. In Vercel project settings, add these environment variables for **Production**:
   - `DATABASE_URL`: pooled connection string for the production Neon branch.
   - `NEON_AUTH_BASE_URL`: Managed Auth URL for that same production branch.
   - `NEON_AUTH_COOKIE_SECRET`: a newly generated random secret of at least 32 characters.
   - `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, and `AWS_REGION`: credentials and endpoint for the `listing-images` bucket on that same branch.

   Do not add `DATABASE_URL_DIRECT` to the app runtime; use it only in a secure migration shell. Do not prefix server secrets with `NEXT_PUBLIC_`. Configure Preview deployments with separate non-production database and Auth values, or disable Preview deployments if no isolated environment is available.
5. Add the final production origin to the Neon Auth trusted domains, configure a custom SMTP provider, enable email verification, and test verification and password-reset mail. Keep localhost trusted only on development branches.
6. Add the custom domain in Vercel project settings and complete its DNS verification. Confirm the final HTTPS origin matches the Neon Auth trusted domain.
7. Deploy the production branch. In Vercel, verify the production deployment is ready, then smoke-test the homepage, catalogue, listing details, enquiry submission, sign-up, sign-in, email verification, password reset, and `/account`. Also confirm `/workspace/renter`, `/workspace/supplier`, `/workspace/admin`, `/mvp-demo.html`, and `/report-listing.html` return 404.

Removing the in-app workspace previews does not delete Vercel's Git-based Preview Deployments. Those deployments are managed separately in Vercel; keep their environment isolated from production.

## Scope and production notes

The admin dashboard supports manually granted admins creating verified supplier business records and immediately publishing equipment listings, with one optional primary photo per listing. It does not create supplier accounts or provide supplier workspaces, supplier inbox/notifications, payments, or booking. The former workspace and demo URLs return 404. Add rate limiting, monitoring, backup/restore verification, and privacy/consent review before exposing public enquiry submission to production traffic. Enquiries are stored but are not automatically delivered to suppliers.

The root `sitemap.xml` is a legacy placeholder using the reserved `.example` domain and old static routes; it is outside Vercel's `frontend` root directory. Do not submit it to search engines. Before launch, configure the real domain in the app's metadata and publish an up-to-date sitemap and `robots.txt` from the frontend.
