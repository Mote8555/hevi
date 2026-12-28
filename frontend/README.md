# hevi hevi frontend

This Next.js App Router project contains the shared responsive shell, server-rendered public catalogue, PostgreSQL-backed listing and enquiry API, and email/password account flow.

## Run locally

From the project directory:

```powershell
cd .\hevi\frontend
npm install
npm run dev
```

Open `http://localhost:3000`. To validate the app:

```powershell
npm run lint
npm run typecheck
npm run build
```

## Current boundaries

- Published catalogue entries are read from PostgreSQL. Category imagery is representative; supplier-provided listings and rates still need verification.
- Search filters submit as GET parameters so the current search can be bookmarked and shared.
- Guest enquiries are validated and saved with consent records by the server. Supplier notifications and a real supplier inbox are not implemented.
- Neon Managed Auth provides email/password registration, sign-in, password reset, verification callbacks, and protected account pages. Configure `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET` as server-only environment variables.
- Admin access is separately granted to verified Neon Auth users through the database `app_admins` allowlist. The protected `/admin` dashboard creates verified supplier records and immediately publishes listings; it does not create supplier login accounts or provide supplier workspaces.
- The enquiry form explicitly says the enquiry is not a booking. Availability and final terms are not confirmed.
- Payments, booking, supplier notifications, and a supplier-facing listing-management interface are not included. Admins can upload one optional primary JPEG, PNG, or WebP photo per listing to the private Neon `listing-images` bucket; see the root `install.md` for production setup.
- Legacy catalogue/category URLs redirect to the new route structure. Former workspace/demo URLs are not served and return 404.
