-- Auditoria atomica: un error en la bitacora revierte la escritura financiera.
SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER dbo.tr_Cajas_Auditoria ON dbo.Cajas AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Cuenta BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    DECLARE @Empresa INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'EmpresaId'));
    IF @Empresa IS NOT NULL AND EXISTS(
      SELECT 1 FROM inserted i FULL JOIN deleted d ON i.Id=d.Id  WHERE COALESCE(i.EmpresaId,d.EmpresaId)<>@Empresa)
        THROW 51110, 'La operacion pertenece a otra empresa.', 1;
    IF @Cuenta IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.vw_CuentasAccesoActual WHERE CuentaId=@Cuenta AND EmpresaId=@Empresa)
        THROW 51111, 'La identidad de sesion no pertenece a la empresa.', 1;
    INSERT dbo.AuditoriaFinanciera(Entidad,EntidadId,Accion,Usuario,Rol,IpAddress,ValoresAntesJson,ValoresDespuesJson,Fecha,CuentaId,EmpresaId)
    SELECT N'Caja',CONVERT(NVARCHAR(50),COALESCE(i.Id,d.Id)),
      CASE WHEN d.Id IS NULL THEN N'ALTA' WHEN i.Id IS NULL THEN N'ELIMINAR' ELSE N'ACTUALIZAR' END,
      COALESCE(CONVERT(NVARCHAR(150),SESSION_CONTEXT(N'Usuario')),ORIGINAL_LOGIN()),
      COALESCE(CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'Rol')),N'Sistema'),
      CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'IpAddress')),
      CASE WHEN d.Id IS NOT NULL THEN (SELECT d.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      CASE WHEN i.Id IS NOT NULL THEN (SELECT i.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      SYSUTCDATETIME(),@Cuenta,COALESCE(i.EmpresaId,d.EmpresaId)
    FROM inserted i FULL JOIN deleted d ON i.Id=d.Id ;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Egresos_Auditoria ON dbo.Egresos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Cuenta BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    DECLARE @Empresa INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'EmpresaId'));
    IF @Empresa IS NOT NULL AND EXISTS(
      SELECT 1 FROM inserted i FULL JOIN deleted d ON i.Id=d.Id  WHERE COALESCE(i.EmpresaId,d.EmpresaId)<>@Empresa)
        THROW 51110, 'La operacion pertenece a otra empresa.', 1;
    IF @Cuenta IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.vw_CuentasAccesoActual WHERE CuentaId=@Cuenta AND EmpresaId=@Empresa)
        THROW 51111, 'La identidad de sesion no pertenece a la empresa.', 1;
    INSERT dbo.AuditoriaFinanciera(Entidad,EntidadId,Accion,Usuario,Rol,IpAddress,ValoresAntesJson,ValoresDespuesJson,Fecha,CuentaId,EmpresaId)
    SELECT N'Egreso',CONVERT(NVARCHAR(50),COALESCE(i.Id,d.Id)),
      CASE WHEN d.Id IS NULL THEN N'ALTA' WHEN i.Id IS NULL THEN N'ELIMINAR' ELSE N'ACTUALIZAR' END,
      COALESCE(CONVERT(NVARCHAR(150),SESSION_CONTEXT(N'Usuario')),ORIGINAL_LOGIN()),
      COALESCE(CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'Rol')),N'Sistema'),
      CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'IpAddress')),
      CASE WHEN d.Id IS NOT NULL THEN (SELECT d.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      CASE WHEN i.Id IS NOT NULL THEN (SELECT i.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      SYSUTCDATETIME(),@Cuenta,COALESCE(i.EmpresaId,d.EmpresaId)
    FROM inserted i FULL JOIN deleted d ON i.Id=d.Id ;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Prestamos_Auditoria ON dbo.Prestamos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Cuenta BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    DECLARE @Empresa INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'EmpresaId'));
    IF @Empresa IS NOT NULL AND EXISTS(
      SELECT 1 FROM inserted i FULL JOIN deleted d ON i.Id=d.Id  WHERE COALESCE(i.EmpresaId,d.EmpresaId)<>@Empresa)
        THROW 51110, 'La operacion pertenece a otra empresa.', 1;
    IF @Cuenta IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.vw_CuentasAccesoActual WHERE CuentaId=@Cuenta AND EmpresaId=@Empresa)
        THROW 51111, 'La identidad de sesion no pertenece a la empresa.', 1;
    INSERT dbo.AuditoriaFinanciera(Entidad,EntidadId,Accion,Usuario,Rol,IpAddress,ValoresAntesJson,ValoresDespuesJson,Fecha,CuentaId,EmpresaId)
    SELECT N'Prestamo',CONVERT(NVARCHAR(50),COALESCE(i.Id,d.Id)),
      CASE WHEN d.Id IS NULL THEN N'ALTA' WHEN i.Id IS NULL THEN N'ELIMINAR' ELSE N'ACTUALIZAR' END,
      COALESCE(CONVERT(NVARCHAR(150),SESSION_CONTEXT(N'Usuario')),ORIGINAL_LOGIN()),
      COALESCE(CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'Rol')),N'Sistema'),
      CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'IpAddress')),
      CASE WHEN d.Id IS NOT NULL THEN (SELECT d.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      CASE WHEN i.Id IS NOT NULL THEN (SELECT i.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      SYSUTCDATETIME(),@Cuenta,COALESCE(i.EmpresaId,d.EmpresaId)
    FROM inserted i FULL JOIN deleted d ON i.Id=d.Id ;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_PrestamoPagos_Auditoria ON dbo.PrestamoPagos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Cuenta BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    DECLARE @Empresa INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'EmpresaId'));
    IF @Empresa IS NOT NULL AND EXISTS(
      SELECT 1 FROM inserted i FULL JOIN deleted d ON i.Id=d.Id LEFT JOIN dbo.Prestamos p ON p.Id=COALESCE(i.PrestamoId,d.PrestamoId) WHERE p.EmpresaId<>@Empresa)
        THROW 51110, 'La operacion pertenece a otra empresa.', 1;
    IF @Cuenta IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.vw_CuentasAccesoActual WHERE CuentaId=@Cuenta AND EmpresaId=@Empresa)
        THROW 51111, 'La identidad de sesion no pertenece a la empresa.', 1;
    INSERT dbo.AuditoriaFinanciera(Entidad,EntidadId,Accion,Usuario,Rol,IpAddress,ValoresAntesJson,ValoresDespuesJson,Fecha,CuentaId,EmpresaId)
    SELECT N'PrestamoPago',CONVERT(NVARCHAR(50),COALESCE(i.Id,d.Id)),
      CASE WHEN d.Id IS NULL THEN N'ALTA' WHEN i.Id IS NULL THEN N'ELIMINAR' ELSE N'ACTUALIZAR' END,
      COALESCE(CONVERT(NVARCHAR(150),SESSION_CONTEXT(N'Usuario')),ORIGINAL_LOGIN()),
      COALESCE(CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'Rol')),N'Sistema'),
      CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'IpAddress')),
      CASE WHEN d.Id IS NOT NULL THEN (SELECT d.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      CASE WHEN i.Id IS NOT NULL THEN (SELECT i.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      SYSUTCDATETIME(),@Cuenta,p.EmpresaId
    FROM inserted i FULL JOIN deleted d ON i.Id=d.Id LEFT JOIN dbo.Prestamos p ON p.Id=COALESCE(i.PrestamoId,d.PrestamoId);
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_IngresosDiarios_Auditoria ON dbo.IngresosDiarios AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Cuenta BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    DECLARE @Empresa INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'EmpresaId'));
    IF @Empresa IS NOT NULL AND EXISTS(
      SELECT 1 FROM inserted i FULL JOIN deleted d ON i.Id=d.Id  WHERE COALESCE(i.EmpresaId,d.EmpresaId)<>@Empresa)
        THROW 51110, 'La operacion pertenece a otra empresa.', 1;
    IF @Cuenta IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.vw_CuentasAccesoActual WHERE CuentaId=@Cuenta AND EmpresaId=@Empresa)
        THROW 51111, 'La identidad de sesion no pertenece a la empresa.', 1;
    INSERT dbo.AuditoriaFinanciera(Entidad,EntidadId,Accion,Usuario,Rol,IpAddress,ValoresAntesJson,ValoresDespuesJson,Fecha,CuentaId,EmpresaId)
    SELECT N'IngresoDiario',CONVERT(NVARCHAR(50),COALESCE(i.Id,d.Id)),
      CASE WHEN d.Id IS NULL THEN N'ALTA' WHEN i.Id IS NULL THEN N'ELIMINAR' ELSE N'ACTUALIZAR' END,
      COALESCE(CONVERT(NVARCHAR(150),SESSION_CONTEXT(N'Usuario')),ORIGINAL_LOGIN()),
      COALESCE(CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'Rol')),N'Sistema'),
      CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'IpAddress')),
      CASE WHEN d.Id IS NOT NULL THEN (SELECT d.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      CASE WHEN i.Id IS NOT NULL THEN (SELECT i.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      SYSUTCDATETIME(),@Cuenta,COALESCE(i.EmpresaId,d.EmpresaId)
    FROM inserted i FULL JOIN deleted d ON i.Id=d.Id ;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Pagos_Auditoria ON dbo.Pagos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Cuenta BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    DECLARE @Empresa INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'EmpresaId'));
    IF @Empresa IS NOT NULL AND EXISTS(
      SELECT 1 FROM inserted i FULL JOIN deleted d ON i.Id=d.Id  WHERE COALESCE(i.EmpresaId,d.EmpresaId)<>@Empresa)
        THROW 51110, 'La operacion pertenece a otra empresa.', 1;
    IF @Cuenta IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.vw_CuentasAccesoActual WHERE CuentaId=@Cuenta AND EmpresaId=@Empresa)
        THROW 51111, 'La identidad de sesion no pertenece a la empresa.', 1;
    INSERT dbo.AuditoriaFinanciera(Entidad,EntidadId,Accion,Usuario,Rol,IpAddress,ValoresAntesJson,ValoresDespuesJson,Fecha,CuentaId,EmpresaId)
    SELECT N'Pago',CONVERT(NVARCHAR(50),COALESCE(i.Id,d.Id)),
      CASE WHEN d.Id IS NULL THEN N'ALTA' WHEN i.Id IS NULL THEN N'ELIMINAR' ELSE N'ACTUALIZAR' END,
      COALESCE(CONVERT(NVARCHAR(150),SESSION_CONTEXT(N'Usuario')),ORIGINAL_LOGIN()),
      COALESCE(CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'Rol')),N'Sistema'),
      CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'IpAddress')),
      CASE WHEN d.Id IS NOT NULL THEN (SELECT d.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      CASE WHEN i.Id IS NOT NULL THEN (SELECT i.* FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) END,
      SYSUTCDATETIME(),@Cuenta,COALESCE(i.EmpresaId,d.EmpresaId)
    FROM inserted i FULL JOIN deleted d ON i.Id=d.Id ;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_IngresosDiarios_CajaAbierta ON dbo.IngresosDiarios AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=i.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
       OR EXISTS(SELECT 1 FROM deleted d JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=d.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
        THROW 51112, 'No se pueden modificar movimientos de una caja cerrada.', 1;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.Id=d.Id WHERE i.CajaId<>d.CajaId OR i.EmpresaId<>d.EmpresaId)
        THROW 51113, 'La empresa y caja del movimiento son inmutables.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Pagos_CajaAbierta ON dbo.Pagos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=i.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
       OR EXISTS(SELECT 1 FROM deleted d JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=d.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
        THROW 51112, 'No se pueden modificar movimientos de una caja cerrada.', 1;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.Id=d.Id WHERE i.CajaId<>d.CajaId OR i.EmpresaId<>d.EmpresaId)
        THROW 51113, 'La empresa y caja del movimiento son inmutables.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Egresos_CajaAbierta ON dbo.Egresos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=i.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
       OR EXISTS(SELECT 1 FROM deleted d JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=d.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
        THROW 51112, 'No se pueden modificar movimientos de una caja cerrada.', 1;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.Id=d.Id WHERE i.CajaId<>d.CajaId OR i.EmpresaId<>d.EmpresaId)
        THROW 51113, 'La empresa y caja del movimiento son inmutables.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Prestamos_CajaAbierta ON dbo.Prestamos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=i.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
       OR EXISTS(SELECT 1 FROM deleted d JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=d.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
        THROW 51112, 'No se pueden modificar movimientos de una caja cerrada.', 1;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.Id=d.Id WHERE i.CajaId<>d.CajaId OR i.EmpresaId<>d.EmpresaId)
        THROW 51113, 'La empresa y caja del movimiento son inmutables.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_PrestamoPagos_CajaAbierta ON dbo.PrestamoPagos AFTER INSERT,UPDATE,DELETE AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM inserted i JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=i.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
       OR EXISTS(SELECT 1 FROM deleted d JOIN dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) ON c.Id=d.CajaId WHERE c.Estado<>N'Abierta' OR c.Activo=0)
        THROW 51112, 'No se pueden modificar movimientos de una caja cerrada.', 1;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.Id=d.Id WHERE i.CajaId<>d.CajaId OR i.EmpresaId<>d.EmpresaId)
        THROW 51113, 'La empresa y caja del movimiento son inmutables.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Cajas_Inmutable ON dbo.Cajas AFTER UPDATE,DELETE AS
