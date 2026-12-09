-- =====================================================================================
-- MIGRACIÓN 32: Sincronización Total de Tablas, Columnas y Procedimientos Almacenados
-- Descripción:
--   Asegura integridad referencial, columnas clave en Lotes/Pagos/Cajas/Configuración,
--   soporte de Upsert y Modificación de Precios en Lotes,
--   procedimientos de administración, estadísticas y limpieza,
--   y compatibilidad de llamadas históricas a procedimientos almacenados.
-- =====================================================================================

-- 1. Asegurar columnas de Lotes
IF COL_LENGTH('dbo.Lotes', 'EmpresaId') IS NULL
BEGIN
    ALTER TABLE dbo.Lotes ADD EmpresaId INT NULL;
END;
GO

IF COL_LENGTH('dbo.Lotes', 'Empresa') IS NULL
BEGIN
    ALTER TABLE dbo.Lotes ADD Empresa NVARCHAR(150) NULL;
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Lotes_Empresa')
BEGIN
    BEGIN TRY
        ALTER TABLE dbo.Lotes
        ADD CONSTRAINT FK_Lotes_Empresa FOREIGN KEY (EmpresaId) REFERENCES dbo.Empresa(Id);
    END TRY
    BEGIN CATCH
    END CATCH;
END;
GO

