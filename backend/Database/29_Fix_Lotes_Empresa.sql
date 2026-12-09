-- =====================================================================================
-- MIGRACIÓN 29: Soporte y persistencia de EmpresaId y Empresa en Lotes
-- Descripción:
--   Asegura que las columnas EmpresaId y Empresa existan en dbo.Lotes,
--   actualiza los stored procedures de Inserción, Actualización, Listado y Consulta
--   para guardar y retornar la empresa asociada al lote (heredada de Proyecto o suministrada),
--   y asigna la empresa por defecto a los registros existentes que tengan estos campos en NULL.
-- =====================================================================================

-- 1. Asegurar columnas EmpresaId y Empresa en dbo.Lotes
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

-- 2. Asegurar clave foránea a dbo.Empresa si no existe
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Lotes_Empresa')
BEGIN
    ALTER TABLE dbo.Lotes
    ADD CONSTRAINT FK_Lotes_Empresa FOREIGN KEY (EmpresaId) REFERENCES dbo.Empresa(Id);
END;
GO

-- 3. Actualizar lotes existentes con EmpresaId nulo
UPDATE l
SET l.EmpresaId = COALESCE(p.EmpresaId, e.Id, 1),
    l.Empresa = COALESCE(p.Empresa, e.Nombre, N'Inmobiliaria Geoventas')
FROM dbo.Lotes l
LEFT JOIN dbo.Proyectos p ON l.ProyectoId = p.Id
CROSS JOIN (SELECT TOP 1 Id, Nombre FROM dbo.Empresa ORDER BY Id) e
WHERE l.EmpresaId IS NULL OR l.Empresa IS NULL;
GO

-- 4. Actualizar sp_Lote_Insertar con soporte para EmpresaId y Empresa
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

    -- 1. Resolver o Crear la Manzana automáticamente para evitar errores de Foreign Key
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

    -- 2. Asegurar que @Id sea único y no nulo
    IF @Id IS NULL OR LEN(LTRIM(RTRIM(@Id))) = 0
    BEGIN
        SET @Id = 'l-' + CAST(ABS(CHECKSUM(NEWID())) % 1000000 AS VARCHAR(10));
    END

    -- 3. Resolver EmpresaId y Empresa si no fueron suministrados
    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = p.EmpresaId, @Empresa = p.Empresa 
        FROM dbo.Proyectos p 
        WHERE p.Id = @ProyectoId;
    END

    IF @EmpresaId IS NULL
    BEGIN
        SET @EmpresaId = dbo.fn_EmpresaActual();
    END

    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = Id, @Empresa = Nombre FROM dbo.Empresa ORDER BY Id;
    END
    ELSE IF @Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = ''
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    -- 4. Insertar el Lote en la base de datos con su EmpresaId y Empresa
    INSERT INTO dbo.Lotes (
        Id, ProyectoId, ManzanaId, Numero, Area, Precio, Estado,
        CoordX, CoordY, Agua, Luz, Desague, Internet, FechaRegistro,
        EmpresaId, Empresa
    )
    VALUES (
        @Id, @ProyectoId, @ResolvedManzanaId, @Numero, @Area, @Precio, @Estado,
        @CoordX, @CoordY, @Agua, @Luz, @Desague, @Internet, dbo.fn_GetSystemDate(),
        @EmpresaId, @Empresa
    );

    -- 5. Actualizar total de lotes de la manzana
    UPDATE dbo.Manzanas
    SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ResolvedManzanaId)
    WHERE Id = @ResolvedManzanaId;

    -- 6. Actualizar contadores del proyecto
    UPDATE dbo.Proyectos
    SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
        LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Disponible'),
        LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
        LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
    WHERE Id = @ProyectoId;
END;
GO

-- 5. Actualizar sp_Lote_Actualizar con soporte para EmpresaId y Empresa
CREATE OR ALTER PROCEDURE dbo.sp_Lote_Actualizar
    @Id VARCHAR(20),
    @Numero NVARCHAR(20),
    @Area DECIMAL(10,2),
    @Precio DECIMAL(12,2),
    @ManzanaId VARCHAR(20) = NULL,
    @CoordX INT = NULL,
    @CoordY INT = NULL,
    @Agua BIT = NULL,
    @Luz BIT = NULL,
    @Desague BIT = NULL,
    @Internet BIT = NULL,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    IF @Area < 0 OR @Precio < 0 
        THROW 51131, 'El area y el precio no pueden ser negativos.', 1;

    IF @EmpresaId IS NOT NULL AND (@Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = '')
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    UPDATE l 
    SET Numero = @Numero,
        Area = @Area,
        Precio = @Precio,
        ManzanaId = COALESCE(@ManzanaId, l.ManzanaId),
        CoordX = COALESCE(@CoordX, l.CoordX),
        CoordY = COALESCE(@CoordY, l.CoordY),
        Agua = COALESCE(@Agua, l.Agua),
        Luz = COALESCE(@Luz, l.Luz),
        Desague = COALESCE(@Desague, l.Desague),
        Internet = COALESCE(@Internet, l.Internet),
        EmpresaId = COALESCE(@EmpresaId, l.EmpresaId, p.EmpresaId, 1),
        Empresa = COALESCE(@Empresa, l.Empresa, p.Empresa, N'Inmobiliaria Geoventas')
    FROM dbo.Lotes l 
    LEFT JOIN dbo.Proyectos p ON p.Id = l.ProyectoId
    WHERE l.Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

-- 6. Actualizar sp_Lote_ListarPorProyecto incluyendo EmpresaId y Empresa
CREATE OR ALTER PROCEDURE dbo.sp_Lote_ListarPorProyecto
    @ProyectoId VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        l.Id, l.ProyectoId, l.ManzanaId, m.Nombre AS NombreManzana,
        l.Numero, l.Area, l.Precio, l.Estado,
        l.CoordX, l.CoordY, l.Agua, l.Luz, l.Desague, l.Internet,
        l.FechaRegistro,
        COALESCE(l.EmpresaId, p.EmpresaId, 1) AS EmpresaId,
        COALESCE(l.Empresa, p.Empresa, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Lotes l
    INNER JOIN dbo.Manzanas m ON l.ManzanaId = m.Id
    LEFT JOIN dbo.Proyectos p ON l.ProyectoId = p.Id
    WHERE l.ProyectoId = @ProyectoId
    ORDER BY m.Nombre, l.Numero;
END;
GO

-- 7. Actualizar sp_Lote_ObtenerPorId incluyendo EmpresaId y Empresa
CREATE OR ALTER PROCEDURE dbo.sp_Lote_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        l.Id, l.ProyectoId, l.ManzanaId, m.Nombre AS NombreManzana,
        l.Numero, l.Area, l.Precio, l.Estado,
        l.CoordX, l.CoordY, l.Agua, l.Luz, l.Desague, l.Internet,
        l.FechaRegistro,
        COALESCE(l.EmpresaId, p.EmpresaId, 1) AS EmpresaId,
        COALESCE(l.Empresa, p.Empresa, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Lotes l
    INNER JOIN dbo.Manzanas m ON l.ManzanaId = m.Id
    LEFT JOIN dbo.Proyectos p ON l.ProyectoId = p.Id
    WHERE l.Id = @Id;
END;
GO
