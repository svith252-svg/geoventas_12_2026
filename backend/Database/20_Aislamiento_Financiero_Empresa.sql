-- Aislamiento financiero por empresa. No modifica filas existentes.
SET XACT_ABORT ON;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ListarHistorial
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SELECT Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId, UsuarioCierreCuentaId
    FROM dbo.Cajas
    WHERE EmpresaId = @EmpresaId AND Activo = 1
    ORDER BY Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerPorId
    @Id INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SELECT Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId, UsuarioCierreCuentaId
    FROM dbo.Cajas
    WHERE EmpresaId = @EmpresaId AND Id = @Id AND Activo = 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerAbierta
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SELECT TOP 1 Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId, UsuarioCierreCuentaId
    FROM dbo.Cajas
    WHERE EmpresaId = @EmpresaId AND Estado = 'Abierta' AND Activo = 1
    ORDER BY Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Eliminar
    @Id INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    UPDATE dbo.Cajas SET Activo = 0 WHERE EmpresaId = @EmpresaId AND Id = @Id AND Estado=N'Abierta' AND Activo=1;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Abrir
    @UsuarioApertura NVARCHAR(100),@SaldoApertura DECIMAL(18,2),@ObservacionesApertura NVARCHAR(250)=NULL,@Rol NVARCHAR(50)=NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    DECLARE @CuentaId BIGINT;
    SELECT TOP (1) @CuentaId=CuentaId FROM dbo.vw_CuentasAccesoActual
    WHERE EmpresaId=@EmpresaId AND (LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioApertura))) OR LOWER(LTRIM(RTRIM(Nombre)))=LOWER(LTRIM(RTRIM(@UsuarioApertura)))) AND (@Rol IS NULL OR Rol=@Rol);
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
    @Descuadre DECIMAL(18,2),@Balance DECIMAL(18,2),@ObservacionesCierre NVARCHAR(500)=NULL,@DesgloseMonedas NVARCHAR(MAX)=NULL,@Rol NVARCHAR(50)=NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    DECLARE @CuentaId BIGINT;
    SELECT TOP (1) @CuentaId=CuentaId FROM dbo.vw_CuentasAccesoActual
    WHERE EmpresaId=@EmpresaId AND (LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioCierre))) OR LOWER(LTRIM(RTRIM(Nombre)))=LOWER(LTRIM(RTRIM(@UsuarioCierre)))) AND (@Rol IS NULL OR Rol=@Rol);
    IF @CuentaId IS NULL THROW 51023, 'No se encontró la identidad del usuario que cierra la caja.', 1;
    UPDATE dbo.Cajas SET FechaCierre=@FechaCierre,UsuarioCierre=@UsuarioCierre,EntradasContado=@EntradasContado,
        SalidasContado=@SalidasContado,EntradasResto=@EntradasResto,SalidasResto=@SalidasResto,SaldoCierre=@SaldoCierre,
        Arqueo=@Arqueo,Descuadre=@Descuadre,Balance=@Balance,ObservacionesCierre=@ObservacionesCierre,
        Estado=N'Cerrada',DesgloseMonedas=@DesgloseMonedas,UsuarioCierreCuentaId=@CuentaId
    WHERE EmpresaId=@EmpresaId AND Id=@Id AND Estado=N'Abierta' AND Activo=1;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Insertar
    @Fecha DATETIME2,@Monto DECIMAL(18,2),@Descripcion NVARCHAR(250),@TipoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50)=NULL,@NombreReceptor NVARCHAR(150),@DniReceptor NVARCHAR(20)=NULL,
    @CelularReceptor NVARCHAR(30)=NULL,@ComprobanteUrl NVARCHAR(MAX)=NULL,@Activo BIT=1,
    @UsuarioEmail NVARCHAR(150),@Rol NVARCHAR(50),
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SET XACT_ABORT ON;
    DECLARE @CuentaId BIGINT,@CajaId INT;
    SELECT TOP (1) @CuentaId=CuentaId FROM dbo.vw_CuentasAccesoActual
    WHERE EmpresaId=@EmpresaId AND LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioEmail))) AND Rol=@Rol;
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

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Insertar
    @Fecha DATETIME2,@Concepto NVARCHAR(250),@Monto DECIMAL(18,2),@EsEfectivo BIT,@EsTransferencia BIT,
    @FechaTransferencia DATETIME2=NULL,@EsCheque BIT,@NumeroCheque NVARCHAR(50)=NULL,
    @NumeroOperacion NVARCHAR(50)=NULL,@Observaciones NVARCHAR(500)=NULL,@Activo BIT=1,
    @UsuarioEmail NVARCHAR(150),@Rol NVARCHAR(50),
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SET XACT_ABORT ON;
    DECLARE @CuentaId BIGINT,@CajaId INT;
    SELECT TOP (1) @CuentaId=CuentaId FROM dbo.vw_CuentasAccesoActual
    WHERE EmpresaId=@EmpresaId AND LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioEmail))) AND Rol=@Rol;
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

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Listar
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SELECT Id,Fecha,Monto,Descripcion,TipoPago,NumeroOperacion,NombreReceptor,DniReceptor,CelularReceptor,ComprobanteUrl,FechaRegistro,Activo,EmpresaId,CajaId,RegistradoPorCuentaId
    FROM dbo.Egresos WHERE EmpresaId=@EmpresaId AND Activo=1 ORDER BY Fecha DESC,Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_ObtenerPorId
    @Id INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SELECT Id,Fecha,Monto,Descripcion,TipoPago,NumeroOperacion,NombreReceptor,DniReceptor,CelularReceptor,ComprobanteUrl,FechaRegistro,Activo,EmpresaId,CajaId,RegistradoPorCuentaId
    FROM dbo.Egresos WHERE EmpresaId=@EmpresaId AND Id=@Id AND Activo=1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Eliminar
    @Id INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT OFF;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    UPDATE dbo.Egresos SET Activo=0 WHERE Id=@Id AND EmpresaId=@EmpresaId AND Activo=1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Listar
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SELECT p.Id,p.Fecha,p.Concepto,p.Monto,p.EsEfectivo,p.EsTransferencia,p.FechaTransferencia,
           p.EsCheque,p.NumeroCheque,p.NumeroOperacion,p.Observaciones,p.FechaRegistro,p.Activo,
           p.Cancelado,p.FechaCancelacion,p.EmpresaId,p.CajaId,p.RegistradoPorCuentaId,
           COALESCE(x.CantidadPagos,0) AS CantidadPagos,
           COALESCE(x.TotalAbonado,0) AS TotalAbonado,
           CASE WHEN p.Monto-COALESCE(x.TotalAbonado,0)<0 THEN 0 ELSE p.Monto-COALESCE(x.TotalAbonado,0) END AS SaldoPendiente,
           x.UltimaFechaPago
    FROM dbo.Prestamos p
    OUTER APPLY (SELECT COUNT(*) AS CantidadPagos,SUM(pp.Monto) AS TotalAbonado,MAX(pp.Fecha) AS UltimaFechaPago
                 FROM dbo.PrestamoPagos pp WHERE pp.PrestamoId=p.Id AND pp.Activo=1) x
    WHERE p.EmpresaId=@EmpresaId AND p.Activo=1 ORDER BY p.Fecha DESC,p.Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_ObtenerPorId
    @Id INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SELECT p.Id,p.Fecha,p.Concepto,p.Monto,p.EsEfectivo,p.EsTransferencia,p.FechaTransferencia,
           p.EsCheque,p.NumeroCheque,p.NumeroOperacion,p.Observaciones,p.FechaRegistro,p.Activo,
           p.Cancelado,p.FechaCancelacion,p.EmpresaId,p.CajaId,p.RegistradoPorCuentaId,
           COALESCE(x.CantidadPagos,0) AS CantidadPagos,
           COALESCE(x.TotalAbonado,0) AS TotalAbonado,
           CASE WHEN p.Monto-COALESCE(x.TotalAbonado,0)<0 THEN 0 ELSE p.Monto-COALESCE(x.TotalAbonado,0) END AS SaldoPendiente,
           x.UltimaFechaPago
    FROM dbo.Prestamos p
    OUTER APPLY (SELECT COUNT(*) AS CantidadPagos,SUM(pp.Monto) AS TotalAbonado,MAX(pp.Fecha) AS UltimaFechaPago
                 FROM dbo.PrestamoPagos pp WHERE pp.PrestamoId=p.Id AND pp.Activo=1) x
    WHERE p.EmpresaId=@EmpresaId AND p.Id=@Id AND p.Activo=1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_ToggleCancelado
    @Id INT,
    @Cancelado BIT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT OFF;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    UPDATE dbo.Prestamos
    SET Cancelado = @Cancelado,
        FechaCancelacion = CASE WHEN @Cancelado = 1 THEN COALESCE(FechaCancelacion, SYSUTCDATETIME()) ELSE NULL END
    WHERE EmpresaId=@EmpresaId AND Id = @Id AND Activo = 1;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Actualizar
    @Id INT,
    @Fecha DATETIME2,
    @Concepto NVARCHAR(250),
    @Monto DECIMAL(18,2),
    @EsEfectivo BIT,
    @EsTransferencia BIT,
    @FechaTransferencia DATETIME2 = NULL,
    @EsCheque BIT,
    @NumeroCheque NVARCHAR(50) = NULL,
    @NumeroOperacion NVARCHAR(50) = NULL,
    @Observaciones NVARCHAR(500) = NULL,
    @Activo BIT = 1,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT OFF;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    UPDATE dbo.Prestamos
    SET Fecha = @Fecha,
        Concepto = @Concepto,
        Monto = @Monto,
        EsEfectivo = @EsEfectivo,
        EsTransferencia = @EsTransferencia,
        FechaTransferencia = @FechaTransferencia,
        EsCheque = @EsCheque,
        NumeroCheque = @NumeroCheque,
        NumeroOperacion = @NumeroOperacion,
        Observaciones = @Observaciones,
        Activo = @Activo
    WHERE EmpresaId=@EmpresaId AND Id = @Id AND Activo = 1;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Eliminar
    @Id INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT OFF;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    UPDATE dbo.Prestamos SET Activo = 0 WHERE EmpresaId=@EmpresaId AND Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PrestamoPago_ListarPorPrestamoId
    @PrestamoId INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SELECT Id, PrestamoId, NumeroPago, Fecha, Monto, MetodoPago,
           NumeroOperacion, Observaciones, FechaRegistro, Activo
    FROM dbo.PrestamoPagos
    WHERE EXISTS (SELECT 1 FROM dbo.Prestamos p WHERE p.Id=@PrestamoId AND p.EmpresaId=@EmpresaId AND p.Activo=1) AND PrestamoId = @PrestamoId AND Activo = 1
    ORDER BY NumeroPago, Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PrestamoPago_Insertar
    @PrestamoId INT,
    @Fecha DATETIME2,
    @Monto DECIMAL(18,2),
    @MetodoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50) = NULL,
    @Observaciones NVARCHAR(250) = NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    SET XACT_ABORT ON;
    IF @Monto <= 0 THROW 51010, 'El pago debe ser mayor a cero.', 1;

    DECLARE @NuevoId INT;
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.Prestamos WITH (UPDLOCK, HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Id = @PrestamoId AND Activo = 1)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 51011, 'El préstamo no existe o está inactivo.', 1;
    END;

    DECLARE @NumeroPago INT;
    SELECT @NumeroPago = ISNULL(MAX(NumeroPago), 0) + 1
    FROM dbo.PrestamoPagos WITH (UPDLOCK, HOLDLOCK)
    WHERE PrestamoId = @PrestamoId;

    INSERT INTO dbo.PrestamoPagos (PrestamoId, NumeroPago, Fecha, Monto, MetodoPago, NumeroOperacion, Observaciones)
    VALUES (@PrestamoId, @NumeroPago, @Fecha, @Monto, @MetodoPago, @NumeroOperacion, @Observaciones);
    SET @NuevoId = CONVERT(INT, SCOPE_IDENTITY());
    COMMIT TRANSACTION;
    SELECT @NuevoId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PrestamoPago_Eliminar
    @Id INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT OFF;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    UPDATE dbo.PrestamoPagos SET Activo = 0 WHERE EXISTS (SELECT 1 FROM dbo.Prestamos p WHERE p.Id=PrestamoPagos.PrestamoId AND p.EmpresaId=@EmpresaId) AND Id = @Id AND Activo = 1;
    SELECT @@ROWCOUNT;
