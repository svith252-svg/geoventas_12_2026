-- Contratos de escritura que el backend ya utilizaba y no existian en SQL.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.Clientes','Clave') IS NULL
    ALTER TABLE dbo.Clientes ADD Clave NVARCHAR(255) NULL;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Insertar
    @Correo NVARCHAR(100),@Celular NVARCHAR(20)=NULL,@Nombres NVARCHAR(100),@Apellidos NVARCHAR(100),
    @Clave NVARCHAR(255),@Perfil NVARCHAR(50)=N'Vendedor',@Activo BIT=1,@EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF NOT EXISTS(SELECT 1 FROM dbo.Empresa WHERE Id=@EmpresaId AND Activo=1)
        THROW 51130, 'La empresa seleccionada no existe o esta inactiva.', 1;
    BEGIN TRANSACTION;
    INSERT dbo.Usuarios(Correo,Celular,Nombres,Apellidos,Clave,FechaRegistro,Activo,Perfil,EmpresaId)
    VALUES(@Correo,@Celular,@Nombres,@Apellidos,@Clave,SYSUTCDATETIME(),@Activo,@Perfil,@EmpresaId);
    DECLARE @Id INT=CONVERT(INT,SCOPE_IDENTITY());
    INSERT dbo.CuentasAcceso(TipoCuenta,UsuarioId,Email,Rol,EmpresaId,Activo)
    VALUES(N'Usuario',@Id,@Correo,@Perfil,@EmpresaId,@Activo);
    COMMIT TRANSACTION;
    SELECT @Id UsuarioId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Actualizar
    @UsuarioId INT,@Correo NVARCHAR(100),@Celular NVARCHAR(20)=NULL,@Nombres NVARCHAR(100),@Apellidos NVARCHAR(100),
    @Perfil NVARCHAR(50)=N'Vendedor',@Activo BIT=1,@EmpresaId INT=NULL
AS
BEGIN
    SET NOCOUNT OFF;
    SET XACT_ABORT ON;
    IF @EmpresaId IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.Empresa WHERE Id=@EmpresaId AND Activo=1)
        THROW 51130, 'La empresa seleccionada no existe o esta inactiva.', 1;
    BEGIN TRANSACTION;
    UPDATE dbo.Usuarios SET Correo=@Correo,Celular=@Celular,Nombres=@Nombres,Apellidos=@Apellidos,
        Perfil=@Perfil,Activo=@Activo,EmpresaId=COALESCE(@EmpresaId,EmpresaId) WHERE UsuarioId=@UsuarioId;
    DECLARE @Rows INT=@@ROWCOUNT;
    UPDATE c SET EmpresaId=u.EmpresaId,Activo=u.Activo FROM dbo.CuentasAcceso c JOIN dbo.Usuarios u ON u.UsuarioId=c.UsuarioId
        WHERE u.UsuarioId=@UsuarioId;
    COMMIT TRANSACTION;
    SELECT @Rows;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lote_Actualizar
    @Id VARCHAR(20),@Numero NVARCHAR(20),@Area DECIMAL(10,2),@Precio DECIMAL(12,2),
    @ManzanaId VARCHAR(20)=NULL,@CoordX INT=NULL,@CoordY INT=NULL,
    @Agua BIT=NULL,@Luz BIT=NULL,@Desague BIT=NULL,@Internet BIT=NULL
AS
BEGIN
    SET NOCOUNT OFF;
    IF @Area<=0 OR @Precio<0 THROW 51131, 'El area debe ser positiva y el precio no negativo.', 1;
    UPDATE l SET Numero=@Numero,Area=@Area,Precio=@Precio,ManzanaId=COALESCE(@ManzanaId,l.ManzanaId),
        CoordX=COALESCE(@CoordX,l.CoordX),CoordY=COALESCE(@CoordY,l.CoordY),
        Agua=COALESCE(@Agua,l.Agua),Luz=COALESCE(@Luz,l.Luz),Desague=COALESCE(@Desague,l.Desague),Internet=COALESCE(@Internet,l.Internet)
    FROM dbo.Lotes l JOIN dbo.Proyectos p ON p.Id=l.ProyectoId
    WHERE l.Id=@Id AND p.EmpresaId=dbo.fn_EmpresaActual();
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Empresa_Listar @Activo BIT=NULL AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id,Nombre,Direccion,Telefono,ImagenUrl,Ruc,Email,FechaRegistro,Activo FROM dbo.Empresa
    WHERE @Activo IS NULL OR Activo=@Activo ORDER BY Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Auth_ObtenerPorEmail @Email NVARCHAR(150),@TipoCuenta NVARCHAR(20)=NULL AS
BEGIN
    SET NOCOUNT ON;
    SET @Email=LOWER(LTRIM(RTRIM(@Email)));
    IF (@TipoCuenta IS NULL OR @TipoCuenta=N'Usuario') AND EXISTS(SELECT 1 FROM dbo.Usuarios WHERE LOWER(LTRIM(RTRIM(Correo)))=@Email)
    BEGIN
        SELECT TOP(1) CONVERT(VARCHAR(20),u.UsuarioId) Id,LTRIM(RTRIM(u.Nombres+N' '+u.Apellidos)) Nombre,u.Correo Email,
            u.Perfil Rol,NULL AvatarUrl,u.Celular Telefono,u.Clave ClaveHash,u.EmpresaId,e.Nombre EmpresaNombre,N'Usuario' Origen
        FROM dbo.Usuarios u LEFT JOIN dbo.Empresa e ON e.Id=u.EmpresaId
        WHERE LOWER(LTRIM(RTRIM(u.Correo)))=@Email AND u.Activo=1;
        RETURN;
    END;
    IF (@TipoCuenta IS NULL OR @TipoCuenta=N'Asesor') AND EXISTS(SELECT 1 FROM dbo.Asesores WHERE LOWER(LTRIM(RTRIM(Email)))=@Email)
    BEGIN
        SELECT TOP(1) a.Id,a.Nombre,a.Email,a.Rol,a.AvatarUrl,a.Telefono,a.Clave ClaveHash,a.EmpresaId,e.Nombre EmpresaNombre,N'Asesor' Origen
        FROM dbo.Asesores a LEFT JOIN dbo.Empresa e ON e.Id=a.EmpresaId
        WHERE LOWER(LTRIM(RTRIM(a.Email)))=@Email AND a.Activo=1;
        RETURN;
    END;
    IF @TipoCuenta IS NULL OR @TipoCuenta=N'Cliente'
        SELECT TOP(1) c.Id,c.Nombre,c.Email,N'Cliente' Rol,NULL AvatarUrl,c.Telefono,c.Clave ClaveHash,c.EmpresaId,e.Nombre EmpresaNombre,N'Cliente' Origen
        FROM dbo.Clientes c LEFT JOIN dbo.Empresa e ON e.Id=c.EmpresaId
        WHERE (LOWER(LTRIM(RTRIM(c.Email)))=@Email OR c.Dni=@Email) AND LOWER(c.Estado)<>N'inactivo';
END;
GO
