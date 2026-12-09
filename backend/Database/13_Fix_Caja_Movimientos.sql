-- Fechas de apertura existentes en hora local del servidor; operaciones en UTC.
CREATE OR ALTER FUNCTION dbo.fn_Caja_Movimientos(@Inicio DATETIME2)
RETURNS TABLE
AS RETURN (
    SELECT e.EntradasContado, e.EntradasResto, s.SalidasContado, s.SalidasResto
    FROM (
        SELECT COALESCE(SUM(CASE WHEN MetodoPago = N'Efectivo' THEN Monto ELSE 0 END), 0) AS EntradasContado,
               COALESCE(SUM(CASE WHEN MetodoPago <> N'Efectivo' THEN Monto ELSE 0 END), 0) AS EntradasResto
        FROM (
            SELECT Monto, MetodoPago FROM dbo.Pagos WHERE FechaPago >= @Inicio
            UNION ALL
            SELECT i.Monto, i.MetodoPago FROM dbo.IngresosDiarios i
            WHERE i.FechaCreacion >= @Inicio AND i.EsEliminado = 0
              AND NOT EXISTS (SELECT 1 FROM dbo.Pagos p
                  WHERE i.NumeroOperacion IS NOT NULL AND i.NumeroOperacion <> ''
                    AND p.NroOperacion = i.NumeroOperacion AND p.MetodoPago = i.MetodoPago
                    AND p.Monto = i.Monto AND p.FechaPago >= @Inicio)
        ) movimientos
    ) e
    CROSS JOIN (
        SELECT COALESCE(SUM(CASE WHEN TipoPago = N'Efectivo' THEN Monto ELSE 0 END), 0) AS SalidasContado,
               COALESCE(SUM(CASE WHEN TipoPago <> N'Efectivo' THEN Monto ELSE 0 END), 0) AS SalidasResto
        FROM dbo.Egresos WHERE Fecha >= @Inicio AND Activo = 1
    ) s
);
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerAbierta
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Id INT, @Inicio DATETIME2;
    SELECT TOP (1) @Id = Id,
        @Inicio = DATEADD(MINUTE, DATEDIFF(MINUTE, GETDATE(), GETUTCDATE()), FechaApertura)
    FROM dbo.Cajas WHERE Estado = 'Abierta' AND Activo = 1 ORDER BY Id DESC;

    DECLARE @EntradasContado DECIMAL(18,2) = 0, @EntradasResto DECIMAL(18,2) = 0,
            @SalidasContado DECIMAL(18,2) = 0, @SalidasResto DECIMAL(18,2) = 0;
    SELECT @EntradasContado = EntradasContado, @EntradasResto = EntradasResto,
           @SalidasContado = SalidasContado, @SalidasResto = SalidasResto
    FROM dbo.fn_Caja_Movimientos(@Inicio);

    SELECT Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, @EntradasContado AS EntradasContado,
           @SalidasContado AS SalidasContado, @EntradasResto AS EntradasResto,
           @SalidasResto AS SalidasResto,
           SaldoApertura + @EntradasContado - @SalidasContado AS SaldoCierre,
           Arqueo, Descuadre,
           @EntradasContado + @EntradasResto - @SalidasContado - @SalidasResto AS Balance,
           ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo
    FROM dbo.Cajas WHERE Id = @Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Cerrar
    @Id INT, @FechaCierre DATETIME2, @UsuarioCierre NVARCHAR(100),
    @EntradasContado DECIMAL(18,2), @SalidasContado DECIMAL(18,2),
    @EntradasResto DECIMAL(18,2), @SalidasResto DECIMAL(18,2),
    @SaldoCierre DECIMAL(18,2), @Arqueo DECIMAL(18,2),
    @Descuadre DECIMAL(18,2), @Balance DECIMAL(18,2),
    @ObservacionesCierre NVARCHAR(500) = NULL, @DesgloseMonedas NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @Inicio DATETIME2, @Apertura DECIMAL(18,2), @Filas INT;
    SELECT @Inicio = DATEADD(MINUTE, DATEDIFF(MINUTE, GETDATE(), GETUTCDATE()), FechaApertura),
           @Apertura = SaldoApertura
    FROM dbo.Cajas WITH (UPDLOCK, HOLDLOCK)
    WHERE Id = @Id AND Estado = 'Abierta' AND Activo = 1;
    IF @Inicio IS NULL
    BEGIN
        ROLLBACK TRANSACTION;
        SELECT 0;
        RETURN;
    END;
    SELECT @EntradasContado = EntradasContado, @EntradasResto = EntradasResto,
           @SalidasContado = SalidasContado, @SalidasResto = SalidasResto
    FROM dbo.fn_Caja_Movimientos(@Inicio);
    SET @SaldoCierre = @Apertura + @EntradasContado - @SalidasContado;
    UPDATE dbo.Cajas SET FechaCierre = GETDATE(), UsuarioCierre = @UsuarioCierre,
        EntradasContado = @EntradasContado, EntradasResto = @EntradasResto,
        SalidasContado = @SalidasContado, SalidasResto = @SalidasResto,
        SaldoCierre = @SaldoCierre, Arqueo = @Arqueo, Descuadre = @Arqueo - @SaldoCierre,
        Balance = @EntradasContado + @EntradasResto - @SalidasContado - @SalidasResto,
        ObservacionesCierre = @ObservacionesCierre, DesgloseMonedas = @DesgloseMonedas,
        Estado = 'Cerrada'
    WHERE Id = @Id AND Estado = 'Abierta' AND Activo = 1;
    SET @Filas = @@ROWCOUNT;
    COMMIT TRANSACTION;
    SELECT @Filas;
END;
GO
