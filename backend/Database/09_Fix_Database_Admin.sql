-- ============================================================================
-- SCRIPT: 09_Fix_Database_Admin.sql
-- OBJETIVO: SPs para DatabaseController (Estadísticas, Limpieza por Módulo y Limpieza Total)
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_Database_LimpiarModulo
    @Modulo NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @m NVARCHAR(50) = LOWER(LTRIM(RTRIM(@Modulo)));

    BEGIN TRANSACTION;
    BEGIN TRY
        IF @m = 'tesoreria'
        BEGIN
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
            IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL DELETE FROM dbo.Cajas;
        END
        ELSE IF @m = 'pagos'
        BEGIN
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
        END
        ELSE IF @m = 'prestamos'
        BEGIN
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
        END
        ELSE IF @m = 'caja'
        BEGIN
            IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
            IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL DELETE FROM dbo.Cajas;
        END
        ELSE IF @m IN ('lotes', 'manzanas')
        BEGIN
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
            IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL DELETE FROM dbo.Manzanas;
        END
        ELSE IF @m = 'clientes'
        BEGIN
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL DELETE FROM dbo.Clientes;
        END
        ELSE IF @m = 'planos'
        BEGIN
            IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL DELETE FROM dbo.ArchivosPlanos;
        END
        ELSE IF @m IN ('proyectos', 'inmobiliario')
        BEGIN
            IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
            IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL DELETE FROM dbo.TramosComision;
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
            IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL DELETE FROM dbo.Manzanas;
            IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL DELETE FROM dbo.ArchivosPlanos;
            IF OBJECT_ID('dbo.Proyectos', 'U') IS NOT NULL DELETE FROM dbo.Proyectos;
        END
        ELSE IF @m IN ('planillas', 'comisiones')
        BEGIN
            IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
            IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL DELETE FROM dbo.TramosComision;
        END
        ELSE IF @m = 'asesores'
        BEGIN
            IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
            IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL DELETE FROM dbo.TramosComision;
            IF OBJECT_ID('dbo.Asesores', 'U') IS NOT NULL DELETE FROM dbo.Asesores;
        END
        ELSE IF @m IN ('all', 'todo')
        BEGIN
            IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
            IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL DELETE FROM dbo.TramosComision;
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
            IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL DELETE FROM dbo.Cajas;
            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
            IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL DELETE FROM dbo.Manzanas;
            IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL DELETE FROM dbo.ArchivosPlanos;
            IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL DELETE FROM dbo.Clientes;
            IF OBJECT_ID('dbo.Asesores', 'U') IS NOT NULL DELETE FROM dbo.Asesores;
            IF OBJECT_ID('dbo.Proyectos', 'U') IS NOT NULL DELETE FROM dbo.Proyectos;
        END
        ELSE
        BEGIN
            RAISERROR('Módulo no reconocido para limpieza controlada', 16, 1);
        END

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
