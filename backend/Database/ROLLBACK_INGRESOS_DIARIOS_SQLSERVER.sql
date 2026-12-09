-- =================================================================================
-- ROLLBACK: Módulo de Ingresos Diarios (Tesorería) - GeoVentas
-- Motor: Microsoft SQL Server 2016+ / Azure SQL
-- Fecha: 2026-10-16
-- Descripción: Elimina de manera segura índices, claves foráneas y la tabla dbo.IngresosDiarios.
-- =================================================================================

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'dbo.IngresosDiarios', N'U') IS NOT NULL
BEGIN
    -- 1. Eliminar Índices Secundarios
    IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_IngresosDiarios_Operacion' AND object_id = OBJECT_ID('dbo.IngresosDiarios'))
        DROP INDEX IX_IngresosDiarios_Operacion ON dbo.IngresosDiarios;

    IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_IngresosDiarios_Cliente' AND object_id = OBJECT_ID('dbo.IngresosDiarios'))
        DROP INDEX IX_IngresosDiarios_Cliente ON dbo.IngresosDiarios;

    IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_IngresosDiarios_Proyecto' AND object_id = OBJECT_ID('dbo.IngresosDiarios'))
        DROP INDEX IX_IngresosDiarios_Proyecto ON dbo.IngresosDiarios;

    IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_IngresosDiarios_Fecha' AND object_id = OBJECT_ID('dbo.IngresosDiarios'))
        DROP INDEX IX_IngresosDiarios_Fecha ON dbo.IngresosDiarios;

    -- 2. Eliminar Claves Foráneas
    IF EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_IngresosDiarios_Clientes')
        ALTER TABLE dbo.IngresosDiarios DROP CONSTRAINT FK_IngresosDiarios_Clientes;

    IF EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_IngresosDiarios_Lotes')
        ALTER TABLE dbo.IngresosDiarios DROP CONSTRAINT FK_IngresosDiarios_Lotes;

    IF EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_IngresosDiarios_Manzanas')
        ALTER TABLE dbo.IngresosDiarios DROP CONSTRAINT FK_IngresosDiarios_Manzanas;

    IF EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_IngresosDiarios_Proyectos')
        ALTER TABLE dbo.IngresosDiarios DROP CONSTRAINT FK_IngresosDiarios_Proyectos;

    -- 3. Eliminar Tabla Principal
    DROP TABLE dbo.IngresosDiarios;

    PRINT 'Rollback completado: Tabla dbo.IngresosDiarios eliminada exitosamente.';
END
ELSE
BEGIN
    PRINT 'Aviso: La tabla dbo.IngresosDiarios no existe en la base de datos.';
END
GO
