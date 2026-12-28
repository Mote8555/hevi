# Database migrations

This folder contains the executable PostgreSQL schema corresponding to [`../databaseguide.md`](../databaseguide.md). It is designed for Neon PostgreSQL and can also be applied to a compatible local PostgreSQL instance.

## What is included

- `migrations/001_initial_schema.sql` creates the core tables, constraints, indexes, and quotation immutability triggers.
- `migrations/002_seed_reference_data.sql` seeds the three role definitions and the seven catalogue categories used by the website.
- `migrations/003_listing_slugs_and_enquiry_duration_units.sql` adds stable listing slugs and preserves enquiry duration units.
- `migrations/004_application_admins.sql` adds the application-admin allowlist and audit log.

The Next.js app provides server-side APIs for published listing reads, public enquiries, and admin-managed suppliers and listings. Listing photos are stored in a private Neon Object Storage bucket and served only for published listings.

## Applying to a new database

Use the direct Neon connection string for schema changes. Keep it in a secret manager or the current shell environment, never in source control or client-side code. From the `hevi` directory:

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

Do not paste a real connection string into a committed file or command history. Prefer setting it through the deployment platform's secret manager. Each migration runs in a transaction and should be applied once, in numeric order, to each environment. Keep the migration files unchanged after applying them to a shared database.

The app reads `DATABASE_URL` only in server-side code. Use a pooled connection string for runtime queries and the separate direct connection string above only for migrations. The seed migration creates categories and roles, not equipment or published listings, so the public catalogue remains empty until real supplier, equipment, and published listing records are provisioned.

## Granting the first application admin

1. Deploy the app and create an account with the email address that should administer the marketplace. Verify that email.
2. In the Neon SQL editor for the same branch, look up that account's Neon Auth ID:

   ```sql
   SELECT id, email
   FROM neon_auth."user"
   WHERE lower(email) = lower('admin@example.com');
   ```

3. Confirm the result is the verified account you control, then grant access using the returned ID:

   ```sql
   INSERT INTO app_admins (auth_user_id)
   VALUES ('<neon-auth-user-id>');
   ```

The app requires both a verified Neon Auth session and a matching `app_admins` row. Do not grant admin access based only on an unverified email. To revoke access, delete that account's row from `app_admins`.

## Listing image storage

The repository's `neon.ts` declares a private `listing-images` bucket. Provision it on the intended Neon branch with `neon deploy` (or review `neon config plan` before applying). Do not apply this to production until you have checked the linked branch and reviewed the plan. The AWS-compatible storage credentials are branch-specific; add `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, and `AWS_REGION` as server-only Vercel environment variables for the matching environment/branch. For local development, use the matching branch credentials in the ignored `frontend/.env.local`. Never commit these values or prefix them with `NEXT_PUBLIC_`.

The admin interface accepts one optional JPEG, PNG, or WebP primary image per listing, up to 4 MiB. The object bucket is private; the app serves an image only when its listing is published.

## Before public production use

1. Use a least-privilege runtime database role and keep it separate from the migration role.
2. Add request rate limiting and monitoring for the public enquiry endpoint.
3. Keep admin access restricted to verified users explicitly granted in `app_admins`; review the audit log when investigating supplier/listing changes.
4. Review consent wording, privacy retention, and business rules before handling production customer data.
5. Add database-backed integration checks for migrations and the enquiry/consent transaction before production release.