BEGIN SET NOCOUNT ON;
    IF EXISTS(SELECT 1 FROM deleted WHERE Estado=N'Cerrada')
        THROW 51114, 'Una caja cerrada es inmutable.', 1;
    IF EXISTS(SELECT 1 FROM inserted i JOIN deleted d ON i.Id=d.Id WHERE i.EmpresaId<>d.EmpresaId)
        THROW 51113, 'La empresa de la caja es inmutable.', 1;
    IF EXISTS(SELECT 1 FROM inserted i WHERE i.Activo=0 AND
       (EXISTS(SELECT 1 FROM dbo.Pagos p WHERE p.CajaId=i.Id AND p.Activo=1)
        OR EXISTS(SELECT 1 FROM dbo.IngresosDiarios p WHERE p.CajaId=i.Id AND p.EsEliminado=0)
        OR EXISTS(SELECT 1 FROM dbo.Egresos p WHERE p.CajaId=i.Id AND p.Activo=1)
        OR EXISTS(SELECT 1 FROM dbo.Prestamos p WHERE p.CajaId=i.Id AND p.Activo=1)))
        THROW 51115, 'No se puede anular una caja con movimientos activos.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.tr_Auditoria_Inmutable ON dbo.AuditoriaFinanciera INSTEAD OF UPDATE,DELETE AS
