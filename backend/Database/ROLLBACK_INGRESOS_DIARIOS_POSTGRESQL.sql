-- =================================================================================
-- ROLLBACK: Módulo de Ingresos Diarios (Tesorería) - GeoVentas
-- Motor: PostgreSQL 12+ / Supabase / AWS RDS PostgreSQL
-- Fecha: 2026-10-16
-- Descripción: Elimina de manera segura índices y la tabla ingresos_diarios.
-- =================================================================================

DROP TABLE IF EXISTS ingresos_diarios CASCADE;
