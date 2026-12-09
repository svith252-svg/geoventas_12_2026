-- =====================================================================================
-- MIGRACIÓN 33: Soporte Multiempresa en Autenticación y Selección de Empresa al Ingresar
-- Descripción:
--   1. Permite que un usuario pueda tener el mismo correo en diferentes empresas.
--   2. SP dbo.sp_Auth_ObtenerEmpresasPorEmail: Retorna todas las empresas a las que un
--      correo (Usuario, Asesor, Cliente u Owner) pertenece.
--   3. SP dbo.sp_Auth_ObtenerPorEmail: Admite el parámetro opcional @EmpresaId para
--      obtener la credencial específica de la empresa seleccionada.
-- =====================================================================================

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Modificar restricción única de Usuarios en Correo para permitir mismo correo en distintas empresas
DECLARE @ConstraintName NVARCHAR(200);
SELECT @ConstraintName = kc.name
FROM sys.key_constraints kc
JOIN sys.index_columns ic ON kc.parent_object_id = ic.object_id AND kc.unique_index_id = ic.index_id
JOIN sys.columns col ON ic.object_id = col.object_id AND ic.column_id = col.column_id
WHERE kc.parent_object_id = OBJECT_ID('dbo.Usuarios') AND col.name = 'Correo' AND kc.type = 'UQ';

IF @ConstraintName IS NOT NULL
BEGIN
    EXEC('ALTER TABLE dbo.Usuarios DROP CONSTRAINT [' + @ConstraintName + '];');
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Usuarios_Correo_Empresa' AND object_id = OBJECT_ID('dbo.Usuarios'))
BEGIN
    CREATE UNIQUE INDEX UX_Usuarios_Correo_Empresa ON dbo.Usuarios(Correo, EmpresaId) WHERE EmpresaId IS NOT NULL;
END;
GO

-- 2. Stored Procedure para consultar todas las empresas asociadas a un correo
CREATE OR ALTER PROCEDURE dbo.sp_Auth_ObtenerEmpresasPorEmail
    @Email NVARCHAR(150)
AS
BEGIN
    SET NOCOUNT ON;
    SET @Email = LOWER(LTRIM(RTRIM(@Email)));

    -- Caso A: Propietario / Owner (Acceso global a todas las empresas activas del sistema)
    IF @Email = 'elvisdelaguila@gmail.com' OR EXISTS (
        SELECT 1 FROM dbo.Usuarios 
        WHERE LOWER(LTRIM(RTRIM(Correo))) = @Email 
          AND Perfil IN ('Owner', 'Propietario') 
          AND Activo = 1
    )
    BEGIN
        SELECT 
            e.Id AS EmpresaId,
            e.Nombre AS EmpresaNombre,
            e.Ruc,
            'Owner' AS Rol,
            'Usuario' AS TipoCuenta,
            COALESCE((SELECT TOP 1 LTRIM(RTRIM(u.Nombres + ' ' + u.Apellidos)) FROM dbo.Usuarios u WHERE LOWER(LTRIM(RTRIM(u.Correo))) = @Email AND u.Activo = 1), 'Elvis del Aguila') AS Nombre,
            e.ImagenUrl
        FROM dbo.Empresa e
        WHERE e.Activo = 1
        ORDER BY e.Id;
        RETURN;
    END;

    -- Caso B: Cuentas específicas (Usuario, Asesor, Cliente)
    SELECT DISTINCT
        e.Id AS EmpresaId,
        e.Nombre AS EmpresaNombre,
        e.Ruc,
        acc.Rol,
        acc.TipoCuenta,
        acc.Nombre,
        e.ImagenUrl
    FROM (
        -- Usuarios del sistema
        SELECT u.EmpresaId, u.Perfil AS Rol, 'Usuario' AS TipoCuenta, LTRIM(RTRIM(u.Nombres + ' ' + u.Apellidos)) AS Nombre
        FROM dbo.Usuarios u
        WHERE LOWER(LTRIM(RTRIM(u.Correo))) = @Email AND u.Activo = 1
        UNION ALL
        -- Asesores comerciales
        SELECT a.EmpresaId, a.Rol, 'Asesor' AS TipoCuenta, a.Nombre
        FROM dbo.Asesores a
        WHERE (LOWER(LTRIM(RTRIM(a.Email))) = @Email OR a.Dni = @Email) AND a.Activo = 1
        UNION ALL
        -- Clientes registrados
        SELECT cl.EmpresaId, 'Cliente' AS Rol, 'Cliente' AS TipoCuenta, cl.Nombre
        FROM dbo.Clientes cl
        WHERE (LOWER(LTRIM(RTRIM(cl.Email))) = @Email OR cl.Dni = @Email) AND (cl.Estado IS NULL OR LOWER(cl.Estado) <> 'inactivo')
    ) acc
    JOIN dbo.Empresa e ON e.Id = acc.EmpresaId
    WHERE e.Activo = 1
    ORDER BY e.Nombre;