BEGIN THROW 51116, 'La auditoria financiera es de solo anexado.', 1; END;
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

    IF EXISTS(SELECT 1 FROM dbo.Prestamos WHERE Id=@PrestamoId AND EmpresaId=@EmpresaId AND Cancelado=1)
        THROW 51117, 'El prestamo esta cancelado.', 1;
    DECLARE @NuevoId INT;
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.Prestamos WITH (UPDLOCK, HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Id = @PrestamoId AND Activo = 1)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 51011, 'El préstamo no existe o está inactivo.', 1;
    END;

    DECLARE @CajaId INT,@CuentaId BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    SELECT @CajaId=Id FROM dbo.Cajas WITH(UPDLOCK,HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1;
    IF @CajaId IS NULL THROW 51103, 'Debe abrir la caja de la empresa para registrar un abono.', 1;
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

CREATE OR ALTER FUNCTION dbo.fn_Caja_MovimientosDirectos(@CajaId INT,@EmpresaId INT) RETURNS TABLE AS RETURN (
 SELECT
   COALESCE(SUM(CASE WHEN Tipo=N'E' AND Metodo=N'Efectivo' THEN Monto ELSE 0 END),0) EntradasContado,
   COALESCE(SUM(CASE WHEN Tipo=N'E' AND Metodo<>N'Efectivo' THEN Monto ELSE 0 END),0) EntradasResto,
   COALESCE(SUM(CASE WHEN Tipo=N'S' AND Metodo=N'Efectivo' THEN Monto ELSE 0 END),0) SalidasContado,
   COALESCE(SUM(CASE WHEN Tipo=N'S' AND Metodo<>N'Efectivo' THEN Monto ELSE 0 END),0) SalidasResto
 FROM (
   SELECT N'E' Tipo,MetodoPago Metodo,Monto FROM dbo.Pagos WHERE CajaId=@CajaId AND EmpresaId=@EmpresaId AND Activo=1
   UNION ALL
   SELECT N'E',i.MetodoPago,i.Monto FROM dbo.IngresosDiarios i WHERE i.CajaId=@CajaId AND i.EmpresaId=@EmpresaId AND i.EsEliminado=0
     AND NOT EXISTS(SELECT 1 FROM dbo.Pagos p WHERE p.CajaId=i.CajaId AND p.EmpresaId=i.EmpresaId AND p.Activo=1
       AND NULLIF(i.NumeroOperacion,N'') IS NOT NULL AND p.NroOperacion=i.NumeroOperacion AND p.MetodoPago=i.MetodoPago AND p.Monto=i.Monto)
   UNION ALL
   SELECT N'S',TipoPago,Monto FROM dbo.Egresos WHERE CajaId=@CajaId AND EmpresaId=@EmpresaId AND Activo=1
   UNION ALL
   SELECT N'S',CASE WHEN EsEfectivo=1 THEN N'Efectivo' ELSE N'Transferencia' END,Monto FROM dbo.Prestamos
     WHERE CajaId=@CajaId AND EmpresaId=@EmpresaId AND Activo=1
   UNION ALL
   SELECT N'E',MetodoPago,Monto FROM dbo.PrestamoPagos WHERE CajaId=@CajaId AND EmpresaId=@EmpresaId AND Activo=1
 ) m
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
    FROM dbo.fn_Caja_MovimientosDirectos(@Id, @EmpresaId);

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
