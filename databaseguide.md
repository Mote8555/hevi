# hevi hevi Database Guide

**Status:** Proposed implementation guide based on [`Dplan.md`](./Dplan.md)  
**Database:** Neon-hosted PostgreSQL  
**Market and currency:** Kenya; KES  
**Scope:** Initial production database for accounts, suppliers, equipment listings, enquiries, and quotations

This guide turns the product baseline into a concrete relational design. Executable SQL migrations are maintained in [`database/migrations/`](./database/migrations/), with application instructions in [`database/README.md`](./database/README.md). No live Neon database has been provisioned. Items marked **Recommendation** are suggested defaults for decisions that `Dplan.md` leaves open; they need product-owner confirmation before they become production policy.

## 1. Design principles

- PostgreSQL is the source of truth for persisted marketplace data. Clients access it only through the application API.
- A supplier business owns its inventory and public listings. Supplier users gain equal capabilities through memberships; membership is not a permission tier.
- An equipment inventory record and its public listing are separate records. A listing advertises one equipment record.
- Guests are represented by enquiry contact fields and consent evidence, not by fake user accounts.
- Use UUID primary keys, foreign keys, check constraints, and transactions. Store money as `NUMERIC`, never binary floating point.
- Keep image bytes in object storage. Store object keys and validated image metadata in PostgreSQL.
- Preserve issued quotation versions. A new version replaces a previous proposal; it does not rewrite a quotation already sent.
- Use additive, reviewed migrations and separate non-production data from production data.

## 2. Scope and recommended decisions

### Included in this database release

Registered users and roles; supplier businesses and memberships; equipment categories; individual and quantity-based equipment inventory; public listings and image metadata; guest and registered-user enquiries; consent records; quotations, versions, and line items; and a minimal audit log.

### Explicitly not included

Bookings, date-based availability or inventory locking, payments, delivery dispatch, reviews, in-app messaging, multi-currency transactions, or advanced supplier permission tiers. The design leaves room for later additions without pretending those workflows exist now.

### Open decisions: recommendations to confirm

| Decision not finalized in `Dplan.md` | Recommended initial default | Database implication |
| --- | --- | --- |
| Supplier invitations | **Recommendation:** Admin-initiated invitations until the business owner/invitation authority is confirmed; require the invited account to verify before access. All members remain equal after joining. | The schema stores memberships only. Add a time-limited invitation table and acceptance flow when the product confirms the workflow. |
| Supplier verification | Require a verified business before its listings can be published. | Store a business verification status; enforce publication eligibility in the API and moderation workflow. |
| Listing moderation | Start listings in `pending_review`; an admin approves publication. | Listing status supports draft, review, publication, pause, rejection, and archive. |
| Hire-rate units | Start with hour, day, week, and month; add units only through a reviewed product change. | `rate_unit` is checked against the initial set. |
| Tax and rounding | Obtain finance/legal confirmation before launch. Store rates and calculated amounts on each quotation line; round monetary amounts to two decimal places using a documented decimal calculation policy. | Persist line-level rates and amounts so historical quotations do not change when tax configuration changes. Never apply line tax and a separate tax line to the same amount. |
| Quotation acceptance | Require an authenticated renter initially. If accepting through an email/phone link is later selected, use an expiring, one-time token whose hash is stored server-side. | No public, guessable quotation-ID acceptance endpoint. An action-token table is not included until the link workflow is approved. |
| Booking and availability | Keep it out of this release. | Inventory quantities are not reservations and do not guarantee availability on requested dates. |
| Environment layout | Use development, staging, and production Neon environments; isolate production. A shared non-production project is a temporary cost-saving option only. | Separate credentials and migration promotion per environment. |

## 3. Entity relationship overview

```text
users ──< user_roles >── roles
  │
  ├──< supplier_memberships >── supplier_businesses
  │                                  ├──< equipment >── equipment_categories
  │                                  │       └──< listings ──< listing_images
  │                                  ├──< enquiries ──< enquiry_consent_records
  │                                  └──< quotations ──< quotation_versions ──< quotation_items
  │                                          ↑
  └── enquiries (nullable user_id) ─────────┘

users ──< auth_challenges
users ──< audit_logs (nullable actor)
```

The schema repeats `supplier_business_id` on listings, enquiries, and quotations where it permits composite foreign keys to enforce ownership consistency. These are deliberate integrity columns, not independent sources of ownership truth.

## 4. PostgreSQL schema