END;
GO

-- 3. Stored Procedure sp_Auth_ObtenerPorEmail con soporte para @EmpresaId opcional
CREATE OR ALTER PROCEDURE dbo.sp_Auth_ObtenerPorEmail 
    @Email NVARCHAR(150),
    @TipoCuenta NVARCHAR(20) = NULL,
    @EmpresaId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET @Email = LOWER(LTRIM(RTRIM(@Email)));

    -- 1. Usuarios
    IF (@TipoCuenta IS NULL OR @TipoCuenta = N'Usuario') AND EXISTS(
        SELECT 1 FROM dbo.Usuarios 
        WHERE LOWER(LTRIM(RTRIM(Correo))) = @Email 
          AND (@EmpresaId IS NULL OR EmpresaId = @EmpresaId)
          AND Activo = 1)
    BEGIN
        SELECT TOP(1) 
            CONVERT(VARCHAR(20), u.UsuarioId) AS Id,
            LTRIM(RTRIM(u.Nombres + N' ' + u.Apellidos)) AS Nombre,
            u.Correo AS Email,
            u.Perfil AS Rol,
            NULL AS AvatarUrl,
            u.Celular AS Telefono,
            u.Clave AS ClaveHash,
            u.EmpresaId,
            e.Nombre AS EmpresaNombre,
            N'Usuario' AS Origen
        FROM dbo.Usuarios u 
        LEFT JOIN dbo.Empresa e ON e.Id = u.EmpresaId
        WHERE LOWER(LTRIM(RTRIM(u.Correo))) = @Email 
          AND (@EmpresaId IS NULL OR u.EmpresaId = @EmpresaId)
          AND u.Activo = 1;
        RETURN;
    END;

    -- 2. Asesores
    IF (@TipoCuenta IS NULL OR @TipoCuenta = N'Asesor') AND EXISTS(
        SELECT 1 FROM dbo.Asesores 
        WHERE (LOWER(LTRIM(RTRIM(Email))) = @Email OR Dni = @Email)
          AND (@EmpresaId IS NULL OR EmpresaId = @EmpresaId)
          AND Activo = 1)
    BEGIN
        SELECT TOP(1) 
            a.Id,
            a.Nombre,
            a.Email,
            a.Rol,
            a.AvatarUrl,
            a.Telefono,
            a.Clave AS ClaveHash,
            a.EmpresaId,
            e.Nombre AS EmpresaNombre,
            N'Asesor' AS Origen
        FROM dbo.Asesores a 
        LEFT JOIN dbo.Empresa e ON e.Id = a.EmpresaId
        WHERE (LOWER(LTRIM(RTRIM(a.Email))) = @Email OR a.Dni = @Email)
          AND (@EmpresaId IS NULL OR a.EmpresaId = @EmpresaId)
          AND a.Activo = 1;
        RETURN;
    END;

    -- 3. Clientes
    IF (@TipoCuenta IS NULL OR @TipoCuenta = N'Cliente')
    BEGIN
        SELECT TOP(1) 
            c.Id,
            c.Nombre,
            c.Email,
            N'Cliente' AS Rol,
            NULL AS AvatarUrl,
            c.Telefono,
            c.Clave AS ClaveHash,
            c.EmpresaId,
            e.Nombre AS EmpresaNombre,
            N'Cliente' AS Origen
        FROM dbo.Clientes c 
        LEFT JOIN dbo.Empresa e ON e.Id = c.EmpresaId
        WHERE (LOWER(LTRIM(RTRIM(c.Email))) = @Email OR c.Dni = @Email)
          AND (@EmpresaId IS NULL OR c.EmpresaId = @EmpresaId)
          AND (c.Estado IS NULL OR LOWER(c.Estado) <> N'inactivo');
        RETURN;
    END;
END;
GO

