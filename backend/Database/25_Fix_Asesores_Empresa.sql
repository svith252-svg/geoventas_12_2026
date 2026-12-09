-- =====================================================================================
-- MIGRACIÓN 25: Soporte y persistencia de EmpresaId, Empresa y Dni en Asesores
-- Descripción:
--   Asegura las columnas Dni, EmpresaId y Empresa en dbo.Asesores,
--   actualiza los stored procedures de Inserción, Actualización, Listado y Consulta
--   para guardar y retornar la empresa asociada al asesor, y asigna la empresa
--   por defecto a los registros existentes que tengan estos campos en NULL.
-- =====================================================================================

-- 1. Asegurar columna Dni en dbo.Asesores
IF COL_LENGTH('dbo.Asesores', 'Dni') IS NULL
BEGIN
    ALTER TABLE dbo.Asesores ADD Dni NVARCHAR(30) NULL;
END;
GO

-- 2. Asegurar columnas EmpresaId y Empresa en dbo.Asesores
IF COL_LENGTH('dbo.Asesores', 'EmpresaId') IS NULL
BEGIN
    ALTER TABLE dbo.Asesores ADD EmpresaId INT NULL;
END;
GO

IF COL_LENGTH('dbo.Asesores', 'Empresa') IS NULL
BEGIN
    ALTER TABLE dbo.Asesores ADD Empresa NVARCHAR(150) NULL;
END;
GO

-- 3. Asegurar clave foránea a dbo.Empresa si no existe
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Asesores_Empresa')
BEGIN
    ALTER TABLE dbo.Asesores
    ADD CONSTRAINT FK_Asesores_Empresa FOREIGN KEY (EmpresaId) REFERENCES dbo.Empresa(Id);
END;
GO

-- 4. Actualizar registros existentes que tengan EmpresaId o Empresa en NULL
UPDATE a
SET a.EmpresaId = COALESCE(a.EmpresaId, e.Id, 1),
    a.Empresa = COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas')
FROM dbo.Asesores a
CROSS JOIN (SELECT TOP 1 Id, Nombre FROM dbo.Empresa ORDER BY Id) e
WHERE a.EmpresaId IS NULL OR a.Empresa IS NULL;
GO

-- 5. Actualizar sp_Asesor_Insertar con soporte para EmpresaId, Empresa y Dni
CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Insertar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @AvatarUrl NVARCHAR(500) = NULL,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL,
    @Dni NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Asignar empresa por defecto si viene NULL
    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = Id, @Empresa = Nombre FROM dbo.Empresa ORDER BY Id;
    END
    ELSE IF @Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = ''
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    INSERT INTO dbo.Asesores (
        Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, 
        AvatarUrl, EmpresaId, Empresa, Dni
    )
    VALUES (
        @Id, @Nombre, @Telefono, @Email, 0, 5.0, 1, 
        @AvatarUrl, @EmpresaId, @Empresa, @Dni
    );

    SELECT @Id AS Id;
END;
GO

-- 6. Actualizar sp_Asesor_Actualizar con soporte para EmpresaId, Empresa y Dni
CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Actualizar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Activo BIT = 1,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL,
    @Dni NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Resolver nombre de empresa si viene EmpresaId
    IF @EmpresaId IS NOT NULL AND (@Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = '')
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    UPDATE dbo.Asesores
    SET Nombre = @Nombre,
        Telefono = @Telefono,
        Email = @Email,
        Activo = COALESCE(@Activo, Activo),
        EmpresaId = COALESCE(@EmpresaId, EmpresaId, 1),
        Empresa = COALESCE(@Empresa, Empresa),
        Dni = COALESCE(@Dni, Dni)
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

-- 7. Actualizar sp_Asesor_Listar para retornar EmpresaId, EmpresaNombre, Empresa y Dni
CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Listar
    @EmpresaId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        a.Id, 
        a.Nombre, 
        a.Telefono, 
        a.Email, 
        a.TotalVentas, 
        a.Calificacion, 
        a.Activo, 
        a.AvatarUrl, 
        a.Clave, 
        a.Rol, 
        a.FechaRegistro,
        a.Dni,
        COALESCE(a.EmpresaId, e.Id, 1) AS EmpresaId,
        COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS EmpresaNombre,
        COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Asesores a
    LEFT JOIN dbo.Empresa e ON a.EmpresaId = e.Id
    WHERE (@EmpresaId IS NULL OR a.EmpresaId = @EmpresaId)
    ORDER BY a.Nombre ASC;
END;
GO

-- 8. Actualizar sp_Asesor_ObtenerPorId para retornar EmpresaId, EmpresaNombre, Empresa y Dni
CREATE OR ALTER PROCEDURE dbo.sp_Asesor_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        a.Id, 
        a.Nombre, 
        a.Telefono, 
        a.Email, 
        a.TotalVentas, 
        a.Calificacion, 
        a.Activo, 
        a.AvatarUrl, 
        a.Clave, 
        a.Rol, 
        a.FechaRegistro,
        a.Dni,
        COALESCE(a.EmpresaId, e.Id, 1) AS EmpresaId,
        COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS EmpresaNombre,
        COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Asesores a
    LEFT JOIN dbo.Empresa e ON a.EmpresaId = e.Id
    WHERE a.Id = @Id;
END;
GO
