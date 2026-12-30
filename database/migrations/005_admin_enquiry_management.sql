BEGIN;

ALTER TABLE app_admin_audit_logs
    DROP CONSTRAINT app_admin_audit_logs_action_check,
    DROP CONSTRAINT app_admin_audit_logs_entity_type_check,
    ADD CONSTRAINT app_admin_audit_logs_action_check
        CHECK (action IN ('supplier.created', 'listing.created', 'enquiry.status_updated')),
    ADD CONSTRAINT app_admin_audit_logs_entity_type_check
        CHECK (entity_type IN ('supplier_business', 'listing', 'enquiry'));

COMMIT;
