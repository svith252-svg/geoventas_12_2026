SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- Limpieza respetando referencias de ingresos y propietarios.
CREATE OR ALTER PROCEDURE dbo.sp_Database_LimpiarModulo
    @Modulo NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @m NVARCHAR(50) = LOWER(LTRIM(RTRIM(@Modulo)));

    BEGIN TRANSACTION;
    BEGIN TRY
        IF @m IN ('tesoreria', 'finanzas')
        BEGIN
            IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL DELETE FROM dbo.AuditoriaFinanciera;
            IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL DELETE FROM dbo.PagoClientes;
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL DELETE FROM dbo.PrestamoPagos;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
            IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL DELETE FROM dbo.Cajas;
            IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL DELETE FROM dbo.SimulacionesCredito;
        END
        ELSE IF @m IN ('pagos', 'cobranzas')
        BEGIN
            IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL DELETE FROM dbo.AuditoriaFinanciera;
            IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL DELETE FROM dbo.PagoClientes;
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
        END
        ELSE IF @m = 'prestamos'
        BEGIN
            IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL DELETE FROM dbo.PrestamoPagos;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL DELETE FROM dbo.SimulacionesCredito;
        END
        ELSE IF @m IN ('caja', 'cajas')
        BEGIN
            IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
            IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL DELETE FROM dbo.Cajas;
        END
        ELSE IF @m IN ('lotes', 'manzanas')
        BEGIN
            IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL DELETE FROM dbo.GeometriasLotesPlano;
            IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL DELETE FROM dbo.AuditoriaFinanciera;
            IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL DELETE FROM dbo.PagoClientes;
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL DELETE FROM dbo.PrestamoPagos;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL DELETE FROM dbo.SimulacionesCredito;
            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
            IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL DELETE FROM dbo.Manzanas;
        END
        ELSE IF @m = 'clientes'
        BEGIN
            IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL DELETE FROM dbo.AuditoriaFinanciera;
            IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL DELETE FROM dbo.PagoClientes;
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL DELETE FROM dbo.PrestamoPagos;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL DELETE FROM dbo.SimulacionesCredito;
            IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL DELETE FROM dbo.Clientes;
        END
        ELSE IF @m IN ('planos', 'geometrias')
        BEGIN
            IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL DELETE FROM dbo.GeometriasLotesPlano;
            IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL DELETE FROM dbo.ArchivosPlanos;
        END
        ELSE IF @m IN ('proyectos', 'inmobiliario')
        BEGIN
            IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL DELETE FROM dbo.GeometriasLotesPlano;
            IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL DELETE FROM dbo.ArchivosPlanos;
            IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
            IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL DELETE FROM dbo.TramosComision;
            IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL DELETE FROM dbo.AuditoriaFinanciera;
            IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL DELETE FROM dbo.PagoClientes;
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL DELETE FROM dbo.PrestamoPagos;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL DELETE FROM dbo.SimulacionesCredito;
            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
            IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL DELETE FROM dbo.Manzanas;
            IF OBJECT_ID('dbo.Proyectos', 'U') IS NOT NULL DELETE FROM dbo.Proyectos;
        END
        ELSE IF @m IN ('planillas', 'comisiones', 'tramos')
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
        ELSE IF @m IN ('tokens', 'seguridad')
        BEGIN
            IF OBJECT_ID('dbo.RefreshTokens', 'U') IS NOT NULL DELETE FROM dbo.RefreshTokens;
        END
        ELSE IF @m IN ('all', 'todo')
        BEGIN
            IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL DELETE FROM dbo.GeometriasLotesPlano;
            IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL DELETE FROM dbo.ArchivosPlanos;
            IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL DELETE FROM dbo.AuditoriaFinanciera;
            IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL DELETE FROM dbo.PagoClientes;
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL DELETE FROM dbo.PrestamoPagos;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
            IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL DELETE FROM dbo.Cajas;
            IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL DELETE FROM dbo.SimulacionesCredito;
            IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
            IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL DELETE FROM dbo.TramosComision;
            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
            IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL DELETE FROM dbo.Manzanas;
            IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL DELETE FROM dbo.Clientes;
            IF OBJECT_ID('dbo.Asesores', 'U') IS NOT NULL DELETE FROM dbo.Asesores;
            IF OBJECT_ID('dbo.RefreshTokens', 'U') IS NOT NULL DELETE FROM dbo.RefreshTokens;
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

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Database_LimpiarTablasPrincipales
    @IncluirProyectos BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        -- 1. Geometrías vectoriales y planos CAD
        IF OBJECT_ID('dbo.GeometriasLotesPlano', 'U') IS NOT NULL DELETE FROM dbo.GeometriasLotesPlano;
        IF OBJECT_ID('dbo.ArchivosPlanos', 'U') IS NOT NULL DELETE FROM dbo.ArchivosPlanos;

        -- 2. Tesorería y pagos
        IF OBJECT_ID('dbo.AuditoriaFinanciera', 'U') IS NOT NULL DELETE FROM dbo.AuditoriaFinanciera;
        IF OBJECT_ID('dbo.PagoClientes', 'U') IS NOT NULL DELETE FROM dbo.PagoClientes;
        IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
        IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
        IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;

        -- 3. Préstamos y cajas
        IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL DELETE FROM dbo.PrestamoPagos;
        IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
        IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
        IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
        IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL DELETE FROM dbo.Cajas;
        IF OBJECT_ID('dbo.SimulacionesCredito', 'U') IS NOT NULL DELETE FROM dbo.SimulacionesCredito;

        -- 4. Comisiones
        IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
        IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL DELETE FROM dbo.TramosComision;

        -- 5. Lotes, manzanas, clientes y asesores
        IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
        IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL DELETE FROM dbo.Manzanas;
        IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL DELETE FROM dbo.Clientes;
        IF OBJECT_ID('dbo.Asesores', 'U') IS NOT NULL DELETE FROM dbo.Asesores;

        -- 6. Tokens y sesiones
        IF OBJECT_ID('dbo.RefreshTokens', 'U') IS NOT NULL DELETE FROM dbo.RefreshTokens;

        -- 7. Proyectos (opcional)
        IF @IncluirProyectos = 1
        BEGIN
            IF OBJECT_ID('dbo.Proyectos', 'U') IS NOT NULL DELETE FROM dbo.Proyectos;
        END

        -- 8. Ubicación (Ciudades, Distritos, Provincias)
        IF OBJECT_ID('dbo.Ciudades', 'U') IS NOT NULL
        BEGIN
            DELETE FROM dbo.Ciudades;
            BEGIN TRY DBCC CHECKIDENT ('dbo.Ciudades', RESEED, 0); END TRY BEGIN CATCH END CATCH;
        END
        IF OBJECT_ID('dbo.Distritos', 'U') IS NOT NULL
        BEGIN
            DELETE FROM dbo.Distritos;
            BEGIN TRY DBCC CHECKIDENT ('dbo.Distritos', RESEED, 0); END TRY BEGIN CATCH END CATCH;
        END
        IF OBJECT_ID('dbo.Provincias', 'U') IS NOT NULL
        BEGIN
            DELETE FROM dbo.Provincias;
            BEGIN TRY DBCC CHECKIDENT ('dbo.Provincias', RESEED, 0); END TRY BEGIN CATCH END CATCH;
        END

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
