# Frontend Plan for hevi hevi

## 1. Goal and scope

Turn the current static prototype into a responsive equipment marketplace where people can discover listings and send enquiries, and suppliers can manage listings and respond with quotations. Keep the public catalogue search-engine-friendly, and make sure the frontend clearly distinguishes real inventory from sample content.

The current app has public pages and seven equipment categories, and its listing enquiry form submits to the backend. Renter, supplier, and admin workflows are not implemented; the former workspace previews and demo entry points are no longer served. The public pages are listed in the [README](./README.md) and [sitemap](./sitemap.xml).

## 2. Recommended frontend approach

Use **Next.js, React, and TypeScript**. Render public pages on the server for fast initial loads and search indexing; use interactive client components only where needed, such as filters, forms, dashboards, and quote editing.

Start with the existing visual language and CSS rather than redesigning everything at once. The current [sitehire.css](./assets/sitehire.css) can inform shared design tokens and component styles. Avoid adding global state management unless real product behavior calls for it; keep filter state in the URL and use local component state for short-lived interactions.

## 3. Information architecture

Organize the frontend around public discovery and distinct user workspaces:

### Public

- Home and search
- Catalogue with category, location, and equipment filters
- Seven category landing pages
- Listing detail page with supplier-provided information and enquiry form
- How it works, about, contact, report listing, privacy, and terms

### Renter

- Guest enquiry flow from a listing
- Optional account and enquiry history
- Quote review and, if supported by product rules, acceptance

### Supplier

- Business onboarding and profile
- Equipment and listing management
- Enquiry inbox
- Quotation creation and status

### Marketplace admin

- Supplier and listing review
- Report handling
- Basic enquiry and quote oversight

Use stable, readable routes such as `/equipment`, `/equipment/[category]`, and `/equipment/[category]/[listing]`. Preserve useful existing URLs with redirects or aliases. Before launch, settle the brand and domain naming—some current content uses “SiteHire” and some uses “hevi hevi”—and replace placeholder canonical URLs.

## 4. Work phases

### Phase 1 — Foundation and shared UI

- Establish the Next.js app structure, TypeScript conventions, and route layout.
- Create shared header, footer, navigation, breadcrumbs, buttons, form controls, listing cards, and status badges.
- Define design tokens for colors, typography, spacing, borders, and responsive breakpoints, based on the current site where appropriate.
- Ensure navigation works on small screens and clearly indicates the current section.

### Phase 2 — Public catalogue

- Build the home, catalogue, category, and listing detail pages.
- Make search and filters shareable through URL parameters, with clear result counts and empty states.
- Add pagination or “load more” when catalogue size warrants it.
- Show price units, location, equipment condition, delivery/operator details, and availability only when those values are known. Never imply that an enquiry reserves equipment.
- Add useful loading, no-results, and error states rather than showing blank sections.

### Phase 3 — Enquiry experience

- Build the listing enquiry form with contact method, project location, requested dates/duration, message, and required sharing consent.
- Provide clear inline validation, submission progress, success confirmation, and recoverable error states.
- Prevent accidental repeated submissions and avoid putting personal details in URLs or browser storage.
- Keep marketing consent separate from the consent needed to send an enquiry.
- Link the form to the selected listing and make it clear that an enquiry is not a booking.

### Phase 4 — Supplier, renter, and admin workspaces

- Build responsive dashboard shells with role-specific navigation.
- Supplier screens: listing status, equipment editing, enquiry details, and itemized quote preparation.
- Renter screens: enquiry history and quote review.
- Admin screens: listing review and report handling.
- Include empty, loading, error, expired-session, and access-denied states for each workspace.
- Treat frontend role checks as navigation and UX only; the API must enforce permissions.

### Phase 5 — Integration and launch readiness

- Connect pages to the API through typed request/response helpers.
- Replace all demo data and simulated actions; keep the demo clearly labeled or remove it from production navigation.
- Verify mobile behavior, keyboard use, screen-reader labels, and accessibility contrast.
- Add page titles, descriptions, canonical URLs, social metadata, structured listing data where appropriate, and a production sitemap.
- Confirm that legal copy, imagery rights/credits, and any location or availability claims are accurate.

## 5. Key quality checks

A frontend release should meet these practical checks:

- A visitor can find and open a listing from a category or search, including on mobile.
- Search/filter state survives refresh and can be shared as a URL.
- A visitor can submit an enquiry with valid consent and receives an understandable confirmation or error.
- Supplier and admin interfaces show only the actions appropriate to the current user, while the backend remains the authority for access.
- No sample price, listing, supplier, or availability is presented as verified inventory.
- Core pages work with keyboard navigation, visible focus, accessible form errors, and reduced-motion preferences.

## 6. Suggested delivery priority

Complete the foundation and public catalogue first, then enquiry submission, then supplier quotation workflows, and finally admin operations. This delivers the core marketplace journey without requiring a large dashboard build before the catalogue is real.
