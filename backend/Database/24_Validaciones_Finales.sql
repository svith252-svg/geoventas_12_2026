-- Validaciones de concurrencia, pertenencia y saldos del libro financiero.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.IngresosDiarios','FechaOperacionLima') IS NULL
    ALTER TABLE dbo.IngresosDiarios ADD FechaOperacionLima AS CONVERT(DATE,DATEADD(HOUR,-5,Fecha)) PERSISTED;
IF COL_LENGTH('dbo.IngresosDiarios','OperacionNormalizada') IS NULL
    ALTER TABLE dbo.IngresosDiarios ADD OperacionNormalizada AS LOWER(LTRIM(RTRIM(NumeroOperacion))) PERSISTED;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.IngresosDiarios') AND name='UX_Ingresos_OperacionEmpresaDia')
    CREATE UNIQUE INDEX UX_Ingresos_OperacionEmpresaDia ON dbo.IngresosDiarios(EmpresaId,MetodoPago,OperacionNormalizada,FechaOperacionLima)
    WHERE EsEliminado=0 AND NumeroOperacion IS NOT NULL AND NumeroOperacion<>N'';
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.PagoClientes') AND name='UX_PagoClientes_Principal')
    CREATE UNIQUE INDEX UX_PagoClientes_Principal ON dbo.PagoClientes(PagoId) WHERE EsPrincipal=1;
IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_RefreshTokens_CuentaEmpresa')
    ALTER TABLE dbo.RefreshTokens WITH CHECK ADD CONSTRAINT FK_RefreshTokens_CuentaEmpresa FOREIGN KEY(CuentaId,EmpresaId) REFERENCES dbo.CuentasAcceso(CuentaId,EmpresaId);
GO

CREATE OR ALTER TRIGGER dbo.tr_Ingresos_Relaciones ON dbo.IngresosDiarios AFTER INSERT,UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.Manzanas m ON m.Id=i.ManzanaId
              WHERE i.ProyectoId IS NULL OR m.ProyectoId<>i.ProyectoId)
       OR EXISTS(SELECT 1 FROM inserted i JOIN dbo.Lotes l ON l.Id=i.LoteId
              WHERE i.ProyectoId IS NULL OR l.ProyectoId<>i.ProyectoId OR (i.ManzanaId IS NOT NULL AND l.ManzanaId<>i.ManzanaId))
        THROW 51120, 'El lote y la manzana deben pertenecer al proyecto indicado.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_PagoClientes_Empresa ON dbo.PagoClientes AFTER INSERT,UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.Pagos p ON p.Id=i.PagoId JOIN dbo.Clientes c ON c.Id=i.ClienteId
        WHERE p.EmpresaId<>c.EmpresaId OR (i.EsPrincipal=1 AND i.ClienteId<>p.ClienteId))
        THROW 51121, 'El cliente del pago debe pertenecer a la misma empresa y el principal debe coincidir.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_PrestamoPagos_Saldo ON dbo.PrestamoPagos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    -- Bloquear el prestamo padre serializa abonos concurrentes.
    DECLARE @LockId INT;
    SELECT @LockId=p.Id FROM dbo.Prestamos p WITH(UPDLOCK,HOLDLOCK)
      WHERE p.Id IN(SELECT PrestamoId FROM inserted UNION SELECT PrestamoId FROM deleted) ORDER BY p.Id;
    IF EXISTS(SELECT 1 FROM dbo.Prestamos p WHERE p.Id IN(SELECT PrestamoId FROM inserted UNION SELECT PrestamoId FROM deleted)
        AND (SELECT COALESCE(SUM(Monto),0) FROM dbo.PrestamoPagos WHERE PrestamoId=p.Id AND Activo=1)>p.Monto)
        THROW 51122, 'Los abonos no pueden superar el monto del prestamo.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Prestamos_Saldo ON dbo.Prestamos AFTER UPDATE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i WHERE i.Monto<(SELECT COALESCE(SUM(Monto),0) FROM dbo.PrestamoPagos WHERE PrestamoId=i.Id AND Activo=1))
        THROW 51122, 'El monto del prestamo no puede ser menor que los abonos registrados.', 1;
END;
GO

