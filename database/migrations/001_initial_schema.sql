BEGIN;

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
    target TEXT NOT NULL CHECK (length(btrim(target)) > 0),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (expires_at > created_at),
    CHECK (consumed_at IS NULL OR consumed_at >= created_at),
    CHECK (
        (purpose = 'verify_email' AND channel = 'email')
        OR (purpose IN ('verify_phone', 'reset_password') AND channel IN ('email', 'sms'))
    )
);

CREATE INDEX auth_challenges_user_purpose_idx
    ON auth_challenges (user_id, purpose, created_at DESC);
CREATE INDEX auth_challenges_unconsumed_expiry_idx
    ON auth_challenges (expires_at)
    WHERE consumed_at IS NULL;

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

CREATE TABLE equipment_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (length(btrim(name)) > 0),
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    parent_category_id UUID
        REFERENCES equipment_categories(id) ON DELETE RESTRICT,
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
    inventory_type TEXT NOT NULL
        CHECK (inventory_type IN ('individual', 'quantity')),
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
    rate_unit TEXT NOT NULL CHECK (rate_unit IN ('hour', 'day', 'week', 'month')),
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

CREATE TABLE enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id UUID NOT NULL,
    supplier_business_id UUID NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    contact_name TEXT NOT NULL CHECK (length(btrim(contact_name)) > 0),
    contact_phone TEXT
        CHECK (contact_phone IS NULL OR length(btrim(contact_phone)) > 0),
    contact_email TEXT
        CHECK (contact_email IS NULL OR length(btrim(contact_email)) > 0),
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

CREATE INDEX quotation_versions_quote_version_idx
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

COMMIT;
