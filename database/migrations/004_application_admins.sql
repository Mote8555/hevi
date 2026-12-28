BEGIN;

CREATE TABLE app_admins (
    auth_user_id TEXT PRIMARY KEY CHECK (length(btrim(auth_user_id)) > 0),
    granted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE app_admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_auth_user_id TEXT NOT NULL,
    action TEXT NOT NULL
        CHECK (action IN ('supplier.created', 'listing.created')),
    entity_type TEXT NOT NULL
        CHECK (entity_type IN ('supplier_business', 'listing')),
    entity_id UUID NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX app_admin_audit_logs_entity_created_idx
    ON app_admin_audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX app_admin_audit_logs_actor_created_idx
    ON app_admin_audit_logs (actor_auth_user_id, created_at DESC);

COMMIT;