-- La cancelacion administrativa de un prestamo puede cambiar despues de cerrar
-- su caja de desembolso; sus importes y datos del desembolso siguen inmutables.
CREATE OR ALTER TRIGGER dbo.tr_Prestamos_CajaAbierta ON dbo.Prestamos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.Id=d.Id WHERE i.CajaId<>d.CajaId OR i.EmpresaId<>d.EmpresaId)
        THROW 51113, 'La empresa y caja del movimiento son inmutables.', 1;
    IF NOT(UPDATE(Fecha) OR UPDATE(Concepto) OR UPDATE(Monto) OR UPDATE(EsEfectivo) OR UPDATE(EsTransferencia)
        OR UPDATE(FechaTransferencia) OR UPDATE(EsCheque) OR UPDATE(NumeroCheque) OR UPDATE(NumeroOperacion)
        OR UPDATE(Observaciones) OR UPDATE(Activo) OR UPDATE(CajaId) OR UPDATE(EmpresaId))
       AND EXISTS(SELECT 1 FROM inserted) AND EXISTS(SELECT 1 FROM deleted) RETURN;
    IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=i.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
       OR EXISTS(SELECT 1 FROM deleted d JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=d.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
        THROW 51112, 'No se pueden modificar movimientos de una caja cerrada.', 1;
END;
GO

-- Las altas de caja validan su saldo incluso si se escribe directamente a SQL.
IF NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE name='CK_Cajas_SaldoApertura')
    ALTER TABLE dbo.Cajas WITH CHECK ADD CONSTRAINT CK_Cajas_SaldoApertura CHECK(SaldoApertura>=0);
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Abrir
    @UsuarioApertura NVARCHAR(100),@SaldoApertura DECIMAL(18,2),@ObservacionesApertura NVARCHAR(250)=NULL,@Rol NVARCHAR(50)=NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0 THROW 51030, 'Empresa requerida.', 1;
    DECLARE @CuentaId BIGINT;
    SELECT TOP (1) @CuentaId=CuentaId FROM dbo.vw_CuentasAccesoActual
    WHERE EmpresaId=@EmpresaId AND (SESSION_CONTEXT(N'CuentaId') IS NULL OR CuentaId=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'))) AND (LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioApertura))) OR LOWER(LTRIM(RTRIM(Nombre)))=LOWER(LTRIM(RTRIM(@UsuarioApertura)))) AND (@Rol IS NULL OR Rol=@Rol);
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
    WHERE EmpresaId=@EmpresaId AND (SESSION_CONTEXT(N'CuentaId') IS NULL OR CuentaId=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'))) AND (LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioCierre))) OR LOWER(LTRIM(RTRIM(Nombre)))=LOWER(LTRIM(RTRIM(@UsuarioCierre)))) AND (@Rol IS NULL OR Rol=@Rol);
    IF @CuentaId IS NULL THROW 51023, 'No se encontró la identidad del usuario que cierra la caja.', 1;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @SaldoInicial DECIMAL(18,2);
    SELECT @SaldoInicial=SaldoApertura FROM dbo.Cajas WITH(UPDLOCK,HOLDLOCK)
      WHERE Id=@Id AND EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1;
    IF @SaldoInicial IS NULL BEGIN ROLLBACK; SELECT 0; RETURN; END;
    SELECT @EntradasContado=EntradasContado,@EntradasResto=EntradasResto,@SalidasContado=SalidasContado,@SalidasResto=SalidasResto
      FROM dbo.fn_Caja_MovimientosDirectos(@Id,@EmpresaId);
    SET @SaldoCierre=@SaldoInicial+@EntradasContado-@SalidasContado;
    SET @Descuadre=@Arqueo-@SaldoCierre;
    SET @Balance=@EntradasContado+@EntradasResto-@SalidasContado-@SalidasResto;
    UPDATE dbo.Cajas SET FechaCierre=@FechaCierre,UsuarioCierre=@UsuarioCierre,EntradasContado=@EntradasContado,
        SalidasContado=@SalidasContado,EntradasResto=@EntradasResto,SalidasResto=@SalidasResto,SaldoCierre=@SaldoCierre,
        Arqueo=@Arqueo,Descuadre=@Descuadre,Balance=@Balance,ObservacionesCierre=@ObservacionesCierre,
        Estado=N'Cerrada',DesgloseMonedas=@DesgloseMonedas,UsuarioCierreCuentaId=@CuentaId
    WHERE EmpresaId=@EmpresaId AND Id=@Id AND Estado=N'Abierta' AND Activo=1;
    DECLARE @Filas INT=@@ROWCOUNT;
    COMMIT TRANSACTION;
    SELECT @Filas;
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
    WHERE EmpresaId=@EmpresaId AND (SESSION_CONTEXT(N'CuentaId') IS NULL OR CuentaId=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'))) AND LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioEmail))) AND Rol=@Rol;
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
    WHERE EmpresaId=@EmpresaId AND (SESSION_CONTEXT(N'CuentaId') IS NULL OR CuentaId=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'))) AND LOWER(LTRIM(RTRIM(Email)))=LOWER(LTRIM(RTRIM(@UsuarioEmail))) AND Rol=@Rol;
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
