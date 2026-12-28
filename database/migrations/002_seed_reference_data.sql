BEGIN;

INSERT INTO roles (role_code, display_name) VALUES
    ('admin', 'Admin'),
    ('supplier', 'Supplier'),
    ('renter', 'Renter')
ON CONFLICT (role_code) DO UPDATE
SET display_name = EXCLUDED.display_name;

INSERT INTO equipment_categories (name, slug, description) VALUES
    ('Heavy construction machinery', 'heavy-construction-machinery', 'Large earthmoving and construction machinery.'),
    ('Concrete equipment', 'concrete-equipment', 'Equipment used for concrete mixing, placement, and finishing.'),
    ('Power tools', 'power-tools', 'Portable and stationary powered construction tools.'),
    ('Surveying and measuring equipment', 'surveying-measuring-equipment', 'Surveying, leveling, and measurement instruments.'),
    ('Generators and site utilities', 'generators-site-utilities', 'Generators and supporting site utility equipment.'),
    ('Road construction equipment', 'road-construction-equipment', 'Machinery and equipment for road construction and maintenance.'),
    ('Cutting and drilling equipment', 'cutting-drilling-equipment', 'Equipment used for cutting, coring, and drilling.')
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    is_active = true,
    updated_at = now();

COMMIT;