The following SQL defines the baseline schema for a new database. The executable schema is `database/migrations/001_initial_schema.sql`; reference roles and categories are seeded by `database/migrations/002_seed_reference_data.sql`. The schema uses PostgreSQL built-in `gen_random_uuid()` and needs no extension. Apply migrations in order using a direct Neon connection as described in [`database/README.md`](./database/README.md). Adapt naming to the selected ORM before application implementation, but preserve the constraints and ownership guarantees.

### 4.1 Accounts, roles, and verification challenges

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL CHECK (length(btrim(full_name)) > 0),
    email TEXT NOT NULL CHECK (email = lower(btrim(email))),
    phone_number TEXT NOT NULL
        CHECK (phone_number ~ '^\+[1-9][0-9]{7,14}$'),
    password_hash TEXT NOT NULL,
    email_verified_at TIMESTAMPTZ,
    phone_verified_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'pending_verification'
        CHECK (status IN ('pending_verification', 'active', 'suspended', 'disabled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email));
CREATE UNIQUE INDEX users_phone_number_uq ON users (phone_number);

CREATE TABLE roles (
    role_code TEXT PRIMARY KEY
        CHECK (role_code IN ('admin', 'supplier', 'renter')),
    display_name TEXT NOT NULL UNIQUE
);

INSERT INTO roles (role_code, display_name) VALUES
    ('admin', 'Admin'),
    ('supplier', 'Supplier'),
    ('renter', 'Renter');

CREATE TABLE user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    role_code TEXT NOT NULL REFERENCES roles(role_code) ON DELETE RESTRICT,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
    PRIMARY KEY (user_id, role_code)
);

CREATE INDEX user_roles_role_user_idx ON user_roles (role_code, user_id);

CREATE TABLE auth_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    purpose TEXT NOT NULL
        CHECK (purpose IN ('verify_email', 'verify_phone', 'reset_password')),
    channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
    target TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (expires_at > created_at),
    CHECK (consumed_at IS NULL OR consumed_at >= created_at)
);

CREATE INDEX auth_challenges_user_purpose_idx
    ON auth_challenges (user_id, purpose, created_at DESC);
CREATE INDEX auth_challenges_unconsumed_expiry_idx
    ON auth_challenges (expires_at)
    WHERE consumed_at IS NULL;
```

**Account rules**

- Normalize email to lowercase before insertion; the case-insensitive unique index is an additional guard.
- Store phone numbers in E.164 form. The check validates a canonical shape, not that a number is assigned or reachable.
- `password_hash` must contain an Argon2id or appropriately configured bcrypt hash, never a password.
- The application activates an account only after required verification. Challenge values sent to users must be random, short-lived, single-use, and stored as hashes in `token_hash`.
- The seed rows are role definitions, not automatic role grants. Registration must never grant `admin`; supplier assignment requires the trusted supplier onboarding flow.
- `guest` is deliberately not a `roles` row.
- Restrict challenge creation and verification with API rate limits. Expired/consumed challenges may be purged under a documented retention policy.

### 4.2 Supplier businesses and memberships

```sql
CREATE TABLE supplier_businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_name TEXT NOT NULL CHECK (length(btrim(business_name)) > 0),
    business_description TEXT,
    business_phone TEXT,
    business_email TEXT,
    physical_address TEXT,
    county TEXT,
    town TEXT,
    registration_number TEXT,
    verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE supplier_memberships (
    supplier_business_id UUID NOT NULL
        REFERENCES supplier_businesses(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL,
    role_code TEXT NOT NULL DEFAULT 'supplier'
        CHECK (role_code = 'supplier'),
    added_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (supplier_business_id, user_id),
    FOREIGN KEY (user_id, role_code)
        REFERENCES user_roles(user_id, role_code) ON DELETE RESTRICT
);

CREATE INDEX supplier_memberships_user_idx
    ON supplier_memberships (user_id, supplier_business_id);
```

The composite membership foreign key makes a supplier role assignment a prerequisite to membership. Every member of a business has the same supplier capabilities. `added_by` is attribution, not an owner/manager permission. Membership creation, removal, and role assignment must be performed by trusted backend code. Do not accept a client-supplied business or user identifier without checking the authenticated actor's authorization.

### 4.3 Categories, equipment, listings, and images

```sql
CREATE TABLE equipment_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    parent_category_id UUID REFERENCES equipment_categories(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE equipment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_business_id UUID NOT NULL
        REFERENCES supplier_businesses(id) ON DELETE RESTRICT,
    category_id UUID NOT NULL
        REFERENCES equipment_categories(id) ON DELETE RESTRICT,
    inventory_type TEXT NOT NULL CHECK (inventory_type IN ('individual', 'quantity')),
    equipment_name TEXT NOT NULL CHECK (length(btrim(equipment_name)) > 0),
    brand TEXT,
    model TEXT,
    year_of_manufacture SMALLINT
        CHECK (year_of_manufacture IS NULL OR year_of_manufacture BETWEEN 1900 AND 2200),
    description TEXT,
    condition TEXT
        CHECK (condition IS NULL OR condition IN ('new', 'excellent', 'good', 'fair', 'needs_repair')),
    quantity_total INTEGER,
    quantity_available INTEGER,
    serial_number TEXT,
    asset_identifier TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, supplier_business_id),
    CHECK (
        (inventory_type = 'individual'
            AND quantity_total IS NULL
            AND quantity_available IS NULL)
        OR
        (inventory_type = 'quantity'
            AND quantity_total IS NOT NULL
            AND quantity_available IS NOT NULL
            AND quantity_total > 0
            AND quantity_available BETWEEN 0 AND quantity_total
            AND serial_number IS NULL)
    )
);

