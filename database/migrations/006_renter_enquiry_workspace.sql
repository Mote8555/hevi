BEGIN;

ALTER TABLE enquiries
    ADD COLUMN auth_user_id TEXT;

CREATE INDEX enquiries_auth_user_created_idx
    ON enquiries (auth_user_id, created_at DESC)
    WHERE auth_user_id IS NOT NULL;

COMMIT;
