-- La sede de la costa pasa de Valparaíso a Viña del Mar (misma sede: conserva horarios y citas).
UPDATE "locations"
SET "slug" = 'vina-del-mar',
    "name" = 'Viña del Mar',
    "city" = 'Viña del Mar',
    "latitude" = -33.0153,
    "longitude" = -71.55,
    "updated_at" = now()
WHERE "slug" = 'valparaiso';
