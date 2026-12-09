CREATE OR ALTER VIEW dbo.vw_CuentasAccesoActual
AS
    SELECT c.CuentaId,c.TipoCuenta,u.Correo AS Email,u.Perfil AS Rol,COALESCE(u.EmpresaId,c.EmpresaId) AS EmpresaId,c.Activo,
           LTRIM(RTRIM(u.Nombres+N' '+u.Apellidos)) AS Nombre
    FROM dbo.CuentasAcceso c JOIN dbo.Usuarios u ON u.UsuarioId=c.UsuarioId
    WHERE c.TipoCuenta=N'Usuario' AND u.Activo=1 AND c.Activo=1
    UNION ALL
    SELECT c.CuentaId,c.TipoCuenta,COALESCE(a.Email,c.Email),a.Rol,COALESCE(a.EmpresaId,c.EmpresaId) AS EmpresaId,c.Activo,a.Nombre
    FROM dbo.CuentasAcceso c JOIN dbo.Asesores a ON a.Id=c.AsesorId
    WHERE c.TipoCuenta=N'Asesor' AND a.Activo=1 AND c.Activo=1
    UNION ALL
    SELECT c.CuentaId,c.TipoCuenta,COALESCE(cl.Email,c.Email),N'Cliente',COALESCE(cl.EmpresaId,c.EmpresaId) AS EmpresaId,c.Activo,cl.Nombre
    FROM dbo.CuentasAcceso c JOIN dbo.Clientes cl ON cl.Id=c.ClienteId
    WHERE c.TipoCuenta=N'Cliente' AND (cl.Estado IS NULL OR LOWER(cl.Estado)<>N'inactivo') AND c.Activo=1;
GO

