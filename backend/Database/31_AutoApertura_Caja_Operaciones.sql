-- =====================================================================================
-- MIGRACIÓN 31: Auto Apertura de Caja en Operaciones Financieras y Robustez de Cuentas
-- Descripción:
--   Asegura apertura automática de Caja si se encuentra cerrada al registrar:
--   - Ingresos Diarios
--   - Pagos de Lotes / Ventas
--   - Abonos a Préstamos
--   - Egresos
--   - Préstamos otorgados
--   Permite además tolerancia y fallback seguro de CuentaId en Egresos y Préstamos.
-- =====================================================================================

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_Insertar
    @Fecha DATETIME2,
    @Descripcion NVARCHAR(250),
    @Monto DECIMAL(18,2),
    @MetodoPago NVARCHAR(50),
    @ProyectoId VARCHAR(20) = NULL,
    @ManzanaId VARCHAR(20) = NULL,
    @LoteId VARCHAR(20) = NULL,
    @ClienteId VARCHAR(20) = NULL,
    @NumeroOperacion NVARCHAR(50) = NULL,
    @UsuarioRegistro NVARCHAR(100),
    @FechaCreacion DATETIME2,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId<=0 THROW 51102, 'Empresa requerida.', 1;
    DECLARE @CajaId INT, @CuentaId BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    SELECT @CajaId=Id FROM dbo.Cajas WITH(UPDLOCK,HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1;
    IF @CajaId IS NULL
    BEGIN
        INSERT INTO dbo.Cajas (
            FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
            EntradasContado, SalidasContado, EntradasResto, SalidasResto, SaldoCierre, Arqueo, Descuadre, Balance,
            Estado, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId
        )
        VALUES (
            GETDATE(), ISNULL(NULLIF(@UsuarioRegistro, N''), N'Administración'), 0.00, N'Apertura automática por ingreso diario',
            0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
            N'Abierta', GETDATE(), 1, @EmpresaId, @CuentaId
        );
        SET @CajaId = CAST(SCOPE_IDENTITY() AS INT);
    END;
    INSERT INTO dbo.IngresosDiarios 
        (EmpresaId,CajaId,RegistradoPorCuentaId,Fecha, Descripcion, Monto, MetodoPago, ProyectoId, ManzanaId, LoteId, ClienteId, NumeroOperacion, UsuarioRegistro, FechaCreacion, EsEliminado)
    VALUES 
        (@EmpresaId,@CajaId,@CuentaId,@Fecha, @Descripcion, @Monto, @MetodoPago, @ProyectoId, @ManzanaId, @LoteId, @ClienteId, @NumeroOperacion, @UsuarioRegistro, @FechaCreacion, 0);

    SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Pago_Registrar
    @Id VARCHAR(20),
    @ClienteId VARCHAR(20),
    @NumeroLote NVARCHAR(50),
    @Monto DECIMAL(12,2),
    @FechaPago DATETIME2,
    @MetodoPago NVARCHAR(50),
    @Concepto NVARCHAR(100),
    @NroOperacion NVARCHAR(50) = NULL,
    @ClientesIds NVARCHAR(500) = NULL,
    @ClientesNombres NVARCHAR(500) = NULL,
    @AsesorId VARCHAR(50) = NULL,
    @AsesorNombre NVARCHAR(150) = NULL,
    @ProyectoId VARCHAR(20) = NULL,
    @ProyectoNombre NVARCHAR(150) = NULL,
    @ManzanaNombre NVARCHAR(50) = NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Monto<=0 THROW 51105, 'El monto debe ser positivo.', 1;
    DECLARE @CajaId INT,@CuentaId BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    DECLARE @Clientes TABLE(Id VARCHAR(20) PRIMARY KEY);
    INSERT @Clientes SELECT DISTINCT LTRIM(RTRIM(value)) FROM STRING_SPLIT(REPLACE(COALESCE(@ClientesIds,@ClienteId),';',','),',') WHERE LTRIM(RTRIM(value))<>'';
    IF NOT EXISTS(SELECT 1 FROM @Clientes WHERE Id=@ClienteId) INSERT @Clientes VALUES(@ClienteId);
    BEGIN TRANSACTION;
    SELECT @CajaId=Id FROM dbo.Cajas WITH(UPDLOCK,HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1;
    IF @CajaId IS NULL
    BEGIN
        INSERT INTO dbo.Cajas (
            FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
            EntradasContado, SalidasContado, EntradasResto, SalidasResto, SaldoCierre, Arqueo, Descuadre, Balance,
            Estado, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId
        )
        VALUES (
            GETDATE(), ISNULL(NULLIF(@AsesorNombre, N''), N'Administración'), 0.00, N'Apertura automática por registro de pago/venta',
            0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
            N'Abierta', GETDATE(), 1, @EmpresaId, @CuentaId
        );
        SET @CajaId = CAST(SCOPE_IDENTITY() AS INT);
    END;
    IF EXISTS(SELECT 1 FROM @Clientes x LEFT JOIN dbo.Clientes c ON c.Id=x.Id AND c.EmpresaId=@EmpresaId WHERE c.Id IS NULL)
        THROW 51106, 'Todos los clientes del pago deben pertenecer a la empresa.', 1;
    INSERT INTO dbo.Pagos (
        EmpresaId,CajaId,RegistradoPorCuentaId,Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion,
        ClientesIds, ClientesNombres, AsesorId, AsesorNombre, ProyectoId, ProyectoNombre, ManzanaNombre
    )
    VALUES (
        @EmpresaId,@CajaId,@CuentaId,@Id, @ClienteId, @NumeroLote, @Monto, @FechaPago, @MetodoPago, @Concepto, @NroOperacion,
        @ClientesIds, @ClientesNombres, @AsesorId, @AsesorNombre, @ProyectoId, @ProyectoNombre, @ManzanaNombre
    );

    INSERT dbo.PagoClientes(PagoId,ClienteId,EsPrincipal,FechaRegistro)
    SELECT @Id,Id,CASE WHEN Id=@ClienteId THEN 1 ELSE 0 END,SYSUTCDATETIME() FROM @Clientes;
    COMMIT TRANSACTION;
    SELECT 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PrestamoPago_Insertar
    @PrestamoId INT,
    @Fecha DATETIME2,
    @Monto DECIMAL(18,2),
    @MetodoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50) = NULL,
    @Observaciones NVARCHAR(500) = NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @EmpresaId IS NULL OR @EmpresaId<=0 THROW 51010, 'Empresa requerida.', 1;
    IF @Monto <= 0 THROW 51009, 'El monto del abono debe ser mayor a cero.', 1;

    DECLARE @NuevoId INT;
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.Prestamos WITH (UPDLOCK, HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Id = @PrestamoId AND Activo = 1)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 51011, 'El préstamo no existe o está inactivo.', 1;
    END;

    DECLARE @CajaId INT,@CuentaId BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    SELECT @CajaId=Id FROM dbo.Cajas WITH(UPDLOCK,HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1;
    IF @CajaId IS NULL
    BEGIN
        INSERT INTO dbo.Cajas (
            FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
            EntradasContado, SalidasContado, EntradasResto, SalidasResto, SaldoCierre, Arqueo, Descuadre, Balance,
            Estado, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId
        )
        VALUES (
            GETDATE(), N'Administración', 0.00, N'Apertura automática por abono de préstamo',
            0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
            N'Abierta', GETDATE(), 1, @EmpresaId, @CuentaId
        );
        SET @CajaId = CAST(SCOPE_IDENTITY() AS INT);
    END;
    DECLARE @NumeroPago INT;
    SELECT @NumeroPago = ISNULL(MAX(NumeroPago), 0) + 1
    FROM dbo.PrestamoPagos WITH (UPDLOCK, HOLDLOCK)
    WHERE PrestamoId = @PrestamoId;

    INSERT INTO dbo.PrestamoPagos (EmpresaId,CajaId,RegistradoPorCuentaId,PrestamoId, NumeroPago, Fecha, Monto, MetodoPago, NumeroOperacion, Observaciones)
    VALUES (@EmpresaId,@CajaId,@CuentaId,@PrestamoId, @NumeroPago, @Fecha, @Monto, @MetodoPago, @NumeroOperacion, @Observaciones);
    SET @NuevoId = CONVERT(INT, SCOPE_IDENTITY());
    COMMIT TRANSACTION;
    SELECT @NuevoId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Insertar
    @Fecha DATETIME2,@Monto DECIMAL(18,2),@Descripcion NVARCHAR(250),@TipoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50)=NULL,@NombreReceptor NVARCHAR(150),@DniReceptor NVARCHAR(20)=NULL,
    @CelularReceptor NVARCHAR(30)=NULL,@ComprobanteUrl NVARCHAR(MAX)=NULL,@Activo BIT=1,
    @UsuarioEmail NVARCHAR(150)=NULL,@Rol NVARCHAR(50)=NULL,
    @EmpresaId INT=1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 SET @EmpresaId = 1;

    DECLARE @CuentaId BIGINT,@CajaId INT;

    SELECT TOP (1) @CuentaId = CuentaId FROM dbo.vw_CuentasAccesoActual
    WHERE EmpresaId = @EmpresaId 
      AND LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(ISNULL(@UsuarioEmail, '')))) 
      AND (Rol = @Rol OR @Rol IS NULL);

    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId 
          AND (
              LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(ISNULL(@UsuarioEmail, ''))))
              OR LOWER(LTRIM(RTRIM(Nombre))) = LOWER(LTRIM(RTRIM(ISNULL(@UsuarioEmail, ''))))
          );
    END;

    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId AND Activo = 1
        ORDER BY CuentaId ASC;
    END;

    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId FROM dbo.CuentasAcceso
        WHERE Activo = 1
        ORDER BY CuentaId ASC;
    END;

    IF @CuentaId IS NULL SET @CuentaId = 1;

    SELECT TOP (1) @CajaId = Id FROM dbo.Cajas 
    WHERE EmpresaId = @EmpresaId AND Estado = N'Abierta' AND Activo = 1 
    ORDER BY Id DESC;

    IF @CajaId IS NULL
    BEGIN
        INSERT INTO dbo.Cajas (
            FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
            EntradasContado, SalidasContado, EntradasResto, SalidasResto, SaldoCierre, Arqueo, Descuadre, Balance,
            Estado, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId
        )
        VALUES (
            GETDATE(), ISNULL(NULLIF(@UsuarioEmail, N''), N'Administración'), 0.00, N'Apertura automática por egreso',
            0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
            N'Abierta', GETDATE(), 1, @EmpresaId, @CuentaId
        );
        SET @CajaId = CAST(SCOPE_IDENTITY() AS INT);
    END;

    BEGIN TRANSACTION;
    INSERT dbo.Egresos(Fecha,Monto,Descripcion,TipoPago,NumeroOperacion,NombreReceptor,DniReceptor,CelularReceptor,ComprobanteUrl,Activo,FechaRegistro,EmpresaId,CajaId,RegistradoPorCuentaId)
    VALUES(@Fecha,@Monto,@Descripcion,@TipoPago,@NumeroOperacion,@NombreReceptor,@DniReceptor,@CelularReceptor,@ComprobanteUrl,@Activo,GETDATE(),@EmpresaId,@CajaId,@CuentaId);
    DECLARE @NuevoId INT=CONVERT(INT,SCOPE_IDENTITY());
    COMMIT TRANSACTION;
    SELECT @NuevoId AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Insertar
    @Fecha DATETIME2,@Concepto NVARCHAR(250),@Monto DECIMAL(18,2),@EsEfectivo BIT,@EsTransferencia BIT,
    @FechaTransferencia DATETIME2=NULL,@EsCheque BIT,@NumeroCheque NVARCHAR(50)=NULL,
    @NumeroOperacion NVARCHAR(50)=NULL,@Observaciones NVARCHAR(500)=NULL,@Activo BIT=1,
    @UsuarioEmail NVARCHAR(150)=NULL,@Rol NVARCHAR(50)=NULL,
    @EmpresaId INT=1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 SET @EmpresaId = 1;

    DECLARE @CuentaId BIGINT,@CajaId INT;

    SELECT TOP (1) @CuentaId = CuentaId FROM dbo.vw_CuentasAccesoActual
    WHERE EmpresaId = @EmpresaId 
      AND LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(ISNULL(@UsuarioEmail, '')))) 
      AND (Rol = @Rol OR @Rol IS NULL);

    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId 
          AND (
              LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(ISNULL(@UsuarioEmail, ''))))
              OR LOWER(LTRIM(RTRIM(Nombre))) = LOWER(LTRIM(RTRIM(ISNULL(@UsuarioEmail, ''))))
          );
    END;

    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId AND Activo = 1
        ORDER BY CuentaId ASC;
    END;

    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId FROM dbo.CuentasAcceso
        WHERE Activo = 1
        ORDER BY CuentaId ASC;
    END;

    IF @CuentaId IS NULL SET @CuentaId = 1;

    SELECT TOP (1) @CajaId = Id FROM dbo.Cajas 
    WHERE EmpresaId = @EmpresaId AND Estado = N'Abierta' AND Activo = 1 
    ORDER BY Id DESC;

    IF @CajaId IS NULL
    BEGIN
        INSERT INTO dbo.Cajas (
            FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
            EntradasContado, SalidasContado, EntradasResto, SalidasResto, SaldoCierre, Arqueo, Descuadre, Balance,
            Estado, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId
        )
        VALUES (
            GETDATE(), ISNULL(NULLIF(@UsuarioEmail, N''), N'Administración'), 0.00, N'Apertura automática por préstamo',
            0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00,
            N'Abierta', GETDATE(), 1, @EmpresaId, @CuentaId
        );
        SET @CajaId = CAST(SCOPE_IDENTITY() AS INT);
    END;

    BEGIN TRANSACTION;
    INSERT dbo.Prestamos(Fecha,Concepto,Monto,EsEfectivo,EsTransferencia,FechaTransferencia,EsCheque,NumeroCheque,NumeroOperacion,Observaciones,Activo,FechaRegistro,EmpresaId,CajaId,RegistradoPorCuentaId)
    VALUES(@Fecha,@Concepto,@Monto,@EsEfectivo,@EsTransferencia,@FechaTransferencia,@EsCheque,@NumeroCheque,@NumeroOperacion,@Observaciones,@Activo,GETDATE(),@EmpresaId,@CajaId,@CuentaId);
    DECLARE @NuevoId INT=CONVERT(INT,SCOPE_IDENTITY());
    COMMIT TRANSACTION;
    SELECT @NuevoId AS Id;
END;
GO
