# Database migrations

This folder contains the executable PostgreSQL schema corresponding to [`../databaseguide.md`](../databaseguide.md). It is designed for Neon PostgreSQL and can also be applied to a compatible local PostgreSQL instance.

## What is included

- `migrations/001_initial_schema.sql` creates the core tables, constraints, indexes, and quotation immutability triggers.
- `migrations/002_seed_reference_data.sql` seeds the three role definitions and the seven catalogue categories used by the website.
- `migrations/003_listing_slugs_and_enquiry_duration_units.sql` adds stable listing slugs and preserves enquiry duration units.

The Next.js app now provides the first server-side API for published listing reads and public enquiries. It does not provide authentication, listing administration, or image storage.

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
```

Do not paste a real connection string into a committed file or command history. Prefer setting it through the deployment platform's secret manager. Each migration runs in a transaction and should be applied once, in numeric order, to each environment. Keep the migration files unchanged after applying them to a shared database.

The app reads `DATABASE_URL` only in server-side code. Use a pooled connection string for runtime queries and the separate direct connection string above only for migrations. The seed migration creates categories and roles, not equipment or published listings, so the public catalogue remains empty until real supplier, equipment, and published listing records are provisioned.

## Before public production use

1. Use a least-privilege runtime database role and keep it separate from the migration role.
2. Add request rate limiting and monitoring for the public enquiry endpoint.
3. Implement authentication and authorization before adding supplier/admin workflows or private renter data.
4. Review consent wording, privacy retention, and business rules before handling production customer data.
5. Add database-backed integration checks for migrations and the enquiry/consent transaction before production release.
