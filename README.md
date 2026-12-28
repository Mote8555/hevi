# SiteHire / hevi hevi

This repository contains a Next.js application for the construction equipment marketplace and its supporting design documentation.

## Next.js application

The app is in [`frontend/`](./frontend/) and uses PostgreSQL on the server. It currently supports:

- Public category and listing pages backed by published database listings.
- Search by query, category, and county.
- Guest enquiries saved with sharing and optional marketing consent in one database transaction.
- Neon Managed Auth email/password registration, sign-in, email verification, password reset, and sign-out.
- A protected `/account` page.
- A manually granted `/admin` dashboard for verified suppliers, immediately published equipment listings, and optional primary listing photos.

### Run locally

Requirements: Node.js 20.19 or newer and npm. Configure the database and Neon Auth environment variables by following [`install.md`](./install.md), then run:

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To run the frontend checks:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

## Database and backend

PostgreSQL migrations and seed data are in [`database/migrations/`](./database/migrations/). The Next.js API routes provide:

- `GET /api/listings` — published listings, optionally filtered by `q`, `category`, and `county`.
- `GET /api/listings/{slug}` — one published listing.
- `POST /api/enquiries` — validates and persists an enquiry and consent records.
- `/api/auth/*` — proxies authentication requests to Neon Managed Auth.

The category seed migration does not insert equipment or listings. A new database will have an empty public catalogue until an admin adds verified suppliers and publishes listings. See [`database/README.md`](./database/README.md) for migration, first-admin, and storage setup instructions, and [`databaseguide.md`](./databaseguide.md) for the schema design.

Keep database and auth secrets server-side; never commit them or expose them through `NEXT_PUBLIC_*` variables. [`install.md`](./install.md) explains local configuration and deployment setup.

## Current limitations

- Admin access is controlled by a database allowlist; the dashboard does not create supplier login accounts or provide renter/supplier workspaces.
- There is no supplier listing-management interface, moderation workflow, or supplier enquiry inbox/notification system.
- Enquiries are stored, but are not automatically delivered to suppliers.
- Booking, availability calendars, and payment processing are not implemented.
- Add production abuse controls, monitoring, backup/restore verification, and privacy/consent review before handling public production traffic.

## Removed demo URLs

The former workspace previews and demo entry points are no longer served. Requests to `/workspace/*`, `/mvp-demo.html`, and `/report-listing.html` return 404. Legacy catalogue and category URLs that have a production equivalent continue to redirect to the current routes.

The Next.js app and its setup steps are documented in [`frontend/README.md`](./frontend/README.md) and [`install.md`](./install.md). The original design plan is in [`frontendPlan.md`](./frontendPlan.md).
