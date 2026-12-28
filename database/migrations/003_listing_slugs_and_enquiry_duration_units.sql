BEGIN;

ALTER TABLE listings
    ADD COLUMN slug TEXT;

UPDATE listings
SET slug = COALESCE(
        NULLIF(trim(both '-' from regexp_replace(lower(btrim(title)), '[^a-z0-9]+', '-', 'g')), ''),
        'listing'
    )
|| '-' || replace(id::text, '-', '');

ALTER TABLE listings
    ALTER COLUMN slug SET NOT NULL,
    ADD CONSTRAINT listings_slug_format_check
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

CREATE UNIQUE INDEX listings_slug_uq ON listings (slug);

ALTER TABLE enquiries
    ADD COLUMN requested_duration_unit TEXT NOT NULL DEFAULT 'day'
        CHECK (requested_duration_unit IN ('day', 'week', 'month'));

COMMIT;