CREATE UNIQUE INDEX equipment_business_serial_uq
    ON equipment (supplier_business_id, serial_number)
    WHERE serial_number IS NOT NULL;
CREATE UNIQUE INDEX equipment_business_asset_identifier_uq
    ON equipment (supplier_business_id, asset_identifier)
    WHERE asset_identifier IS NOT NULL;
CREATE INDEX equipment_business_category_idx
    ON equipment (supplier_business_id, category_id);
CREATE INDEX equipment_category_inventory_idx
    ON equipment (category_id, inventory_type);

CREATE TABLE listings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_business_id UUID NOT NULL,
    equipment_id UUID NOT NULL,
    title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
    description TEXT,
    hire_rate NUMERIC(12, 2) NOT NULL CHECK (hire_rate >= 0),
    rate_unit TEXT NOT NULL
        CHECK (rate_unit IN ('hour', 'day', 'week', 'month')),
    currency_code CHAR(3) NOT NULL DEFAULT 'KES'
        CHECK (currency_code = 'KES'),
    minimum_hire_duration NUMERIC(10, 2)
        CHECK (minimum_hire_duration IS NULL OR minimum_hire_duration > 0),
    location_text TEXT,
    county TEXT,
    town TEXT,
    delivery_available BOOLEAN NOT NULL DEFAULT false,
    operator_available BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'pending_review', 'published', 'paused', 'rejected', 'archived')),
    published_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, supplier_business_id),
    FOREIGN KEY (equipment_id, supplier_business_id)
        REFERENCES equipment(id, supplier_business_id) ON DELETE RESTRICT,
    CHECK (status <> 'published' OR published_at IS NOT NULL)
);

CREATE INDEX listings_status_published_idx
    ON listings (status, published_at DESC);
CREATE INDEX listings_business_status_idx
    ON listings (supplier_business_id, status, created_at DESC);
CREATE INDEX listings_equipment_idx ON listings (equipment_id);

CREATE TABLE listing_images (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE RESTRICT,
    storage_key TEXT NOT NULL UNIQUE,
    original_filename TEXT,
    mime_type TEXT NOT NULL
        CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
    width INTEGER CHECK (width IS NULL OR width > 0),
    height INTEGER CHECK (height IS NULL OR height > 0),
    display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
    is_primary BOOLEAN NOT NULL DEFAULT false,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (listing_id, display_order)
);

CREATE UNIQUE INDEX listing_images_one_primary_uq
    ON listing_images (listing_id)
    WHERE is_primary;
CREATE INDEX listing_images_order_idx
    ON listing_images (listing_id, display_order);