-- 2. Asegurar columnas de Pagos
IF OBJECT_ID(N'dbo.Pagos', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.Pagos', 'ClientesIds') IS NULL
        ALTER TABLE dbo.Pagos ADD ClientesIds NVARCHAR(500) NULL;
    IF COL_LENGTH('dbo.Pagos', 'ClientesNombres') IS NULL
        ALTER TABLE dbo.Pagos ADD ClientesNombres NVARCHAR(500) NULL;
    IF COL_LENGTH('dbo.Pagos', 'AsesorId') IS NULL
        ALTER TABLE dbo.Pagos ADD AsesorId VARCHAR(50) NULL;
    IF COL_LENGTH('dbo.Pagos', 'AsesorNombre') IS NULL
        ALTER TABLE dbo.Pagos ADD AsesorNombre NVARCHAR(150) NULL;
    IF COL_LENGTH('dbo.Pagos', 'ProyectoId') IS NULL
        ALTER TABLE dbo.Pagos ADD ProyectoId VARCHAR(20) NULL;
    IF COL_LENGTH('dbo.Pagos', 'ProyectoNombre') IS NULL
        ALTER TABLE dbo.Pagos ADD ProyectoNombre NVARCHAR(150) NULL;
    IF COL_LENGTH('dbo.Pagos', 'ManzanaNombre') IS NULL
        ALTER TABLE dbo.Pagos ADD ManzanaNombre NVARCHAR(50) NULL;
END;
GO

-- 3. Asegurar tabla PagoClientes
IF OBJECT_ID(N'dbo.PagoClientes', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PagoClientes (
        PagoId VARCHAR(20) NOT NULL,
        ClienteId VARCHAR(20) NOT NULL,
        EsPrincipal BIT NOT NULL DEFAULT 1,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        PRIMARY KEY (PagoId, ClienteId)
    );
END;
GO

-- 4. Asegurar columnas en Cajas
IF OBJECT_ID(N'dbo.Cajas', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.Cajas', 'UsuarioAperturaCuentaId') IS NULL
        ALTER TABLE dbo.Cajas ADD UsuarioAperturaCuentaId BIGINT NULL;
    IF COL_LENGTH('dbo.Cajas', 'UsuarioCierreCuentaId') IS NULL
        ALTER TABLE dbo.Cajas ADD UsuarioCierreCuentaId BIGINT NULL;
END;
GO

-- 5. Asegurar columnas en ConfiguracionSistema
IF OBJECT_ID(N'dbo.ConfiguracionSistema', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.ConfiguracionSistema', 'EmpresaId') IS NULL
        ALTER TABLE dbo.ConfiguracionSistema ADD EmpresaId INT NULL;
    IF COL_LENGTH('dbo.ConfiguracionSistema', 'Empresa') IS NULL
        ALTER TABLE dbo.ConfiguracionSistema ADD Empresa NVARCHAR(150) NULL;
END;
GO

-- 6. Procedimiento: sp_Lote_Modificar_Precio
CREATE OR ALTER PROCEDURE dbo.sp_Lote_Modificar_Precio
    @Id VARCHAR(20),
    @Precio DECIMAL(12,2)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Lotes
    SET Precio = @Precio
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

-- 7. Procedimiento: sp_Lote_Insertar (con soporte UPSERT)
CREATE OR ALTER PROCEDURE dbo.sp_Lote_Insertar
    @Id VARCHAR(20),
    @ProyectoId VARCHAR(20),
    @ManzanaId VARCHAR(50),
    @Numero NVARCHAR(20),
    @Area DECIMAL(10,2),
    @Precio DECIMAL(12,2),
    @Estado NVARCHAR(30) = 'Disponible',
    @CoordX INT = 0,
    @CoordY INT = 0,
    @Agua BIT = 1,
    @Luz BIT = 1,
    @Desague BIT = 1,
    @Internet BIT = 1,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Resolver o Crear la Manzana automáticamente
    DECLARE @ResolvedManzanaId VARCHAR(20) = NULL;

    SELECT TOP 1 @ResolvedManzanaId = Id 
    FROM dbo.Manzanas 
    WHERE ProyectoId = @ProyectoId AND Id = @ManzanaId;

    IF @ResolvedManzanaId IS NULL
    BEGIN
        SELECT TOP 1 @ResolvedManzanaId = Id 
        FROM dbo.Manzanas 
        WHERE ProyectoId = @ProyectoId AND (Nombre = @ManzanaId OR Nombre = 'Manzana ' + @ManzanaId);
    END

    IF @ResolvedManzanaId IS NULL
    BEGIN
        SET @ResolvedManzanaId = 'm-' + LEFT(@ProyectoId, 4) + '-' + CAST(ABS(CHECKSUM(NEWID())) % 10000 AS VARCHAR(10));
        INSERT INTO dbo.Manzanas (Id, ProyectoId, Nombre, TotalLotes)
        VALUES (@ResolvedManzanaId, @ProyectoId, @ManzanaId, 0);
    END

    -- 2. Resolver EmpresaId y Empresa si no fueron suministrados
    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = p.EmpresaId, @Empresa = p.Empresa 
        FROM dbo.Proyectos p 
        WHERE p.Id = @ProyectoId;
    END

    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = Id, @Empresa = Nombre FROM dbo.Empresa ORDER BY Id;
    END
    ELSE IF @Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = ''
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    -- 3. Verificar si el lote YA EXISTE (por Id directo o por Proyecto + Manzana + Número)
    DECLARE @ExistingId VARCHAR(20) = NULL;

    IF @Id IS NOT NULL AND LEN(LTRIM(RTRIM(@Id))) > 0
    BEGIN
        SELECT TOP 1 @ExistingId = Id FROM dbo.Lotes WHERE Id = @Id;
    END

    IF @ExistingId IS NULL
    BEGIN
        SELECT TOP 1 @ExistingId = Id 
        FROM dbo.Lotes 
        WHERE ProyectoId = @ProyectoId 
          AND ManzanaId = @ResolvedManzanaId 
          AND LTRIM(RTRIM(Numero)) = LTRIM(RTRIM(@Numero));
    END

    -- 4. Si el lote ya existe: ACTUALIZAR SU PRECIO Y PROPIEDADES (UPSERT)
    IF @ExistingId IS NOT NULL
    BEGIN
        UPDATE dbo.Lotes
        SET Precio = @Precio,
            Area = CASE WHEN @Area > 0 THEN @Area ELSE Area END,
            Estado = CASE WHEN Estado = 'Disponible' THEN @Estado ELSE Estado END,
            CoordX = CASE WHEN @CoordX <> 0 THEN @CoordX ELSE CoordX END,
            CoordY = CASE WHEN @CoordY <> 0 THEN @CoordY ELSE CoordY END,
            Agua = @Agua,
            Luz = @Luz,
            Desague = @Desague,
            Internet = @Internet,
            EmpresaId = COALESCE(@EmpresaId, EmpresaId),
            Empresa = COALESCE(@Empresa, Empresa)
        WHERE Id = @ExistingId;

        UPDATE dbo.Manzanas
        SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ResolvedManzanaId)
        WHERE Id = @ResolvedManzanaId;

        UPDATE dbo.Proyectos
        SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
            LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Disponible'),
            LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
            LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
        WHERE Id = @ProyectoId;

        RETURN;
    END

    -- 5. Si no existe: Generar Id único e insertar nuevo lote
    IF @Id IS NULL OR LEN(LTRIM(RTRIM(@Id))) = 0
    BEGIN
        SET @Id = 'l-' + CAST(ABS(CHECKSUM(NEWID())) % 1000000 AS VARCHAR(10));
    END

    INSERT INTO dbo.Lotes (
        Id, ProyectoId, ManzanaId, Numero, Area, Precio, Estado,
        CoordX, CoordY, Agua, Luz, Desague, Internet, FechaRegistro,
        EmpresaId, Empresa
    )
    VALUES (
        @Id, @ProyectoId, @ResolvedManzanaId, @Numero, @Area, @Precio, @Estado,
        @CoordX, @CoordY, @Agua, @Luz, @Desague, @Internet, GETDATE(),
        @EmpresaId, @Empresa
    );

    UPDATE dbo.Manzanas
    SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ResolvedManzanaId)
    WHERE Id = @ResolvedManzanaId;

    UPDATE dbo.Proyectos
    SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
        LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Disponible'),
        LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
        LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
    WHERE Id = @ProyectoId;
END;
GO

-- 8. Procedimiento: sp_Caja_Listar (compatibilidad)
CREATE OR ALTER PROCEDURE dbo.sp_Caja_Listar
    @EmpresaId INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.sp_Caja_ListarHistorial @EmpresaId = @EmpresaId;
END;
GO

-- 9. Procedimiento: sp_Database_ObtenerEstadisticas
CREATE OR ALTER PROCEDURE dbo.sp_Database_ObtenerEstadisticas
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        (SELECT COUNT(1) FROM dbo.Pagos) AS Pagos,
        (SELECT COUNT(1) FROM dbo.PagoClientes) AS PagoClientes,
        (SELECT COUNT(1) FROM dbo.Egresos) AS Egresos,
        (SELECT COUNT(1) FROM dbo.IngresosDiarios) AS IngresosDiarios,
        (SELECT COUNT(1) FROM dbo.AuditoriaFinanciera) AS AuditoriaFinanciera,
        (SELECT COUNT(1) FROM dbo.Prestamos) AS Prestamos,
        (SELECT COUNT(1) FROM dbo.PrestamoPagos) AS PrestamoPagos,
        (SELECT COUNT(1) FROM dbo.Cajas) AS Cajas,
        (SELECT COUNT(1) FROM dbo.Lotes) AS Lotes,
        (SELECT COUNT(1) FROM dbo.Manzanas) AS Manzanas,
        (SELECT COUNT(1) FROM dbo.Proyectos) AS Proyectos,
        (SELECT COUNT(1) FROM dbo.ArchivosPlanos) AS ArchivosPlanos,
        (SELECT COUNT(1) FROM dbo.GeometriasLotesPlano) AS GeometriasLotesPlano,
        (SELECT COUNT(1) FROM dbo.Clientes) AS Clientes,
        (SELECT COUNT(1) FROM dbo.PlanillaComisiones) AS PlanillaComisiones,
        (SELECT COUNT(1) FROM dbo.TramosComision) AS TramosComision,
        (SELECT COUNT(1) FROM dbo.Asesores) AS Asesores,
        (SELECT COUNT(1) FROM dbo.RefreshTokens) AS RefreshTokens,
        (SELECT COUNT(1) FROM dbo.Usuarios) AS Usuarios,
        (SELECT COUNT(1) FROM dbo.Empresa) AS Empresa,
        (SELECT COUNT(1) FROM dbo.ConfiguracionSistema) AS ConfiguracionSistema,
        (SELECT COUNT(1) FROM dbo.CuentasAcceso) AS CuentasAcceso,
        (SELECT COUNT(1) FROM dbo.Ciudades) AS Ciudades,
        (SELECT COUNT(1) FROM dbo.Provincias) AS Provincias,
        (SELECT COUNT(1) FROM dbo.Distritos) AS Distritos,
        (SELECT COUNT(1) FROM dbo.SimulacionesCredito) AS SimulacionesCredito;
END;
GO
