-- =====================================================================================
-- MIGRACIÓN 24: Soporte y persistencia de EmpresaId y Empresa en Clientes
-- Descripción:
--   Asegura que las columnas EmpresaId y Empresa existan en dbo.Clientes,
--   actualiza los stored procedures de Inserción, Actualización, Listado y Consulta
--   para guardar y retornar la empresa asociada al cliente, y asigna la empresa
--   por defecto a los registros existentes que tengan estos campos en NULL.
-- =====================================================================================

-- 1. Asegurar columnas EmpresaId y Empresa en dbo.Clientes
IF COL_LENGTH('dbo.Clientes', 'EmpresaId') IS NULL
BEGIN
    ALTER TABLE dbo.Clientes ADD EmpresaId INT NULL;
END;
GO

IF COL_LENGTH('dbo.Clientes', 'Empresa') IS NULL
BEGIN
    ALTER TABLE dbo.Clientes ADD Empresa NVARCHAR(150) NULL;
END;
GO

-- 2. Asegurar clave foránea a dbo.Empresa si no existe
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Clientes_Empresa')
BEGIN
    ALTER TABLE dbo.Clientes
    ADD CONSTRAINT FK_Clientes_Empresa FOREIGN KEY (EmpresaId) REFERENCES dbo.Empresa(Id);
END;
GO

-- 3. Actualizar registros existentes que tengan EmpresaId o Empresa en NULL
UPDATE c
SET c.EmpresaId = COALESCE(c.EmpresaId, e.Id, 1),
    c.Empresa = COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas')
FROM dbo.Clientes c
CROSS JOIN (SELECT TOP 1 Id, Nombre FROM dbo.Empresa ORDER BY Id) e
WHERE c.EmpresaId IS NULL OR c.Empresa IS NULL;
GO

-- 4. Actualizar sp_Cliente_Insertar con soporte para EmpresaId y Empresa
CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Insertar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Dni NVARCHAR(30) = NULL,
    @Direccion NVARCHAR(250) = NULL,
    @ProyectoInteresadoId VARCHAR(20) = NULL,
    @LoteInteresado NVARCHAR(50) = NULL,
    @Estado NVARCHAR(50) = N'Interesado',
    @AsesorId VARCHAR(50) = NULL,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Estado IS NULL OR LTRIM(RTRIM(@Estado)) = ''
        SET @Estado = N'Interesado';

    -- Validar que ProyectoInteresadoId exista en dbo.Proyectos para prevenir error FK
    IF @ProyectoInteresadoId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @ProyectoInteresadoId)
        SET @ProyectoInteresadoId = NULL;

    -- Asignar empresa por defecto si viene NULL
    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = Id, @Empresa = Nombre FROM dbo.Empresa ORDER BY Id;
    END
    ELSE IF @Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = ''
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    INSERT INTO dbo.Clientes (
        Id, Nombre, Telefono, Email, Dni, Direccion, 
        ProyectoInteresadoId, LoteInteresado, Estado, AsesorId, 
        FechaRegistro, EmpresaId, Empresa
    )
    VALUES (
        @Id, @Nombre, @Telefono, @Email, @Dni, @Direccion, 
        @ProyectoInteresadoId, @LoteInteresado, @Estado, @AsesorId, 
        dbo.fn_GetSystemDate(), @EmpresaId, @Empresa
    );

    SELECT @Id AS Id;
END;
GO

-- 5. Actualizar sp_Cliente_Actualizar con soporte para EmpresaId y Empresa
CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Actualizar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Dni NVARCHAR(30) = NULL,
    @Direccion NVARCHAR(250) = NULL,
    @ProyectoInteresadoId VARCHAR(20) = NULL,
    @LoteInteresado NVARCHAR(50) = NULL,
    @Estado NVARCHAR(50) = N'Interesado',
    @AsesorId VARCHAR(50) = NULL,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Estado IS NULL OR LTRIM(RTRIM(@Estado)) = ''
        SET @Estado = N'Interesado';

    -- Validar que ProyectoInteresadoId exista en dbo.Proyectos para prevenir error FK
    IF @ProyectoInteresadoId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @ProyectoInteresadoId)
        SET @ProyectoInteresadoId = NULL;

    -- Resolver nombre de empresa si viene EmpresaId
    IF @EmpresaId IS NOT NULL AND (@Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = '')
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    UPDATE dbo.Clientes
    SET Nombre = @Nombre,
        Telefono = @Telefono,
        Email = @Email,
        Dni = @Dni,
        Direccion = @Direccion,
        ProyectoInteresadoId = @ProyectoInteresadoId,
        LoteInteresado = @LoteInteresado,
        Estado = @Estado,
        AsesorId = COALESCE(@AsesorId, AsesorId),
        EmpresaId = COALESCE(@EmpresaId, EmpresaId, 1),
        Empresa = COALESCE(@Empresa, Empresa)
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

-- 6. Actualizar sp_Cliente_Listar para retornar EmpresaId y Empresa
CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Listar
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        c.Id, c.Nombre, c.Telefono, c.Email, 
        c.Dni, c.Direccion,
        c.ProyectoInteresadoId, p.Titulo AS ProyectoInteresadoTitulo,
        c.LoteInteresado, c.Estado, c.AsesorId, c.FechaRegistro,
        COALESCE(c.EmpresaId, e.Id, 1) AS EmpresaId,
        COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS EmpresaNombre,
        COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Clientes c
    LEFT JOIN dbo.Proyectos p ON c.ProyectoInteresadoId = p.Id
    LEFT JOIN dbo.Empresa e ON c.EmpresaId = e.Id
    WHERE (@AsesorId IS NULL OR @AsesorId = '' OR @AsesorId = 'todos' OR c.AsesorId = @AsesorId OR c.AsesorId IS NULL)
    ORDER BY c.FechaRegistro DESC;
END;
GO

-- 7. Actualizar sp_Cliente_ObtenerPorId para retornar EmpresaId y Empresa
CREATE OR ALTER PROCEDURE dbo.sp_Cliente_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        c.Id, c.Nombre, c.Telefono, c.Email, 
        c.Dni, c.Direccion,
        c.ProyectoInteresadoId, p.Titulo AS ProyectoInteresadoTitulo,
        c.LoteInteresado, c.Estado, c.AsesorId, c.FechaRegistro,
        COALESCE(c.EmpresaId, e.Id, 1) AS EmpresaId,
        COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS EmpresaNombre,
        COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Clientes c
    LEFT JOIN dbo.Proyectos p ON c.ProyectoInteresadoId = p.Id
    LEFT JOIN dbo.Empresa e ON c.EmpresaId = e.Id
    WHERE c.Id = @Id;
END;
GO