```

**Inventory and listing rules**

- An `individual` equipment row represents one physical asset. A `quantity` row represents equivalent units and must not carry one serial number. The checks prevent quantities from being silently mixed with an individual asset.
- `quantity_available` is an inventory-maintenance value, not a date-aware reservation guarantee. Do not decrement it for a tentative enquiry.
- A composite foreign key guarantees that a listing cannot advertise equipment owned by a different supplier business.
- Public listing APIs must filter to `status = 'published'` and return only public fields. They must not return supplier contact details or private inventory data.
- Validate image file content, size, dimensions, and upload authorization in the API/storage service. The MIME check is only a second-line metadata constraint. Keep object bytes out of PostgreSQL and serve controlled object URLs.
- The rate-unit list is the recommended initial set, not a confirmed business rule. If `flat` or another billing unit is needed, decide its semantics before changing the check.
- Publication eligibility (verified business, review approval, active category) is a multi-row business rule and must be checked by the API in a transaction. The database status check alone does not implement moderation.

### 4.4 Enquiries and consent evidence

```sql
CREATE TABLE enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL,
    supplier_business_id UUID NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    contact_name TEXT NOT NULL CHECK (length(btrim(contact_name)) > 0),
    contact_phone TEXT CHECK (contact_phone IS NULL OR length(btrim(contact_phone)) > 0),
    contact_email TEXT CHECK (contact_email IS NULL OR length(btrim(contact_email)) > 0),
    project_location TEXT,
    message TEXT NOT NULL CHECK (length(btrim(message)) > 0),
    requested_start_date DATE,
    requested_duration NUMERIC(10, 2)
        CHECK (requested_duration IS NULL OR requested_duration > 0),
    preferred_contact_method TEXT NOT NULL
        CHECK (preferred_contact_method IN ('phone', 'email', 'whatsapp')),
    status TEXT NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'viewed', 'responded', 'quoted', 'closed', 'spam')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, supplier_business_id),
    FOREIGN KEY (listing_id, supplier_business_id)
        REFERENCES listings(id, supplier_business_id) ON DELETE RESTRICT,
    CHECK (contact_phone IS NOT NULL OR contact_email IS NOT NULL),
    CHECK (
        (preferred_contact_method = 'phone' AND contact_phone IS NOT NULL)
        OR (preferred_contact_method = 'email' AND contact_email IS NOT NULL)
        OR (preferred_contact_method = 'whatsapp' AND contact_phone IS NOT NULL)
    )
);

CREATE INDEX enquiries_business_status_created_idx
    ON enquiries (supplier_business_id, status, created_at DESC);
CREATE INDEX enquiries_listing_created_idx
    ON enquiries (listing_id, created_at DESC);
CREATE INDEX enquiries_user_created_idx
    ON enquiries (user_id, created_at DESC)
    WHERE user_id IS NOT NULL;

CREATE TABLE enquiry_consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE RESTRICT,
    consent_type TEXT NOT NULL
        CHECK (consent_type IN ('enquiry_sharing', 'marketing')),
    consent_text_version TEXT NOT NULL,
    privacy_notice_version TEXT NOT NULL,
    consent_granted BOOLEAN NOT NULL,
    source TEXT NOT NULL,
    captured_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX enquiry_consent_enquiry_type_idx
    ON enquiry_consent_records (enquiry_id, consent_type, captured_at DESC);
```

**Enquiry rules**

- `user_id IS NULL` denotes a guest enquiry. Contact details are captured on every enquiry so the supplier has a reliable response channel. Do not automatically link a guest to an account based on matching email or phone.
- In one transaction, verify that the listing is currently published, derive its supplier business from the database (do not trust the client), insert the enquiry, and record the applicable sharing-consent text/version and user action. A successful enquiry must not be created if required consent is absent.
- Marketing consent is separate and optional; it must not be inferred from enquiry consent. Record the action, including a declined marketing choice if the product needs evidence of the choice.
- `requested_start_date` and `requested_duration` communicate intent only. They do not reserve equipment.
- Supplier APIs must scope enquiry access by the authenticated user's current supplier membership. Renter APIs must scope private enquiry access to the authenticated renter.
- Apply server-side validation, abuse controls, and rate limits to public submission. Define retention, redaction, and data-subject request handling before launch.

### 4.5 Quotations, immutable versions, and itemized lines

```sql
CREATE TABLE quotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enquiry_id UUID NOT NULL,
    supplier_business_id UUID NOT NULL,
    quotation_number TEXT NOT NULL CHECK (length(btrim(quotation_number)) > 0),
    current_version_id UUID,
    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'expired', 'withdrawn')),
    currency_code CHAR(3) NOT NULL DEFAULT 'KES'
        CHECK (currency_code = 'KES'),
    created_by UUID NOT NULL,
    issued_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (supplier_business_id, quotation_number),
    UNIQUE (id, supplier_business_id),
    FOREIGN KEY (enquiry_id, supplier_business_id)
        REFERENCES enquiries(id, supplier_business_id) ON DELETE RESTRICT,
    FOREIGN KEY (supplier_business_id, created_by)
        REFERENCES supplier_memberships(supplier_business_id, user_id) ON DELETE RESTRICT,
    CHECK (expires_at IS NULL OR issued_at IS NULL OR expires_at > issued_at),
    CHECK (
        (status = 'draft' AND issued_at IS NULL)
        OR (status <> 'draft' AND issued_at IS NOT NULL AND current_version_id IS NOT NULL)
    )
);

