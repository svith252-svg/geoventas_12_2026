-- =====================================================================================
-- MIGRACIÓN 23: Corrección de Clientes y validación de FK_Clientes_Proyectos
-- Descripción:
--   Evita errores de conflicto con la restricción de clave foránea FK_Clientes_Proyectos
--   cuando se envía un ProyectoInteresadoId inexistente (por ejemplo 'p1' u otros valores
--   obsoletos/por defecto). Si el ProyectoInteresadoId no existe en dbo.Proyectos,
--   se asigna NULL automáticamente en los procedimientos almacenados de inserción y actualización.
-- =====================================================================================

-- 1. Actualizar sp_Cliente_Insertar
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
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Estado IS NULL OR LTRIM(RTRIM(@Estado)) = ''
        SET @Estado = N'Interesado';

    -- Validar que ProyectoInteresadoId exista en dbo.Proyectos para prevenir error FK
    IF @ProyectoInteresadoId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @ProyectoInteresadoId)
        SET @ProyectoInteresadoId = NULL;

    INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, Dni, Direccion, ProyectoInteresadoId, LoteInteresado, Estado, AsesorId, FechaRegistro)
    VALUES (@Id, @Nombre, @Telefono, @Email, @Dni, @Direccion, @ProyectoInteresadoId, @LoteInteresado, @Estado, @AsesorId, dbo.fn_GetSystemDate());

    SELECT @Id AS Id;
END;
GO

-- 2. Actualizar sp_Cliente_Actualizar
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
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Estado IS NULL OR LTRIM(RTRIM(@Estado)) = ''
        SET @Estado = N'Interesado';

    -- Validar que ProyectoInteresadoId exista en dbo.Proyectos para prevenir error FK
    IF @ProyectoInteresadoId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @ProyectoInteresadoId)
        SET @ProyectoInteresadoId = NULL;

    UPDATE dbo.Clientes
    SET Nombre = @Nombre,
        Telefono = @Telefono,
        Email = @Email,
        Dni = @Dni,
        Direccion = @Direccion,
        ProyectoInteresadoId = @ProyectoInteresadoId,
        LoteInteresado = @LoteInteresado,
        Estado = @Estado,
        AsesorId = COALESCE(@AsesorId, AsesorId)
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO
