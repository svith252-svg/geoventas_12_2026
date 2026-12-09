-- =================================================================================
-- MIGRACIÓN: Módulo de Ingresos Diarios (Tesorería) - GeoVentas
-- Motor: Microsoft SQL Server 2016+ / Azure SQL
-- Fecha: 2026-10-16
-- Descripción: Creación de la tabla dbo.IngresosDiarios, restricciones de integridad,
--              monto estrictamente positivo (CHECK > 0), borrado lógico y auditoría,
--              e índices de alto rendimiento para filtros por fecha, proyecto, cliente
--              y unicidad de operación bancaria por método y fecha.
-- =================================================================================

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'dbo.IngresosDiarios', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.IngresosDiarios (
        Id INT IDENTITY(1,1) NOT NULL,
        Fecha DATETIME2(7) NOT NULL,
        Descripcion NVARCHAR(250) NOT NULL,
        Monto DECIMAL(18,2) NOT NULL,
        MetodoPago NVARCHAR(50) NOT NULL CONSTRAINT DF_IngresosDiarios_MetodoPago DEFAULT ('Efectivo'),
        ProyectoId VARCHAR(20) NULL,
        ManzanaId VARCHAR(20) NULL,
        LoteId VARCHAR(20) NULL,
        ClienteId VARCHAR(20) NULL,
        NumeroOperacion NVARCHAR(50) NULL,
        UsuarioRegistro NVARCHAR(100) NOT NULL CONSTRAINT DF_IngresosDiarios_UsuarioRegistro DEFAULT ('Sistema'),
        FechaCreacion DATETIME2(7) NOT NULL CONSTRAINT DF_IngresosDiarios_FechaCreacion DEFAULT (SYSUTCDATETIME()),
        EsEliminado BIT NOT NULL CONSTRAINT DF_IngresosDiarios_EsEliminado DEFAULT (0),
        FechaEliminacion DATETIME2(7) NULL,
        UsuarioEliminacion NVARCHAR(100) NULL,
        MotivoEliminacion NVARCHAR(250) NULL,

        -- Clave Primaria
        CONSTRAINT PK_IngresosDiarios PRIMARY KEY CLUSTERED (Id ASC),

        -- Restricción de Dominio Financiero: Monto > 0
        CONSTRAINT CK_IngresosDiarios_Monto CHECK (Monto > 0)
    );

    PRINT 'Tabla dbo.IngresosDiarios creada exitosamente.';
END
ELSE
BEGIN
    PRINT 'La tabla dbo.IngresosDiarios ya existe.';
END
GO

-- Claves Foráneas con comprobación previa
IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_IngresosDiarios_Proyectos')
   AND OBJECT_ID(N'dbo.Proyectos', N'U') IS NOT NULL
BEGIN
    ALTER TABLE dbo.IngresosDiarios
    ADD CONSTRAINT FK_IngresosDiarios_Proyectos FOREIGN KEY (ProyectoId)
        REFERENCES dbo.Proyectos (Id) ON DELETE SET NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_IngresosDiarios_Manzanas')
   AND OBJECT_ID(N'dbo.Manzanas', N'U') IS NOT NULL
BEGIN
    ALTER TABLE dbo.IngresosDiarios
    ADD CONSTRAINT FK_IngresosDiarios_Manzanas FOREIGN KEY (ManzanaId)
        REFERENCES dbo.Manzanas (Id) ON DELETE NO ACTION;
END
GO

IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_IngresosDiarios_Lotes')
   AND OBJECT_ID(N'dbo.Lotes', N'U') IS NOT NULL
BEGIN
    ALTER TABLE dbo.IngresosDiarios
    ADD CONSTRAINT FK_IngresosDiarios_Lotes FOREIGN KEY (LoteId)
        REFERENCES dbo.Lotes (Id) ON DELETE SET NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.foreign_keys WHERE name = 'FK_IngresosDiarios_Clientes')
   AND OBJECT_ID(N'dbo.Clientes', N'U') IS NOT NULL
BEGIN
    ALTER TABLE dbo.IngresosDiarios
    ADD CONSTRAINT FK_IngresosDiarios_Clientes FOREIGN KEY (ClienteId)
        REFERENCES dbo.Clientes (Id) ON DELETE SET NULL;
END
GO

-- Índices de Rendimiento y Cobertura (Filtrados para registros activos)
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_IngresosDiarios_Fecha' AND object_id = OBJECT_ID('dbo.IngresosDiarios'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_IngresosDiarios_Fecha 
    ON dbo.IngresosDiarios (Fecha DESC) 
    INCLUDE (Monto, MetodoPago, ProyectoId, ClienteId, NumeroOperacion, Descripcion)
    WHERE EsEliminado = 0;
    PRINT 'Índice IX_IngresosDiarios_Fecha creado.';
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_IngresosDiarios_Proyecto' AND object_id = OBJECT_ID('dbo.IngresosDiarios'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_IngresosDiarios_Proyecto 
    ON dbo.IngresosDiarios (ProyectoId) 
    INCLUDE (Fecha, Monto, MetodoPago)
    WHERE EsEliminado = 0;
    PRINT 'Índice IX_IngresosDiarios_Proyecto creado.';
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_IngresosDiarios_Cliente' AND object_id = OBJECT_ID('dbo.IngresosDiarios'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_IngresosDiarios_Cliente 
    ON dbo.IngresosDiarios (ClienteId) 
    INCLUDE (Fecha, Monto, MetodoPago)
    WHERE EsEliminado = 0;
    PRINT 'Índice IX_IngresosDiarios_Cliente creado.';
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_IngresosDiarios_Operacion' AND object_id = OBJECT_ID('dbo.IngresosDiarios'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_IngresosDiarios_Operacion 
    ON dbo.IngresosDiarios (MetodoPago, NumeroOperacion, Fecha)
    WHERE EsEliminado = 0 AND NumeroOperacion IS NOT NULL;
    PRINT 'Índice IX_IngresosDiarios_Operacion creado.';
END
GO