CREATE INDEX quotations_business_status_created_idx
    ON quotations (supplier_business_id, status, created_at DESC);
CREATE INDEX quotations_enquiry_idx ON quotations (enquiry_id);

CREATE TABLE quotation_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id UUID NOT NULL,
    supplier_business_id UUID NOT NULL,
    version_number INTEGER NOT NULL CHECK (version_number > 0),
    subtotal NUMERIC(14, 2) NOT NULL CHECK (subtotal >= 0),
    discount_total NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
    tax_total NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (tax_total >= 0),
    grand_total NUMERIC(14, 2) NOT NULL CHECK (grand_total >= 0),
    currency_code CHAR(3) NOT NULL DEFAULT 'KES'
        CHECK (currency_code = 'KES'),
    tax_policy_snapshot TEXT,
    notes TEXT,
    created_by UUID NOT NULL,
    issued_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (quotation_id, version_number),
    UNIQUE (id, quotation_id),
    FOREIGN KEY (quotation_id, supplier_business_id)
        REFERENCES quotations(id, supplier_business_id) ON DELETE RESTRICT,
    FOREIGN KEY (supplier_business_id, created_by)
        REFERENCES supplier_memberships(supplier_business_id, user_id) ON DELETE RESTRICT,
    CHECK (grand_total = subtotal - discount_total + tax_total)
);

ALTER TABLE quotations
    ADD CONSTRAINT quotations_current_version_same_quote_fk
    FOREIGN KEY (current_version_id, id)
    REFERENCES quotation_versions (id, quotation_id)
    DEFERRABLE INITIALLY DEFERRED;

CREATE INDEX quotation_versions_quote_created_idx
    ON quotation_versions (quotation_id, version_number DESC);

CREATE TABLE quotation_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_version_id UUID NOT NULL
        REFERENCES quotation_versions(id) ON DELETE RESTRICT,
    item_type TEXT NOT NULL
        CHECK (item_type IN ('equipment_hire', 'transport', 'operator', 'fuel', 'additional_service', 'discount')),
    description TEXT NOT NULL CHECK (length(btrim(description)) > 0),
    quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
    unit TEXT NOT NULL CHECK (length(btrim(unit)) > 0),
    unit_price NUMERIC(14, 2) NOT NULL,
    line_subtotal NUMERIC(14, 2) NOT NULL,
    tax_rate NUMERIC(7, 4)
        CHECK (tax_rate IS NULL OR tax_rate BETWEEN 0 AND 100),
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    line_total NUMERIC(14, 2) NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
    CHECK (line_subtotal = round(quantity * unit_price, 2)),
    CHECK (
        (item_type = 'discount'
            AND unit_price < 0
            AND line_subtotal <= 0
            AND discount_amount = 0
            AND tax_rate IS NULL
            AND tax_amount = 0)
        OR
        (item_type <> 'discount'
            AND unit_price >= 0
            AND line_subtotal >= 0
            AND discount_amount <= line_subtotal)
    ),
    CHECK (tax_amount = 0 OR tax_rate IS NOT NULL),
    CHECK (line_total = line_subtotal - discount_amount + tax_amount),
    UNIQUE (quotation_version_id, display_order)
);

CREATE INDEX quotation_items_version_order_idx
    ON quotation_items (quotation_version_id, display_order);

CREATE FUNCTION prevent_issued_quotation_version_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.issued_at IS NOT NULL THEN
            RAISE EXCEPTION 'An issued quotation version cannot be deleted';
        END IF;
        RETURN OLD;
    END IF;

    IF OLD.issued_at IS NOT NULL THEN
        RAISE EXCEPTION 'An issued quotation version cannot be changed';
    END IF;

    IF TG_OP = 'UPDATE'
       AND (to_jsonb(NEW) - 'issued_at') IS DISTINCT FROM (to_jsonb(OLD) - 'issued_at') THEN
        RAISE EXCEPTION 'Set issued_at separately after saving quotation version contents';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER quotation_versions_immutable_after_issue
    BEFORE UPDATE OR DELETE ON quotation_versions
    FOR EACH ROW EXECUTE FUNCTION prevent_issued_quotation_version_changes();

CREATE FUNCTION prevent_issued_quotation_item_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    target_version_id UUID;
    target_issued_at TIMESTAMPTZ;