CREATE OR ALTER PROCEDURE dbo.sp_CuentaAcceso_ObtenerOCrear
    @TipoCuenta NVARCHAR(20),
    @RegistroId NVARCHAR(50),
    @Email NVARCHAR(150)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @UsuarioId INT=NULL, @AsesorId VARCHAR(20)=NULL, @ClienteId VARCHAR(20)=NULL,
            @EmailAcceso NVARCHAR(150), @Rol NVARCHAR(50), @EmpresaId INT=NULL, @CuentaId BIGINT;

    IF @TipoCuenta=N'Usuario'
    BEGIN
        SET @UsuarioId=TRY_CONVERT(INT,@RegistroId);
        SELECT @EmailAcceso=Correo,@Rol=Perfil,@EmpresaId=EmpresaId
        FROM dbo.Usuarios WHERE UsuarioId=@UsuarioId AND Activo=1;
    END
    ELSE IF @TipoCuenta=N'Asesor'
    BEGIN
        SET @AsesorId=@RegistroId;
        SELECT @EmailAcceso=Email,@Rol=Rol,@EmpresaId=EmpresaId
        FROM dbo.Asesores WHERE Id=@AsesorId AND Activo=1;
    END
    ELSE IF @TipoCuenta=N'Cliente'
    BEGIN
        SET @ClienteId=@RegistroId;
        SELECT @EmailAcceso=Email,@Rol=N'Cliente',@EmpresaId=EmpresaId
        FROM dbo.Clientes WHERE Id=@ClienteId AND (Estado IS NULL OR LOWER(Estado)<>N'inactivo');
    END;

    SET @EmailAcceso=COALESCE(@EmailAcceso,@Email);
    IF @EmailAcceso IS NULL THROW 51020, 'La cuenta de origen no existe o está inactiva.', 1;
    IF @EmpresaId IS NULL
        SELECT @EmpresaId=CASE WHEN COUNT(*)=1 THEN MIN(Id) ELSE NULL END FROM dbo.Empresa WHERE Activo=1;
    IF @EmpresaId IS NULL THROW 51028, 'La cuenta debe estar asignada a una empresa cuando hay varias empresas activas.', 1;

    BEGIN TRANSACTION;
    IF @TipoCuenta=N'Usuario'
        SELECT @CuentaId=CuentaId FROM dbo.CuentasAcceso WITH (UPDLOCK,HOLDLOCK) WHERE UsuarioId=@UsuarioId;
    ELSE IF @TipoCuenta=N'Asesor'
        SELECT @CuentaId=CuentaId FROM dbo.CuentasAcceso WITH (UPDLOCK,HOLDLOCK) WHERE AsesorId=@AsesorId;
    ELSE
        SELECT @CuentaId=CuentaId FROM dbo.CuentasAcceso WITH (UPDLOCK,HOLDLOCK) WHERE ClienteId=@ClienteId;

    IF @CuentaId IS NULL
    BEGIN
        INSERT dbo.CuentasAcceso(TipoCuenta,UsuarioId,AsesorId,ClienteId,Email,Rol,EmpresaId,Activo)
        VALUES(@TipoCuenta,@UsuarioId,@AsesorId,@ClienteId,@EmailAcceso,COALESCE(@Rol,N''),@EmpresaId,1);
        SET @CuentaId=CONVERT(BIGINT,SCOPE_IDENTITY());
    END
    -- El vínculo usa los IDs de origen; el correo y el rol actuales se consultan
    -- desde vw_CuentasAccesoActual y nunca se copian de vuelta a las cuentas.

    COMMIT TRANSACTION;
    SELECT @CuentaId AS CuentaId,@EmpresaId AS EmpresaId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_RefreshToken_Insertar
    @Token NVARCHAR(255),@UserId NVARCHAR(50),@Email NVARCHAR(150),@Rol NVARCHAR(50),
    @ExpiresAtUtc DATETIME2,@CreatedAtUtc DATETIME2,@CreatedByIp NVARCHAR(50)=NULL,
    @CuentaId BIGINT=NULL,@EmpresaId INT=NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT dbo.RefreshTokens(Token,UserId,Email,Rol,ExpiresAtUtc,CreatedAtUtc,CreatedByIp,CuentaId,EmpresaId)
    VALUES(@Token,@UserId,@Email,@Rol,@ExpiresAtUtc,@CreatedAtUtc,@CreatedByIp,@CuentaId,@EmpresaId);
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_RefreshToken_ObtenerPorToken
    @Token NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id,Token,UserId,Email,Rol,ExpiresAtUtc,CreatedAtUtc,CreatedByIp,RevokedAtUtc,ReplacedByToken,CuentaId,EmpresaId
    FROM dbo.RefreshTokens WHERE Token=@Token;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Auditoria_Insertar
    @Entidad NVARCHAR(50),@EntidadId NVARCHAR(50),@Accion NVARCHAR(50),@Usuario NVARCHAR(150),@Rol NVARCHAR(50),
    @IpAddress NVARCHAR(50)=NULL,@ValoresAntesJson NVARCHAR(MAX)=NULL,@ValoresDespuesJson NVARCHAR(MAX)=NULL,@Fecha DATETIME2
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @CuentaId BIGINT,@EmpresaId INT;
    SELECT TOP (1) @CuentaId=CuentaId,@EmpresaId=EmpresaId
    FROM dbo.vw_CuentasAccesoActual WHERE (LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@Usuario))) OR LOWER(LTRIM(RTRIM(Nombre)))=LOWER(LTRIM(RTRIM(@Usuario))))
      AND (Rol=@Rol OR @Rol IS NULL) ORDER BY CuentaId;
    INSERT dbo.AuditoriaFinanciera(Entidad,EntidadId,Accion,Usuario,Rol,IpAddress,ValoresAntesJson,ValoresDespuesJson,Fecha,CuentaId,EmpresaId)
    VALUES(@Entidad,@EntidadId,@Accion,@Usuario,@Rol,@IpAddress,@ValoresAntesJson,@ValoresDespuesJson,@Fecha,@CuentaId,@EmpresaId);
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Abrir
    @UsuarioApertura NVARCHAR(100),@SaldoApertura DECIMAL(18,2),@ObservacionesApertura NVARCHAR(250)=NULL,@Rol NVARCHAR(50)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @CuentaId BIGINT,@EmpresaId INT;
    SELECT TOP (1) @CuentaId=CuentaId,@EmpresaId=EmpresaId FROM dbo.vw_CuentasAccesoActual
    WHERE (LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioApertura))) OR LOWER(LTRIM(RTRIM(Nombre)))=LOWER(LTRIM(RTRIM(@UsuarioApertura)))) AND (@Rol IS NULL OR Rol=@Rol);
    IF @CuentaId IS NULL OR @EmpresaId IS NULL THROW 51021, 'La cuenta no tiene empresa activa asociada.', 1;
    BEGIN TRANSACTION;
    IF EXISTS(SELECT 1 FROM dbo.Cajas WITH (UPDLOCK,HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 51022, 'Ya existe una caja abierta para esta empresa.', 1;
    END;
    INSERT dbo.Cajas(FechaApertura,UsuarioApertura,SaldoApertura,ObservacionesApertura,Estado,FechaRegistro,Activo,EmpresaId,UsuarioAperturaCuentaId)
    VALUES(GETDATE(),@UsuarioApertura,@SaldoApertura,@ObservacionesApertura,N'Abierta',GETDATE(),1,@EmpresaId,@CuentaId);
    DECLARE @NuevoId INT=CONVERT(INT,SCOPE_IDENTITY());
    COMMIT TRANSACTION;
    SELECT @NuevoId AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Cerrar
    @Id INT,@FechaCierre DATETIME2,@UsuarioCierre NVARCHAR(100),@EntradasContado DECIMAL(18,2),@SalidasContado DECIMAL(18,2),
    @EntradasResto DECIMAL(18,2),@SalidasResto DECIMAL(18,2),@SaldoCierre DECIMAL(18,2),@Arqueo DECIMAL(18,2),
    @Descuadre DECIMAL(18,2),@Balance DECIMAL(18,2),@ObservacionesCierre NVARCHAR(500)=NULL,@DesgloseMonedas NVARCHAR(MAX)=NULL,@Rol NVARCHAR(50)=NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @CuentaId BIGINT;
    SELECT TOP (1) @CuentaId=CuentaId FROM dbo.vw_CuentasAccesoActual
    WHERE (LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioCierre))) OR LOWER(LTRIM(RTRIM(Nombre)))=LOWER(LTRIM(RTRIM(@UsuarioCierre)))) AND (@Rol IS NULL OR Rol=@Rol);
    IF @CuentaId IS NULL THROW 51023, 'No se encontró la identidad del usuario que cierra la caja.', 1;
    UPDATE dbo.Cajas SET FechaCierre=@FechaCierre,UsuarioCierre=@UsuarioCierre,EntradasContado=@EntradasContado,
        SalidasContado=@SalidasContado,EntradasResto=@EntradasResto,SalidasResto=@SalidasResto,SaldoCierre=@SaldoCierre,
        Arqueo=@Arqueo,Descuadre=@Descuadre,Balance=@Balance,ObservacionesCierre=@ObservacionesCierre,
        Estado=N'Cerrada',DesgloseMonedas=@DesgloseMonedas,UsuarioCierreCuentaId=@CuentaId
    WHERE Id=@Id AND Estado=N'Abierta' AND Activo=1;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Insertar
    @Fecha DATETIME2,@Monto DECIMAL(18,2),@Descripcion NVARCHAR(250),@TipoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50)=NULL,@NombreReceptor NVARCHAR(150),@DniReceptor NVARCHAR(20)=NULL,
    @CelularReceptor NVARCHAR(30)=NULL,@ComprobanteUrl NVARCHAR(MAX)=NULL,@Activo BIT=1,
    @UsuarioEmail NVARCHAR(150),@Rol NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @CuentaId BIGINT,@EmpresaId INT,@CajaId INT;
    SELECT TOP (1) @CuentaId=CuentaId,@EmpresaId=EmpresaId FROM dbo.vw_CuentasAccesoActual
    WHERE LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioEmail))) AND Rol=@Rol;
    IF @CuentaId IS NULL OR @EmpresaId IS NULL THROW 51024, 'La cuenta no tiene empresa asociada.', 1;
    SELECT TOP (1) @CajaId=Id FROM dbo.Cajas WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1 ORDER BY Id DESC;
    IF @CajaId IS NULL THROW 51025, 'Debe abrir la caja de la empresa antes de registrar un egreso.', 1;
    BEGIN TRANSACTION;
    INSERT dbo.Egresos(Fecha,Monto,Descripcion,TipoPago,NumeroOperacion,NombreReceptor,DniReceptor,CelularReceptor,ComprobanteUrl,Activo,FechaRegistro,EmpresaId,CajaId,RegistradoPorCuentaId)
    VALUES(@Fecha,@Monto,@Descripcion,@TipoPago,@NumeroOperacion,@NombreReceptor,@DniReceptor,@CelularReceptor,@ComprobanteUrl,@Activo,GETDATE(),@EmpresaId,@CajaId,@CuentaId);
    DECLARE @NuevoId INT=CONVERT(INT,SCOPE_IDENTITY());
    COMMIT TRANSACTION;
    SELECT @NuevoId AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id,Fecha,Monto,Descripcion,TipoPago,NumeroOperacion,NombreReceptor,DniReceptor,CelularReceptor,ComprobanteUrl,FechaRegistro,Activo,EmpresaId,CajaId,RegistradoPorCuentaId
    FROM dbo.Egresos WHERE Activo=1 ORDER BY Fecha DESC,Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id,Fecha,Monto,Descripcion,TipoPago,NumeroOperacion,NombreReceptor,DniReceptor,CelularReceptor,ComprobanteUrl,FechaRegistro,Activo,EmpresaId,CajaId,RegistradoPorCuentaId
    FROM dbo.Egresos WHERE Id=@Id AND Activo=1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Insertar
    @Fecha DATETIME2,@Concepto NVARCHAR(250),@Monto DECIMAL(18,2),@EsEfectivo BIT,@EsTransferencia BIT,
    @FechaTransferencia DATETIME2=NULL,@EsCheque BIT,@NumeroCheque NVARCHAR(50)=NULL,
    @NumeroOperacion NVARCHAR(50)=NULL,@Observaciones NVARCHAR(500)=NULL,@Activo BIT=1,
    @UsuarioEmail NVARCHAR(150),@Rol NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @CuentaId BIGINT,@EmpresaId INT,@CajaId INT;
    SELECT TOP (1) @CuentaId=CuentaId,@EmpresaId=EmpresaId FROM dbo.vw_CuentasAccesoActual
    WHERE LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioEmail))) AND Rol=@Rol;
    IF @CuentaId IS NULL OR @EmpresaId IS NULL THROW 51026, 'La cuenta no tiene empresa asociada.', 1;
    SELECT TOP (1) @CajaId=Id FROM dbo.Cajas WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1 ORDER BY Id DESC;
    IF @CajaId IS NULL THROW 51027, 'Debe abrir la caja de la empresa antes de registrar un préstamo.', 1;
    BEGIN TRANSACTION;
    INSERT dbo.Prestamos(Fecha,Concepto,Monto,EsEfectivo,EsTransferencia,FechaTransferencia,EsCheque,NumeroCheque,NumeroOperacion,Observaciones,Activo,FechaRegistro,EmpresaId,CajaId,RegistradoPorCuentaId)
    VALUES(@Fecha,@Concepto,@Monto,@EsEfectivo,@EsTransferencia,@FechaTransferencia,@EsCheque,@NumeroCheque,@NumeroOperacion,@Observaciones,@Activo,GETDATE(),@EmpresaId,@CajaId,@CuentaId);
    DECLARE @NuevoId INT=CONVERT(INT,SCOPE_IDENTITY());
    COMMIT TRANSACTION;
    SELECT @NuevoId AS Id;
END;
GO

