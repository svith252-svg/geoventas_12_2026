-- =================================================================================
-- MIGRACIÓN: Módulo de Ingresos Diarios (Tesorería) - GeoVentas
-- Motor: PostgreSQL 12+ / Supabase / AWS RDS PostgreSQL
-- Fecha: 2026-10-16
-- Descripción: Creación de la tabla ingresos_diarios, tipo NUMERIC(18,2) con precisión
--              monetaria, TIMESTAMPTZ para compatibilidad UTC / America/Lima,
--              integridad referencial, CHECK (monto > 0), e índices optimizados.
-- =================================================================================

CREATE TABLE IF NOT EXISTS ingresos_diarios (
    id SERIAL PRIMARY KEY,
    fecha TIMESTAMPTZ NOT NULL,
    descripcion VARCHAR(250) NOT NULL,
    monto NUMERIC(18,2) NOT NULL,
    metodo_pago VARCHAR(50) NOT NULL DEFAULT 'Efectivo',
    proyecto_id VARCHAR(20) NULL,
    manzana_id VARCHAR(20) NULL,
    lote_id VARCHAR(20) NULL,
    cliente_id VARCHAR(20) NULL,
    numero_operacion VARCHAR(50) NULL,
    usuario_registro VARCHAR(100) NOT NULL DEFAULT 'Sistema',
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    es_eliminado BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_eliminacion TIMESTAMPTZ NULL,
    usuario_eliminacion VARCHAR(100) NULL,
    motivo_eliminacion VARCHAR(250) NULL,

    -- Restricción de Dominio Financiero: Monto > 0
    CONSTRAINT ck_ingresos_monto CHECK (monto > 0)
);

-- Claves Foráneas (Si las tablas maestras existen)
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'proyectos') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_ingresos_proyectos') THEN
            ALTER TABLE ingresos_diarios 
            ADD CONSTRAINT fk_ingresos_proyectos FOREIGN KEY (proyecto_id) 
            REFERENCES proyectos(id) ON DELETE SET NULL;
        END IF;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'manzanas') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_ingresos_manzanas') THEN
            ALTER TABLE ingresos_diarios 
            ADD CONSTRAINT fk_ingresos_manzanas FOREIGN KEY (manzana_id) 
            REFERENCES manzanas(id) ON DELETE NO ACTION;
        END IF;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'lotes') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_ingresos_lotes') THEN
            ALTER TABLE ingresos_diarios 
            ADD CONSTRAINT fk_ingresos_lotes FOREIGN KEY (lote_id) 
            REFERENCES lotes(id) ON DELETE SET NULL;
        END IF;
    END IF;

    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'clientes') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_ingresos_clientes') THEN
            ALTER TABLE ingresos_diarios 
            ADD CONSTRAINT fk_ingresos_clientes FOREIGN KEY (cliente_id) 
            REFERENCES clientes(id) ON DELETE SET NULL;
        END IF;
    END IF;
END $$;

-- Índices de Rendimiento para Consultas de Paginación y Filtros (Ignora eliminados)
CREATE INDEX IF NOT EXISTS ix_ingresos_fecha 
ON ingresos_diarios (fecha DESC) 
WHERE es_eliminado = FALSE;

CREATE INDEX IF NOT EXISTS ix_ingresos_proyecto 
ON ingresos_diarios (proyecto_id) 
WHERE es_eliminado = FALSE;

CREATE INDEX IF NOT EXISTS ix_ingresos_cliente 
ON ingresos_diarios (cliente_id) 
WHERE es_eliminado = FALSE;

CREATE INDEX IF NOT EXISTS ix_ingresos_operacion 
ON ingresos_diarios (metodo_pago, numero_operacion, fecha) 
WHERE es_eliminado = FALSE AND numero_operacion IS NOT NULL;