BEGIN
    IF TG_OP = 'INSERT' THEN
        target_version_id := NEW.quotation_version_id;
    ELSE
        target_version_id := OLD.quotation_version_id;
    END IF;

    SELECT issued_at INTO target_issued_at
    FROM quotation_versions
    WHERE id = target_version_id
    FOR SHARE;

    IF target_issued_at IS NOT NULL THEN
        RAISE EXCEPTION 'Items in an issued quotation version cannot be changed';
    END IF;

    IF TG_OP = 'UPDATE' AND NEW.quotation_version_id <> OLD.quotation_version_id THEN
        RAISE EXCEPTION 'A quotation item cannot be moved to another version';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER quotation_items_immutable_after_issue
    BEFORE INSERT OR UPDATE OR DELETE ON quotation_items
    FOR EACH ROW EXECUTE FUNCTION prevent_issued_quotation_item_changes();
```

**Quotation calculation convention (recommended)**

1. Positive charge lines store a non-negative `quantity` and `unit_price`. Calculate `line_subtotal = round(quantity * unit_price, 2)`.
2. A discount can be a reduction on a charge line (`discount_amount`) or an explicit negative `discount` line. Do not represent the same discount both ways.
3. For a charge line, calculate tax on the tax base after its line discount according to the approved tax policy. Persist the tax rate and computed `tax_amount` on that line. A negative discount line is non-taxable under this recommended convention.
4. Calculate `line_total = line_subtotal - discount_amount + tax_amount`. For a discount line, `line_subtotal` is negative and both tax and `discount_amount` are zero.
5. `subtotal` is the sum of positive charge-line subtotals before discounts; `discount_total` includes line discounts plus the absolute values of explicit discount lines; `tax_total` is the sum of line tax amounts; `grand_total` is `subtotal - discount_total + tax_total`, equivalently the sum of line totals.
6. Use decimal arithmetic in the server, document the rounding method with finance, and write all version and item rows in one transaction. The browser may preview but never authoritatively set totals.

The product has not selected tax types, rates, exemptions, discount ordering, or tax-inclusive versus tax-exclusive prices. Confirm those details before enabling live quotations. The schema stores the applied values and optional `tax_policy_snapshot` so a future policy change cannot rewrite an issued quotation. A separate `tax` item type is intentionally omitted until it can be defined without double taxation.

**Issuance and immutability rules**

- Create version 1 with the quotation; later edits create the next version number. Compute the next number while locking the parent quotation row (`SELECT ... FOR UPDATE`) to avoid concurrent duplicate versions.
- Set `current_version_id` to the selected version in the same transaction. The deferred composite foreign key ensures it belongs to that quotation.
- At issue time, set both `quotation_versions.issued_at` and the quotation's `issued_at`/status in the same transaction after validating totals and expiry. Do not update an issued version's items or totals; create a new version instead.
- The DDL constraints validate individual arithmetic relationships but cannot enforce totals across rows. The service must calculate and verify version totals in the write transaction; database tests should reconcile them with item sums.
- The triggers above reject changes to an issued version and its items. Save version contents first, then set `issued_at` in a separate update within the same transaction. Test triggers along with version creation and issue flows; do not rely only on UI controls.
- Acceptance and rejection must be authorized server-side. Prefer an authenticated renter flow for the initial release. If a signed link is later approved, store only a high-entropy token hash, make it expiring and single-use, and never put a raw token in a log.

### 4.6 Audit log

```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    supplier_business_id UUID
        REFERENCES supplier_businesses(id) ON DELETE SET NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    action TEXT NOT NULL,
    before_data JSONB,
    after_data JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_entity_created_idx
    ON audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX audit_logs_business_created_idx
    ON audit_logs (supplier_business_id, created_at DESC)
    WHERE supplier_business_id IS NOT NULL;
CREATE INDEX audit_logs_actor_created_idx
    ON audit_logs (actor_user_id, created_at DESC)
    WHERE actor_user_id IS NOT NULL;
