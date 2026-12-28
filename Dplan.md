# hevi hevi --- Database and Backend Implementation Plan

**Document status:** Updated planning baseline\
**Database provider:** Neon\
**Database engine:** PostgreSQL\
**Initial market:** Kenya\
**Platform currency:** Kenyan shilling (KES)\
**Scope:** First production-ready database release

------------------------------------------------------------------------

## 1. Project objective

Build the foundational data layer for **hevi hevi**, a marketplace that
connects people or organizations looking to hire construction equipment
with equipment suppliers.

The first release must support:

1.  User registration and authentication.
2.  User roles: admin, supplier, renter and guest.
3.  Supplier business registration and supplier account membership.
4.  Equipment categories.
5.  Individual equipment assets and quantity-based inventory.
6.  Public equipment listings and listing photographs.
7.  Enquiries from registered renters and guests.
8.  Contact information and consent records.
9.  Quotations with itemized charges, totals and status tracking.

The design should be practical for an initial Kenya launch while leaving
room for future growth.

## 2. Confirmed product decisions

  -----------------------------------------------------------------------
  Area                                Decision
  ----------------------------------- -----------------------------------
  Authentication                      Email, password and phone number

  Roles                               Admin, supplier, renter and guest

  Supplier accounts                   A business may have multiple linked
                                      supplier accounts; all have the
                                      same supplier permissions

  Inventory                           Support both individual physical
                                      assets and quantity-based inventory

  Enquiries                           Both registered users and guests
                                      may submit enquiries

  Quotations                          Support equipment hire, transport,
                                      operator, fuel, additional
                                      services, discounts and
                                      configurable tax

  Currency                            KES

  Initial market                      Kenya
  -----------------------------------------------------------------------

### 2.1 Interpretation of supplier permissions

Supplier accounts linked to the same business will have equal
supplier-level capabilities. There will be no separate supplier owner,
manager or staff permission tiers in this release.

The system should still record who created or changed a business record.
This is an audit trail, not a permission hierarchy.

### 2.2 Guest identity

A guest is not required to create a permanent user account to submit an
enquiry. Guest contact details belong to the enquiry record. If the
guest later registers, account linking can be introduced through a
verified process; do not automatically merge records based only on
matching email addresses or phone numbers.

## 3. Recommended technical architecture

### 3.1 Core stack

-   **Database:** Neon-hosted PostgreSQL.
-   **Application backend:** Node.js with TypeScript.
-   **Database access:** Drizzle ORM or Prisma. Select one before
    implementation and use it consistently.
-   **Validation:** Zod or an equivalent schema-validation library.
-   **Images:** S3-compatible object storage or another dedicated
    media-storage service.
-   **Authentication:** Secure server-side session or token-based
    authentication, with password hashing and phone verification.
-   **Migrations:** Version-controlled SQL or ORM-generated migrations.

Neon hosts the PostgreSQL database; it does not replace the application
backend, authentication implementation, or image-storage service.

### 3.2 High-level architecture

``` text
Web / Mobile Client
        |
        v
Application API (Node.js + TypeScript)
        |
        +---- Authentication and authorization
        |
        +---- Business and equipment services
        |
        +---- Enquiry and quotation services
        |
        +---- Image storage service
        |
        v
Neon PostgreSQL
```

The client must not connect directly to Neon using privileged database
credentials. All business operations should pass through the application
API.

## 4. Neon environment strategy

Use separate Neon branches or projects for isolated environments.
Recommended initial setup:

  -----------------------------------------------------------------------
  Environment             Purpose                 Data policy
  ----------------------- ----------------------- -----------------------
  Development             Local development and   Synthetic/test data
                          feature work            

  Staging                 Integration testing and Synthetic or sanitized
                          release verification    data

  Production              Live marketplace        Real customer and
                                                  business data
  -----------------------------------------------------------------------

A three-environment setup is the recommended default. If cost or
operational simplicity requires a smaller initial setup, development and
staging can temporarily share a non-production Neon project, but
production must remain isolated.

### 4.1 Connection strings

-   Use the Neon pooled connection string for application traffic where
    the deployment model benefits from connection pooling.
-   Use a direct connection string for schema migrations and operations
    that require a direct database connection.
-   Keep credentials in environment variables or a managed secrets
    store.
-   Never commit database URLs, passwords or API secrets to Git.
-   Use separate credentials and least-privilege database roles where
    practical.

Example environment variables:

``` env
DATABASE_URL="postgresql://...pooled-connection..."
DATABASE_URL_DIRECT="postgresql://...direct-connection..."
```

These are illustrative names, not real credentials.

### 4.2 Branch and migration discipline

1.  Develop schema changes against the development database.
2.  Generate and review migrations.
3.  Apply migrations to staging.
4.  Run automated tests and a release smoke test.
5.  Apply the approved migration to production.
6.  Keep migration history in version control.

Do not rely on manually editing production tables as the normal
schema-change process.

## 5. Data model overview

The following is the recommended logical model. Exact column types and
naming conventions should be finalized during implementation.

``` text
users
  |---- user_roles
  |
  |---- supplier_memberships ---- supplier_businesses
  |
  |---- enquiries
  |---- quotations (created_by / issued_by)
  |
supplier_businesses
  |---- equipment
  |---- listings
  |
equipment_categories
  |---- equipment
  |
equipment
  |---- listings
  |
listings
  |---- listing_images
  |---- enquiries
  |
enquiries
  |---- enquiry_consent_records
  |---- quotations
  |
quotations
  |---- quotation_versions
           |---- quotation_items
```

A listing is the public marketplace offer. Equipment is the supplier's
inventory record. Keeping these concepts separate allows one physical
asset or a quantity-based inventory record to be managed independently
from its public listing.

## 6. Proposed database tables

### 6.1 `users`

Stores registered accounts.

Suggested columns:

  -----------------------------------------------------------------------
  Column                              Purpose
  ----------------------------------- -----------------------------------
  `id`                                UUID primary key

  `full_name`                         User's display/legal name

  `email`                             Login and contact email; nullable
                                      only if product rules later permit
                                      phone-only accounts

  `phone_number`                      Phone contact and verification
                                      target

  `password_hash`                     Secure password hash; never store
                                      plaintext passwords

  `email_verified_at`                 Email verification timestamp

  `phone_verified_at`                 Phone verification timestamp

  `status`                            Active, pending verification,
                                      suspended or disabled

  `created_at`, `updated_at`          Audit timestamps
  -----------------------------------------------------------------------

Recommended constraints: - Normalize email addresses before uniqueness
checks. - Store phone numbers in a consistent international format, such
as E.164. - Add unique indexes for normalized email and phone number
when present. - Never return password hashes through API responses.

### 6.2 `roles` and `user_roles`

Use a role lookup table and a user-role join table rather than embedding
role names in application logic.

Initial roles: - `admin` - `supplier` - `renter`

`guest` is an enquiry access mode, not necessarily a registered account
role. A guest can submit an enquiry without a row in `users`. If the
application later needs persistent guest sessions or guest profile
records, introduce them separately rather than creating fake registered
users.

Suggested `user_roles` columns: - `user_id` - `role_id` -
`assigned_at` - `assigned_by`

Use a unique constraint on (`user_id`, `role_id`). Enforce role
assignment through trusted backend logic. Public registration must never
be allowed to assign the admin role.

### 6.3 `supplier_businesses`

Stores supplier organizations.

Suggested columns: - `id` UUID primary key - `business_name` -
`business_description` - `business_phone` - `business_email` -
`physical_address` - `county` - `town` - `registration_number`
(optional) - `verification_status` - `created_at` - `updated_at`

A supplier business can have multiple linked users.

### 6.4 `supplier_memberships`

Links supplier accounts to businesses.

Suggested columns: - `id` - `supplier_business_id` - `user_id` -
`created_at` - `added_by`

Constraints: - Unique (`supplier_business_id`, `user_id`). - A linked
account must have the supplier role. - All members receive the same
supplier capabilities in this release. - Only authorized supplier
members may access that business's equipment, listings, enquiries and
quotations.

The application should verify business membership on every supplier-side
operation. Hiding a button in the user interface is not authorization.

### 6.5 `equipment_categories`

Stores categories such as excavators, loaders, graders, cranes,
compactors, concrete equipment and generators.

Suggested columns: - `id` - `name` - `slug` - `description` -
`parent_category_id` (nullable, for nested categories) - `is_active` -
`created_at` - `updated_at`

Use a unique constraint on `slug`. A parent-child relationship supports
category subtypes without requiring a new table for every equipment
type.

### 6.6 `equipment`

Represents supplier inventory, not the public listing.

