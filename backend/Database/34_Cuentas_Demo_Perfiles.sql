-- Cuentas de demostracion. Cambiar las contrasenas antes de usar en produccion.
SET XACT_ABORT ON;

DECLARE @EmpresaId INT;
SELECT TOP (1) @EmpresaId = Id
FROM dbo.Empresa
WHERE Activo = 1
ORDER BY Id;

IF @EmpresaId IS NULL
    THROW 51191, 'No se pueden crear las cuentas de perfiles: no existe una empresa activa.', 1;

DECLARE @ClaveHash NVARCHAR(100) = N'$2b$12$Z8fM2lIwKxibx0tKW./.X.GsaEwAHxIoyOJsnVppEAgBeKLQBm5Lu';

INSERT INTO dbo.Usuarios (Correo, Nombres, Apellidos, Clave, Activo, Perfil, EmpresaId)
SELECT cuentas.Correo, cuentas.Nombres, N'Demo', @ClaveHash, 1, cuentas.Perfil, @EmpresaId
FROM (VALUES
    (N'dueno@gmail.com', N'Dueno', N'Owner'),
    (N'propietario@gmail.com', N'Propietario', N'Propietario'),
    (N'administrador@gmail.com', N'Administrador', N'Administrador'),
    (N'gerente@gmail.com', N'Gerente', N'Gerente'),
    (N'cajero@gmail.com', N'Cajero', N'Cajero'),
    (N'vendedor@gmail.com', N'Vendedor', N'Vendedor'),
    (N'cliente@gmail.com', N'Cliente', N'Cliente'),
    (N'asesor.ventas@gmail.com', N'Asesor', N'Asesor de Ventas'),
    (N'usuario@gmail.com', N'Usuario', N'Usuario')
) AS cuentas(Correo, Nombres, Perfil)
WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.Usuarios usuario
    WHERE LOWER(LTRIM(RTRIM(usuario.Correo))) = cuentas.Correo
);
