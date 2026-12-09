-- =================================================================================
-- SCRIPT DE ACTUALIZACIÓN DE PROCEDIMIENTOS ALMACENADOS DE USUARIOS
-- Corrige discrepancia de parámetros en sp_Usuario_Insertar y sp_Usuario_Actualizar
-- =================================================================================

-- 1. LISTAR USUARIOS
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UsuarioId, u.Correo, u.Celular, u.Nombres, u.Apellidos, u.Clave, u.FechaRegistro, u.Activo, u.Perfil,
           u.EmpresaId, ISNULL(e.Nombre, u.Empresa) AS EmpresaNombre
    FROM dbo.Usuarios u
    LEFT JOIN dbo.Empresa e ON e.Id = u.EmpresaId
    WHERE u.Activo = 1
    ORDER BY u.Nombres ASC;
END;
GO

-- 2. OBTENER POR ID
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_ObtenerPorId
    @UsuarioId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UsuarioId, u.Correo, u.Celular, u.Nombres, u.Apellidos, u.Clave, u.FechaRegistro, u.Activo, u.Perfil,
           u.EmpresaId, ISNULL(e.Nombre, u.Empresa) AS EmpresaNombre
    FROM dbo.Usuarios u
    LEFT JOIN dbo.Empresa e ON e.Id = u.EmpresaId
    WHERE u.UsuarioId = @UsuarioId;
END;
GO

-- 3. OBTENER POR EMAIL
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_ObtenerPorEmail
    @Correo NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UsuarioId, u.Correo, u.Celular, u.Nombres, u.Apellidos, u.Clave, u.FechaRegistro, u.Activo, u.Perfil,
           u.EmpresaId, ISNULL(e.Nombre, u.Empresa) AS EmpresaNombre
    FROM dbo.Usuarios u
    LEFT JOIN dbo.Empresa e ON e.Id = u.EmpresaId
    WHERE u.Correo = @Correo;
END;
GO

-- 4. INSERTAR USUARIO (Acepta @EmpresaId opcional con valor por defecto)
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Insertar
    @Correo NVARCHAR(100),
    @Celular NVARCHAR(20) = NULL,
    @Nombres NVARCHAR(100),
    @Apellidos NVARCHAR(100),
    @Clave NVARCHAR(255),
    @Perfil NVARCHAR(50) = 'Administrador',
    @Activo BIT = 1,
    @EmpresaId INT = 1,
    @FechaRegistro DATETIME2 = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @FechaRegistro IS NULL OR YEAR(@FechaRegistro) > 2030
        SET @FechaRegistro = dbo.fn_GetSystemDate();

    DECLARE @EmpresaNombre NVARCHAR(150) = NULL;
    IF @EmpresaId IS NOT NULL
        SELECT TOP 1 @EmpresaNombre = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    IF @EmpresaNombre IS NULL SET @EmpresaNombre = 'GeoVentas Inmobiliaria S.A.C.';

    INSERT INTO dbo.Usuarios (Correo, Celular, Nombres, Apellidos, Clave, FechaRegistro, Activo, Perfil, EmpresaId, Empresa)
    VALUES (@Correo, @Celular, @Nombres, @Apellidos, @Clave, @FechaRegistro, @Activo, @Perfil, @EmpresaId, @EmpresaNombre);

    SELECT SCOPE_IDENTITY() AS UsuarioId;
END;
GO

-- 5. ACTUALIZAR USUARIO (Acepta @EmpresaId opcional)
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Actualizar
    @UsuarioId INT,
    @Correo NVARCHAR(100),
    @Celular NVARCHAR(20) = NULL,
    @Nombres NVARCHAR(100),
    @Apellidos NVARCHAR(100),
    @Perfil NVARCHAR(50) = 'Administrador',
    @Activo BIT = 1,
    @EmpresaId INT = NULL
AS
BEGIN
    SET NOCOUNT OFF;

    DECLARE @EmpresaNombre NVARCHAR(150) = NULL;
    IF @EmpresaId IS NOT NULL
        SELECT TOP 1 @EmpresaNombre = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;

    UPDATE dbo.Usuarios
    SET Correo = @Correo,
        Celular = @Celular,
        Nombres = @Nombres,
        Apellidos = @Apellidos,
        Perfil = @Perfil,
        Activo = @Activo,
        EmpresaId = COALESCE(@EmpresaId, EmpresaId),
        Empresa = COALESCE(@EmpresaNombre, Empresa)
    WHERE UsuarioId = @UsuarioId;
END;
GO

-- 6. ACTUALIZAR CLAVE
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_ActualizarClave
    @UsuarioId INT,
    @Clave NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.Usuarios SET Clave = @Clave WHERE UsuarioId = @UsuarioId;
END;
GO

-- 7. ELIMINAR USUARIO
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Eliminar
    @UsuarioId INT
AS
BEGIN
    SET NOCOUNT OFF;
    DELETE FROM dbo.Usuarios WHERE UsuarioId = @UsuarioId;
END;
GO