```

Write audit events for membership changes, supplier verification, equipment/listing changes and moderation, enquiry status transitions, and quotation lifecycle actions. The generic `entity_id` intentionally has no polymorphic foreign key; the application writes audit rows in the same transaction as the business action. Never include passwords, challenge tokens, credentials, or unnecessary personal data in audit JSON. Keep audit access restricted and define retention.

## 5. Integrity rules that require application logic

Database constraints should reject invalid individual rows and mismatched ownership. The API must additionally enforce these multi-row/workflow rules:

1. A user is active and has the required role before a protected action.
2. A supplier actor is a member of the exact business being changed.
3. The listing is published at the time an enquiry is created; its business ID is read from the database.
4. Consent is present and correctly versioned before enquiry contact details are shared.
5. A listing can be published only when business verification and moderation requirements are satisfied.
6. Quote totals reconcile to line items and each status transition is permitted.
7. Only the renter associated with an enquiry can accept or reject the quotation, unless an explicitly approved secure-link flow is used.
8. `updated_at` values are changed by application writes or a consistently applied database trigger. PostgreSQL does not update this column automatically.
9. Public access excludes private contact fields, unpublished listings, account data, supplier enquiries, and quotations.

Treat authorization as a server-side check, not a hidden UI control or a client-provided role/business ID. Row-level security (RLS) can be considered later as defense in depth, but only after the application connection identity and transaction-local user context are designed and tested. Do not enable permissive policies as a substitute for application authorization.

## 6. Critical transaction patterns

### 6.1 Create an enquiry and consent record

Run as one transaction. The API must validate and normalize input before executing this pattern, and confirm sharing consent before commit.

```sql
BEGIN;

SELECT id, supplier_business_id
FROM listings
WHERE id = $1
  AND status = 'published'
FOR SHARE;

-- If no row is returned, reject the request. Take supplier_business_id from
-- this row; do not accept it from the client.

INSERT INTO enquiries (
    listing_id, supplier_business_id, user_id,
    contact_name, contact_phone, contact_email,
    project_location, message, requested_start_date, requested_duration,
    preferred_contact_method
) VALUES (
    $1, $2, $3,
    $4, $5, $6,
    $7, $8, $9, $10,
    $11
)
RETURNING id;

INSERT INTO enquiry_consent_records (
    enquiry_id, consent_type, consent_text_version,
    privacy_notice_version, consent_granted, source
) VALUES (
    $12, 'enquiry_sharing', $13, $14, true, $15
);

COMMIT;
```

If the required consent was not granted or either insert fails, roll back. A separate marketing-consent row is recorded only from the user's separate, explicit choice.

### 6.2 Create and issue a quotation version

The server loads the enquiry, checks that the actor is a supplier member of its business, calculates all amounts with decimal arithmetic, and then performs writes atomically:

```text
BEGIN
  Lock the quotation row (or create it from the authorized enquiry).
  Verify quotation.business_id matches enquiry.business_id.
  Allocate the next version_number while the quotation is locked.
  Insert quotation_versions with calculated totals and tax snapshot.
  Insert all quotation_items in display order.
  Reconcile sum(line_total) with grand_total and the documented totals formula.
  Set quotations.current_version_id to the new version.
  If issuing: set version.issued_at and quotation status/issued_at.
  Insert an audit_logs event.
COMMIT
```

On any validation or persistence failure, roll back the complete transaction. A status update without its version/items, or items without their parent version, is not a successful quotation write.

## 7. Indexing and query patterns

The DDL includes baseline indexes for expected access paths:

- User lookup: unique normalized email and phone.
- Membership authorization: `(user_id, supplier_business_id)` and primary key `(supplier_business_id, user_id)`.
- Supplier inventory: `(supplier_business_id, category_id)`; category/inventory filtering.
- Public catalogue: listing status/publication time, plus join from listings to equipment/category.
- Supplier dashboard: `(supplier_business_id, status, created_at)` for listings, enquiries, and quotations.
- Image rendering: listing/display order and one-primary-image partial unique index.
- Customer history: `(user_id, created_at)` for registered-user enquiries.
- Quote detail/history: enquiry, quote/version number, and version/display order.
- Audit review: entity, business, and actor timelines.

Do not index every column. Review real SQL with `EXPLAIN (ANALYZE, BUFFERS)` in a safe non-production environment and add indexes only for measured query patterns. A category filter traverses `listings -> equipment -> equipment_categories`; do not denormalize category onto a listing unless measured performance justifies the added consistency burden.

## 8. Neon environments, secrets, and migrations

### Environments

Recommended: separate development, staging, and production Neon projects or suitably isolated branches. Production must not share credentials or real data with development. Seed development and staging with synthetic or sanitized records.

Set environment variables in the deployment's secret manager, for example:

```text
DATABASE_URL=<pooled application connection string>
DATABASE_URL_DIRECT=<direct migration connection string>
```

These names are examples, not values. Never commit a real connection string, password, or API key. Use the pooled connection for application traffic when appropriate; use a direct connection for migrations and operations that require it. Grant each database role only the privileges it needs. Do not expose privileged credentials to a browser or mobile client.

### Migration promotion

1. Select Drizzle or Prisma before implementing the application and use one migration system consistently; this guide stays SQL-oriented and ORM-neutral.
2. Create a numbered, reviewable migration in version control. Never rely on manual production table edits.
3. Apply it to development, run database and API tests, then promote the same migration to staging.
4. Verify a release smoke test and backup/restore procedure in staging.
5. Apply the reviewed migration to production using the direct migration connection, with monitoring and a rollback/forward-fix plan.
6. Prefer additive changes: add nullable columns/tables, backfill and validate, deploy compatible application code, then add constraints or remove obsolete fields in a later migration.
7. Do not use destructive down-migrations as routine recovery for production data. Prefer a tested forward fix; restore from backup only under an approved recovery procedure.

Keep migration history in version control. Test migrations on an empty database and on a representative prior schema. Do not edit a migration after it has been applied to a shared environment.

## 9. Privacy, security, and operations

- Hash passwords with Argon2id or a properly tuned bcrypt implementation. Never log passwords, OTPs, raw challenge tokens, session tokens, or payment credentials.
- Use short-lived, single-use email/phone challenges. Rate-limit login, recovery, verification, and public enquiry endpoints.
- Authorize supplier operations by membership and renter operations by record ownership on every request.
- Return only published listing fields to anonymous users. Protect contact data, project locations, enquiries, and quotation amounts from unrelated users and suppliers.
- Capture the consent wording/version, privacy notice version, timestamp, source, and explicit action. Keep marketing consent separate.
- Define retention and deletion/pseudonymization for inactive accounts, guest enquiries, challenge rows, and audit history before launch. A foreign key is not a retention policy.
- Use TLS for connections and managed secret storage. Restrict database network access where deployment allows.
- Configure and regularly test Neon backups/restore, migration observability, connection limits, and alerts. Production readiness includes restore verification, not just successful backups.
- Review privacy notice, consent language, retention, data-subject request handling, and processing against applicable Kenyan data-protection requirements with qualified reviewers before launch.

## 10. Database validation checklist

### Schema and integrity

- [ ] A duplicate normalized email or phone number is rejected.
- [ ] Role assignments cannot reference an unknown role; public registration cannot self-assign admin.
- [ ] A supplier membership requires a supplier role assignment and cannot be duplicated.
- [ ] Individual equipment cannot store group quantities; quantity inventory must have valid non-negative totals and availability no greater than total.
- [ ] A listing cannot reference equipment belonging to a different supplier business.
- [ ] Only one image per listing can be primary; order values are unique and non-negative.
- [ ] An enquiry requires a reachable contact method, and preferred contact method matches available contact data.
- [ ] A guest enquiry is allowed with `user_id` null; registered enquiries retain their account link.
- [ ] An enquiry's listing and supplier business must match.
- [ ] A quotation's business matches both the enquiry and its creating supplier membership.
- [ ] A quotation's current version belongs to that same quotation.
- [ ] Quantity, unit price, subtotal, discount, tax, and line total checks reject invalid arithmetic inputs.
- [ ] Quotation version totals reconcile with their item lines under the documented formula.

### Authorization and workflows

- [ ] A supplier cannot read or mutate another business's equipment, listings, enquiries, or quotes.
- [ ] A renter cannot read another renter's private enquiries or accept their quote.
- [ ] Anonymous users see only published public listing fields.
- [ ] An unpublished listing cannot receive an enquiry through the API.
- [ ] Enquiry plus required consent commits or rolls back as one transaction.
- [ ] Issued quotation versions cannot be silently overwritten; new revisions receive new version numbers.
- [ ] Status transitions, quote expiry, and acceptance are checked server-side.
- [ ] Invalid uploads, excessive enquiry/login attempts, and expired/reused challenges are rejected.

## 11. Rollout order

1. Create isolated Neon environments, secret handling, migration workflow, and an empty-database integration test.
2. Add user, role, challenge, supplier-business, and membership tables; implement verified registration and onboarding.
3. Add categories, equipment, listings, and object-storage image metadata; implement safe publication and moderation.
4. Add guest/registered enquiry and consent workflows with transaction and abuse-control tests.
5. Add quotation versions and line items after tax/rounding decisions are confirmed; test totals, immutability, expiry, and acceptance authorization.
6. Complete privacy/security review, backup restoration, index review, production migration rehearsal, and controlled launch checks.

## 12. Decisions still requiring confirmation

Before treating this design as a final production contract, confirm the open business rules in Section 2—especially tax and rounding, supplier membership/invitation, verification and moderation, hire-rate units, and quotation acceptance. Define privacy retention and the approved consent text. Confirm whether the recommended defaults match the intended launch workflow. These decisions affect application behavior and must not be inferred from database defaults alone.