Suggested columns: - `id` - `supplier_business_id` - `category_id` -
`inventory_type` (`individual` or `quantity`) - `equipment_name` -
`brand` - `model` - `year_of_manufacture` (nullable) - `description` -
`condition` - `quantity_total` (for quantity-based inventory) -
`quantity_available` (for quantity-based inventory, if availability is
maintained here) - `serial_number` (for individual assets, nullable) -
`asset_identifier` (supplier's internal reference, nullable) -
`created_at` - `updated_at`

Rules: - For `individual` inventory, each physical machine is a separate
equipment record. Serial number or asset identifier can help distinguish
assets. - For `quantity` inventory, one equipment record represents a
group of equivalent units and stores its quantity. - Enforce
non-negative quantities and ensure available quantity cannot exceed
total quantity. - Use conditional validation so individual assets do not
accidentally carry group quantities and quantity records do not rely on
one serial number. - Do not assume that `quantity_available` alone is a
complete booking or reservation system. Availability locking and hire
dates can be added when booking functionality is designed.

### 6.7 `listings`

Represents a supplier's public offer for hire.

Suggested columns: - `id` - `supplier_business_id` - `equipment_id` -
`title` - `description` - `hire_rate` - `rate_unit` (for example, hour,
day or week) - `currency_code` (default `KES`) - `minimum_hire_duration`
(nullable) - `location_text` - `county` - `town` -
`delivery_available` - `operator_available` - `status` (`draft`,
`pending_review`, `published`, `paused`, `rejected`, `archived`) -
`published_at` - `created_at` - `updated_at`

A listing should reference the equipment it advertises and the supplier
business that owns it. Backend validation must ensure both belong to the
same supplier business.

Use `NUMERIC`, not floating-point types, for monetary values. Store the
currency code explicitly even though KES is the only launch currency.

### 6.8 `listing_images`

Stores metadata for listing photographs. Store the actual image files in
object storage, not as large binary values in PostgreSQL.

Suggested columns: - `id` - `listing_id` - `storage_key` -
`original_filename` - `mime_type` - `file_size_bytes` - `width` -
`height` - `display_order` - `is_primary` - `uploaded_by` - `created_at`

Store a storage key or object identifier rather than a permanent public
URL where possible. Generate controlled URLs when displaying images.
Validate file type and size, restrict uploads to authorized supplier
members, and consider image processing and malware scanning.

### 6.9 `enquiries`

Stores requests from registered renters or guests.

Suggested columns: - `id` - `listing_id` - `supplier_business_id` -
`user_id` (nullable for guests) - `contact_name` - `contact_phone` -
`contact_email` - `project_location` - `message` -
`requested_start_date` (nullable) - `requested_duration` (nullable) -
`preferred_contact_method` - `status` (`new`, `viewed`, `responded`,
`quoted`, `closed`, `spam`) - `created_at` - `updated_at`

Rules: - `user_id` is nullable to support guest enquiries. - Contact
details are captured for both guests and registered users so the
supplier has a reliable enquiry contact. - Validate the listing and
supplier relationship when creating an enquiry. - Do not expose one
supplier's enquiries to another supplier. - Apply rate limiting, spam
controls and server-side validation to public enquiry submission.

### 6.10 `enquiry_consent_records`

Keep a separate record of the consent text and the user's action. A
simple boolean on the enquiry is not sufficient for a useful consent
history.

Suggested columns: - `id` - `enquiry_id` - `consent_type` -
`consent_text_version` - `consent_granted` - `captured_at` - `source`
(for example, web form) - `privacy_notice_version`

At minimum, record consent for sharing the enquiry and its contact
details with the relevant supplier so that the supplier can respond. Any
separate marketing consent should be optional, distinct and unchecked by
default.

The application should present clear privacy information and obtain the
appropriate consent before sharing personal information. Confirm the
final wording and retention policy against applicable Kenyan
data-protection requirements before launch.

### 6.11 `quotations`

Represents a quotation associated with an enquiry.

Suggested columns: - `id` - `enquiry_id` - `supplier_business_id` -
`quotation_number` - `current_version_id` (nullable during initial
creation) - `status` (`draft`, `sent`, `accepted`, `rejected`,
`expired`, `withdrawn`) - `currency_code` (default `KES`) -
`created_by` - `issued_at` - `expires_at` - `created_at` - `updated_at`

Use a unique quotation number within the agreed business scope, such as
per supplier business. A quotation should be linked to the enquiry and
supplier that generated it.

### 6.12 `quotation_versions`

Preserves the exact contents of each issued quotation. When a supplier
changes a quotation after sending it, create a new version rather than
silently overwriting the old one.

Suggested columns: - `id` - `quotation_id` - `version_number` -
`subtotal` - `discount_total` - `tax_total` - `grand_total` -
`currency_code` - `notes` - `created_by` - `created_at`

Constraints: - Unique (`quotation_id`, `version_number`). - Monetary
totals use `NUMERIC` with a defined precision and scale. - The version's
line items and totals must remain consistent after issue. - Use a
database transaction when creating a version and its items.

### 6.13 `quotation_items`

Stores itemized charges for a quotation version.

Suggested columns: - `id` - `quotation_version_id` - `item_type` -
`description` - `quantity` - `unit` - `unit_price` - `line_subtotal` -
`tax_rate` (nullable or zero where not applicable) - `tax_amount` -
`discount_amount` - `line_total` - `display_order`

Supported item types: - `equipment_hire` - `transport` - `operator` -
`fuel` - `additional_service` - `discount` - `tax` (only if a separately
represented tax line is needed)

The product must decide whether tax is calculated per line, at quotation
level, or both. Avoid applying the same tax twice. Keep the tax rate and
calculated tax amount in the issued version so later tax-setting changes
do not rewrite historical quotations.

Use decimal arithmetic and a documented rounding rule. Do not use
JavaScript binary floating-point arithmetic as the authoritative
financial calculation method.

### 6.14 Optional but recommended audit table: `audit_logs`

Record important actions, particularly: - User and supplier membership
changes. - Equipment and listing creation or updates. - Listing
publication and moderation. - Enquiry status changes. - Quotation
creation, issue, acceptance, rejection and withdrawal.

Suggested columns: - `id` - `actor_user_id` (nullable for system
actions) - `supplier_business_id` (nullable) - `entity_type` -
`entity_id` - `action` - `before_data` (JSONB, where appropriate) -
`after_data` (JSONB, where appropriate) - `created_at`

Do not store passwords, authentication tokens or unnecessary sensitive
personal data in audit JSON.

## 7. Important relationships and integrity rules

1.  A user may be linked to one or more supplier businesses if the
    product allows it.
2.  A supplier business may have multiple supplier memberships.
3.  A supplier business owns its equipment and listings.
4.  An equipment record belongs to one supplier business and one
    category.
5.  A listing belongs to one supplier business and advertises one
    equipment inventory record.
6.  A listing may have multiple photographs.
7.  An enquiry references a listing and its supplier business.
8.  An enquiry may belong to a registered user or be guest-submitted.
9.  An enquiry may have consent records.
10. A quotation belongs to an enquiry and supplier business.
11. A quotation has one or more immutable versions over its lifetime.
12. A quotation version has one or more itemized lines.

Use foreign keys, unique constraints, check constraints and transactions
to enforce these rules as close to the database as practical.

## 8. Security and authorization

### 8.1 Role capabilities

  -----------------------------------------------------------------------
  Role                                Initial capabilities
  ----------------------------------- -----------------------------------
  Admin                               Platform-wide administration,
                                      moderation and support

  Supplier                            Manage linked business information,
                                      equipment, listings, relevant
                                      enquiries and quotations

  Renter                              Browse listings and submit
                                      enquiries as a registered user

  Guest                               Browse public listings and submit
                                      an enquiry without registration
  -----------------------------------------------------------------------

Guests do not need a permanent user account. They are represented by
enquiry contact fields and consent records.

### 8.2 Authorization rules

-   Admin operations must be checked server-side.
-   A supplier can only manage businesses to which their user account is
    linked.
-   All supplier members of a business have the same permissions in this
    release.
-   A renter can access only their own private account data and
    enquiries, subject to the product's privacy rules.
-   Public users can view only published listings and public listing
    information.
-   Private contact information must not be exposed through public
    listing APIs.
-   Never trust a client-supplied `supplier_business_id`, `user_id`,
    role or price without validating it against the authenticated
    session and database.

### 8.3 Authentication controls

-   Hash passwords with a modern password-hashing algorithm such as
    Argon2id or bcrypt using an appropriate work factor.
-   Verify email and phone numbers using time-limited, single-use
    verification challenges.
-   Rate-limit login, password reset, OTP and guest enquiry endpoints.
-   Store session secrets and provider credentials outside source
    control.
-   Implement secure password reset and account recovery.
-   Do not log passwords, OTPs, access tokens or full payment
    credentials.

## 9. API outline

The following is a proposed initial API surface, not a finalized
contract.

### Authentication and users

``` text
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/verify-email
POST   /api/auth/verify-phone
POST   /api/auth/forgot-password
POST   /api/auth/reset-password
GET    /api/users/me
```

### Supplier businesses

``` text
POST   /api/suppliers
GET    /api/suppliers/me
PATCH  /api/suppliers/:supplierId
POST   /api/suppliers/:supplierId/members
GET    /api/suppliers/:supplierId/members
```

Membership endpoints must not create a separate permission hierarchy.
They link accounts to the business with the same supplier capabilities.

### Categories, equipment and listings

``` text
GET    /api/equipment-categories
POST   /api/equipment
GET    /api/equipment
GET    /api/equipment/:equipmentId
PATCH  /api/equipment/:equipmentId
POST   /api/listings
GET    /api/listings
GET    /api/listings/:listingId
PATCH  /api/listings/:listingId
POST   /api/listings/:listingId/images
DELETE /api/listings/:listingId/images/:imageId
```

Public listing queries should return only published listings and safe
public fields.

### Enquiries and quotations

``` text
POST   /api/listings/:listingId/enquiries
GET    /api/suppliers/:supplierId/enquiries
GET    /api/enquiries/:enquiryId
PATCH  /api/enquiries/:enquiryId/status
POST   /api/enquiries/:enquiryId/quotations
GET    /api/quotations/:quotationId
POST   /api/quotations/:quotationId/versions
POST   /api/quotations/:quotationId/issue
POST   /api/quotations/:quotationId/accept
POST   /api/quotations/:quotationId/reject
```

Guest endpoints must validate input, capture consent and apply abuse
controls. Acceptance and rejection should be tied to a secure,
verifiable action rather than an easily guessed quotation ID.

## 10. Indexing and performance

Add indexes based on real query patterns. Initial candidates:

-   `users`: unique normalized email and phone indexes.
-   `supplier_memberships`: unique (`supplier_business_id`, `user_id`)
    and index on `user_id`.
-   `equipment`: (`supplier_business_id`, `category_id`) and relevant
    inventory-type filters.
-   `listings`: (`status`, `published_at`), (`supplier_business_id`,
    `status`), (`category_id`) through equipment or a deliberate
    denormalized category strategy.
-   `listing_images`: (`listing_id`, `display_order`).
-   `enquiries`: (`supplier_business_id`, `status`, `created_at`),
    (`listing_id`, `created_at`), and (`user_id`, `created_at`) where
    applicable.
-   `quotations`: (`supplier_business_id`, `status`, `created_at`) and
    `enquiry_id`.
-   `quotation_versions`: unique (`quotation_id`, `version_number`).
-   `quotation_items`: (`quotation_version_id`, `display_order`).

Avoid indexing every column. Confirm indexes with query plans and
observed usage.

## 11. Transactions and financial correctness

Use database transactions for operations that must succeed or fail
together.

Examples: - Creating a supplier business and its initial membership. -
Creating equipment and its first listing. - Creating an enquiry and its
consent record. - Creating a quotation version and all its line items. -
Issuing a quotation after calculating and validating totals. - Accepting
a quotation while updating its status and recording the event.

For quotations: 1. Validate quantities and unit prices. 2. Calculate
each line subtotal. 3. Apply discounts according to a documented order.
4. Calculate tax according to the selected tax policy. 5. Calculate the
grand total. 6. Persist the version and all line items in one
transaction. 7. Preserve issued versions as historical records.

The server is the source of truth for all financial calculations. The
browser may preview totals but must not determine the authoritative
amount.

## 12. Privacy, consent and retention

The platform will handle personal information including names, phone
numbers, email addresses and project locations.

Before launch: - Publish a clear privacy notice. - Explain which enquiry
details are shared with the relevant supplier and why. - Record consent
text/version, timestamp and the action taken. - Keep marketing consent
separate from enquiry-response consent. - Define retention and deletion
rules for guest enquiries and inactive accounts. - Restrict access to
personal contact information. - Establish a process for data access,
correction and deletion requests. - Review the implementation against
applicable Kenyan data-protection law and guidance.

Do not treat consent to respond to an enquiry as automatic consent for
unrelated marketing.

## 13. Testing strategy

### Database tests

-   Foreign-key integrity.
-   Unique constraints.
-   Quantity and monetary check constraints.
-   Supplier membership isolation.
-   Listing-to-equipment ownership consistency.
-   Enquiry guest and registered-user cases.
-   Quotation version immutability and item totals.

### API tests

-   Registration and login.
-   Email and phone verification.
-   Role authorization.
-   Supplier membership access.
-   Public listing visibility.
-   Guest enquiry submission and consent capture.
-   Registered renter enquiry submission.
-   Quotation creation, versioning, issue, accept and reject flows.

### Security tests

-   A supplier cannot access another supplier's records.
-   A renter cannot access another renter's private enquiries.
-   A guest cannot access private supplier or customer data.
-   A public user cannot assign themselves an admin or supplier role.
-   Unpublished listings are not exposed publicly.
-   Upload endpoints reject unauthorized and invalid files.
-   Rate limits work on authentication and guest enquiry endpoints.

## 14. Implementation roadmap

### Phase 1 --- Database foundation

-   Create Neon development, staging and production environments or
    branches.
-   Configure secrets and connection strings.
-   Select ORM and migration workflow.
-   Create users, roles and user-role tables.
-   Implement registration, login and verification.

### Phase 2 --- Supplier onboarding

-   Create supplier businesses.
-   Implement supplier memberships.
-   Enforce equal supplier permissions for all linked members.
-   Add admin review/verification workflow if required.

### Phase 3 --- Equipment catalogue

-   Create categories.
-   Implement individual and quantity-based equipment records.
-   Add listing creation, editing, publishing and pausing.
-   Integrate object storage and listing image metadata.

### Phase 4 --- Enquiries

-   Implement guest and registered-user enquiry flows.
-   Capture contact details and consent.
-   Build supplier enquiry views and status updates.
-   Add spam prevention and rate limits.

### Phase 5 --- Quotations

-   Implement quotation creation and itemized charges.
-   Add discounts and configurable tax calculation.
-   Add versioning, expiry and status transitions.
-   Add secure accept/reject workflows.
-   Add PDF generation as an application-layer feature when required.

### Phase 6 --- Hardening and launch

-   Complete authorization and privacy tests.
-   Review indexes and query performance.
-   Verify backups and restore procedures.
-   Test production migrations.
-   Add monitoring, error reporting and audit logs.
-   Run a production-readiness review.

## 15. Decisions still to confirm

The following are not yet specified and should be settled before or
during implementation:

1.  **Neon environment setup:** This plan recommends separate
    development, staging and production environments. Confirm whether to
    use three separate Neon projects or a project with branches.
2.  **Supplier membership workflow:** Can any supplier member invite
    another member, or should invitations be initiated only by an admin?
    All members will still have the same permissions.
3.  **Supplier verification:** Is business verification mandatory before
    a supplier can publish listings?
4.  **Listing moderation:** Can suppliers publish immediately, or must
    an admin approve each listing?
5.  **Hire rates:** Which rate units should be supported at launch
    (hour, day, week, month, or configurable)?
6.  **Tax policy:** Confirm the tax types, rates and rounding rules with
    the business/accounting requirements before implementing
    calculations.
7.  **Quotation acceptance:** Should a renter accept through an
    authenticated account, a secure email/phone link, or either?
8.  **Booking and availability:** This plan stores inventory quantities
    but does not yet implement date-based reservations, deposits or
    payment processing.

## 16. Scope boundaries

The first database release does **not** automatically include: - Online
payments or payment-provider integrations. - Booking calendars and
date-based inventory locking. - Delivery tracking or logistics
dispatch. - Reviews and ratings. - In-app messaging. - Automated
identity or business-registration verification. - Multi-currency
transactions. - Advanced supplier permission tiers.

These can be added in later phases without changing the central
distinction between users, supplier businesses, equipment, listings,
enquiries and quotations.

------------------------------------------------------------------------

## 17. Definition of done

The first release is ready for controlled launch when:

-   A user can register with email, password and phone number.
-   The backend can assign and enforce admin, supplier and renter roles.
-   A supplier business can be linked to multiple supplier accounts with
    equal permissions.
-   A supplier can create both individual-asset and quantity-based
    equipment records.
-   A supplier can publish listings with multiple photographs.
-   Public visitors can browse published listings.
-   Guests and registered renters can submit enquiries.
-   Enquiry contact details and consent evidence are stored securely.
-   A supplier can create, issue and version an itemized KES quotation.
-   A renter can accept or reject a quotation through the approved
    secure flow.
-   Authorization, integrity, privacy and migration tests pass.
-   Production data is isolated from development and staging data.

**Planning note:** This document is the implementation baseline based on
the product decisions confirmed so far. Items in Section 15 remain
assumptions or open decisions and should not be treated as already
approved.