END;
GO

-- Fechas de apertura existentes en hora local del servidor; operaciones en UTC.
CREATE OR ALTER FUNCTION dbo.fn_Caja_MovimientosEmpresa(@Inicio DATETIME2, @EmpresaId INT)
RETURNS TABLE
AS RETURN (
    SELECT e.EntradasContado, e.EntradasResto, s.SalidasContado, s.SalidasResto
    FROM (
        SELECT COALESCE(SUM(CASE WHEN MetodoPago = N'Efectivo' THEN Monto ELSE 0 END), 0) AS EntradasContado,
               COALESCE(SUM(CASE WHEN MetodoPago <> N'Efectivo' THEN Monto ELSE 0 END), 0) AS EntradasResto
        FROM (
            SELECT Monto, MetodoPago FROM dbo.Pagos pa WHERE EXISTS (SELECT 1 FROM dbo.Clientes cl WHERE cl.Id=pa.ClienteId AND cl.EmpresaId=@EmpresaId) AND FechaPago >= @Inicio
            UNION ALL
            SELECT i.Monto, i.MetodoPago FROM dbo.IngresosDiarios i
            WHERE EXISTS (SELECT 1 FROM dbo.Clientes cl WHERE cl.Id=i.ClienteId AND cl.EmpresaId=@EmpresaId) AND i.FechaCreacion >= @Inicio AND i.EsEliminado = 0
              AND NOT EXISTS (SELECT 1 FROM dbo.Pagos p
                  WHERE EXISTS (SELECT 1 FROM dbo.Clientes cl WHERE cl.Id=p.ClienteId AND cl.EmpresaId=@EmpresaId) AND i.NumeroOperacion IS NOT NULL AND i.NumeroOperacion <> ''
                    AND p.NroOperacion = i.NumeroOperacion AND p.MetodoPago = i.MetodoPago
                    AND p.Monto = i.Monto AND p.FechaPago >= @Inicio)
        ) movimientos
    ) e
    CROSS JOIN (
        SELECT COALESCE(SUM(CASE WHEN TipoPago = N'Efectivo' THEN Monto ELSE 0 END), 0) AS SalidasContado,
               COALESCE(SUM(CASE WHEN TipoPago <> N'Efectivo' THEN Monto ELSE 0 END), 0) AS SalidasResto
        FROM dbo.Egresos WHERE EmpresaId=@EmpresaId AND Fecha >= @Inicio AND Activo = 1
    ) s
);
GO
CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerAbierta
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Id INT, @Inicio DATETIME2;
    SELECT TOP (1) @Id = Id,
        @Inicio = DATEADD(MINUTE, DATEDIFF(MINUTE, GETDATE(), GETUTCDATE()), FechaApertura)
    FROM dbo.Cajas WHERE EmpresaId=@EmpresaId AND Estado = 'Abierta' AND Activo = 1 ORDER BY Id DESC;

    DECLARE @EntradasContado DECIMAL(18,2) = 0, @EntradasResto DECIMAL(18,2) = 0,
            @SalidasContado DECIMAL(18,2) = 0, @SalidasResto DECIMAL(18,2) = 0;
    SELECT @EntradasContado = EntradasContado, @EntradasResto = EntradasResto,
           @SalidasContado = SalidasContado, @SalidasResto = SalidasResto
    FROM dbo.fn_Caja_MovimientosEmpresa(@Inicio, @EmpresaId);

    SELECT Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, @EntradasContado AS EntradasContado,
           @SalidasContado AS SalidasContado, @EntradasResto AS EntradasResto,
           @SalidasResto AS SalidasResto,
           SaldoApertura + @EntradasContado - @SalidasContado AS SaldoCierre,
           Arqueo, Descuadre,
           @EntradasContado + @EntradasResto - @SalidasContado - @SalidasResto AS Balance,
           ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo, EmpresaId, UsuarioAperturaCuentaId, UsuarioCierreCuentaId
    FROM dbo.Cajas WHERE EmpresaId=@EmpresaId AND Id = @Id;
END;
GO
