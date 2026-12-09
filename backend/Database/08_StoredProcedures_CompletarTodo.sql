-- ============================================================================
-- SCRIPT: 08_StoredProcedures_CompletarTodo.sql
-- OBJETIVO: Migración 100% de consultas restantes a Stored Procedures
--           (IngresoDiario, Asesor_Actualizar, Database Admin y HealthCheck)
-- ============================================================================

-- 1. ASESOR ACTUALIZAR
CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Actualizar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Activo BIT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Asesores
    SET Nombre = @Nombre,
        Telefono = @Telefono,
        Email = @Email,
        Activo = @Activo
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

-- 2. INGRESOS DIARIOS: LISTADO FILTRADO Y PAGINADO
CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_ListarFiltrado
    @Texto NVARCHAR(150) = NULL,
    @MetodoPago NVARCHAR(50) = NULL,
    @ProyectoId VARCHAR(20) = NULL,
    @FechaDesde DATETIME2 = NULL,
    @FechaHasta DATETIME2 = NULL,
    @OrdenPor NVARCHAR(50) = 'fecha',
    @OrdenDireccion NVARCHAR(10) = 'DESC',
    @Offset INT = 0,
    @PageSize INT = 50
AS
BEGIN
    SET NOCOUNT ON;

    -- Conteo y suma
    SELECT 
        COUNT(*) AS TotalRegistros, 
        COALESCE(SUM(i.Monto), 0) AS TotalMonto
    FROM dbo.IngresosDiarios i
    LEFT JOIN dbo.Proyectos p ON p.Id = i.ProyectoId
    LEFT JOIN dbo.Manzanas m ON m.Id = i.ManzanaId
    LEFT JOIN dbo.Lotes l ON l.Id = i.LoteId
    LEFT JOIN dbo.Clientes c ON c.Id = i.ClienteId
    WHERE i.EsEliminado = 0
      AND (@Texto IS NULL OR @Texto = '' OR i.Descripcion LIKE '%' + @Texto + '%' OR c.Nombre LIKE '%' + @Texto + '%' OR l.Numero LIKE '%' + @Texto + '%' OR i.NumeroOperacion LIKE '%' + @Texto + '%')
      AND (@MetodoPago IS NULL OR @MetodoPago = '' OR i.MetodoPago = @MetodoPago)
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId)
      AND (@FechaDesde IS NULL OR i.Fecha >= @FechaDesde)
      AND (@FechaHasta IS NULL OR i.Fecha <= @FechaHasta);

    -- Registros paginados
    SELECT 
        i.Id, i.Fecha, i.Descripcion, i.Monto, i.MetodoPago, 
        i.ProyectoId, i.ManzanaId, i.LoteId, i.ClienteId, 
        i.NumeroOperacion, i.UsuarioRegistro, i.FechaCreacion, i.EsEliminado,
        p.Titulo AS ProyectoTitulo,
        m.Nombre AS ManzanaNombre,
        l.Numero AS NumeroLote,
        c.Nombre AS ClienteNombre
    FROM dbo.IngresosDiarios i
    LEFT JOIN dbo.Proyectos p ON p.Id = i.ProyectoId
    LEFT JOIN dbo.Manzanas m ON m.Id = i.ManzanaId
    LEFT JOIN dbo.Lotes l ON l.Id = i.LoteId
    LEFT JOIN dbo.Clientes c ON c.Id = i.ClienteId
    WHERE i.EsEliminado = 0
      AND (@Texto IS NULL OR @Texto = '' OR i.Descripcion LIKE '%' + @Texto + '%' OR c.Nombre LIKE '%' + @Texto + '%' OR l.Numero LIKE '%' + @Texto + '%' OR i.NumeroOperacion LIKE '%' + @Texto + '%')
      AND (@MetodoPago IS NULL OR @MetodoPago = '' OR i.MetodoPago = @MetodoPago)
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId)
      AND (@FechaDesde IS NULL OR i.Fecha >= @FechaDesde)
      AND (@FechaHasta IS NULL OR i.Fecha <= @FechaHasta)
    ORDER BY 
        CASE WHEN @OrdenPor = 'monto' AND LOWER(@OrdenDireccion) = 'asc' THEN i.Monto END ASC,
        CASE WHEN @OrdenPor = 'monto' AND LOWER(@OrdenDireccion) <> 'asc' THEN i.Monto END DESC,
        CASE WHEN @OrdenPor = 'id' AND LOWER(@OrdenDireccion) = 'asc' THEN i.Id END ASC,
        CASE WHEN @OrdenPor = 'id' AND LOWER(@OrdenDireccion) <> 'asc' THEN i.Id END DESC,
        CASE WHEN (@OrdenPor IS NULL OR @OrdenPor = '' OR @OrdenPor = 'fecha') AND LOWER(@OrdenDireccion) = 'asc' THEN i.Fecha END ASC,
        CASE WHEN (@OrdenPor IS NULL OR @OrdenPor = '' OR @OrdenPor = 'fecha') AND LOWER(@OrdenDireccion) <> 'asc' THEN i.Fecha END DESC,
        i.Id DESC
    OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
END;
GO

-- 3. INGRESOS DIARIOS: OBTENER TOTALES
CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_ObtenerTotales
    @FechaInicio DATETIME2,
    @FechaFin DATETIME2,
    @ProyectoId VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Totales Generales
    SELECT COUNT(*) AS CantidadRegistrosTotal, COALESCE(SUM(i.Monto), 0) AS TotalGeneral
    FROM dbo.IngresosDiarios i
    WHERE i.EsEliminado = 0 
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId);

    -- Totales del Día
    SELECT COUNT(*) AS CantidadRegistrosDia, COALESCE(SUM(i.Monto), 0) AS TotalDia
    FROM dbo.IngresosDiarios i
    WHERE i.EsEliminado = 0 
      AND i.Fecha >= @FechaInicio AND i.Fecha <= @FechaFin
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId);

    -- Desglose por Método de Pago
    SELECT i.MetodoPago, COUNT(*) AS Cantidad, COALESCE(SUM(i.Monto), 0) AS Monto
    FROM dbo.IngresosDiarios i
    WHERE i.EsEliminado = 0 
      AND i.Fecha >= @FechaInicio AND i.Fecha <= @FechaFin
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId)
    GROUP BY i.MetodoPago;
END;
GO

-- 4. INGRESOS DIARIOS: VERIFICAR OPERACION DUPLICADA
CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_ExisteOperacionDuplicada
    @MetodoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50),
    @FechaInicio DATETIME2,
    @FechaFin DATETIME2,
    @IgnorarId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP 1 1 
    FROM dbo.IngresosDiarios 
    WHERE EsEliminado = 0 
      AND LOWER(MetodoPago) = LOWER(@MetodoPago)
      AND LOWER(NumeroOperacion) = LOWER(@NumeroOperacion)
      AND Fecha >= @FechaInicio AND Fecha <= @FechaFin
      AND (@IgnorarId IS NULL OR Id <> @IgnorarId);
END;
GO

-- 5. DATABASE ADMIN: OBTENER ESTADÍSTICAS
CREATE OR ALTER PROCEDURE dbo.sp_Database_ObtenerEstadisticas
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Pagos' AND p.index_id IN (0,1)), 0) AS Pagos,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Egresos' AND p.index_id IN (0,1)), 0) AS Egresos,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'IngresosDiarios' AND p.index_id IN (0,1)), 0) AS IngresosDiarios,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Prestamos' AND p.index_id IN (0,1)), 0) AS Prestamos,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Cajas' AND p.index_id IN (0,1)), 0) AS Cajas,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Lotes' AND p.index_id IN (0,1)), 0) AS Lotes,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Manzanas' AND p.index_id IN (0,1)), 0) AS Manzanas,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Proyectos' AND p.index_id IN (0,1)), 0) AS Proyectos,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'ArchivosPlanos' AND p.index_id IN (0,1)), 0) AS ArchivosPlanos,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Clientes' AND p.index_id IN (0,1)), 0) AS Clientes,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'PlanillaComisiones' AND p.index_id IN (0,1)), 0) AS PlanillaComisiones,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'TramosComision' AND p.index_id IN (0,1)), 0) AS TramosComision,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Asesores' AND p.index_id IN (0,1)), 0) AS Asesores,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Usuarios' AND p.index_id IN (0,1)), 0) AS Usuarios,
        ISNULL((SELECT SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON t.object_id = p.object_id WHERE t.name = 'Empresa' AND p.index_id IN (0,1)), 0) AS Empresa;
END;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- 6. DATABASE ADMIN: LIMPIAR MÓDULO CONTROLADO
CREATE OR ALTER PROCEDURE dbo.sp_Database_LimpiarModulo
    @Modulo NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        IF LOWER(@Modulo) = 'tesoreria'
        BEGIN
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Egresos', 'U') IS NOT NULL DELETE FROM dbo.Egresos;
            IF OBJECT_ID('dbo.IngresosDiarios', 'U') IS NOT NULL DELETE FROM dbo.IngresosDiarios;
            IF OBJECT_ID('dbo.DetallePrestamos', 'U') IS NOT NULL DELETE FROM dbo.DetallePrestamos;
            IF OBJECT_ID('dbo.Prestamos', 'U') IS NOT NULL DELETE FROM dbo.Prestamos;
            IF OBJECT_ID('dbo.MovimientosCaja', 'U') IS NOT NULL DELETE FROM dbo.MovimientosCaja;
            IF OBJECT_ID('dbo.Cajas', 'U') IS NOT NULL DELETE FROM dbo.Cajas;
        END
        ELSE IF LOWER(@Modulo) = 'comisiones'
        BEGIN
            IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
            IF OBJECT_ID('dbo.TramosComision', 'U') IS NOT NULL DELETE FROM dbo.TramosComision;
        END
        ELSE IF LOWER(@Modulo) = 'lotes'
        BEGIN
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
        END
        ELSE IF LOWER(@Modulo) = 'manzanas'
        BEGIN
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Lotes', 'U') IS NOT NULL DELETE FROM dbo.Lotes;
            IF OBJECT_ID('dbo.Manzanas', 'U') IS NOT NULL DELETE FROM dbo.Manzanas;
        END
        ELSE IF LOWER(@Modulo) = 'clientes'
        BEGIN
            IF OBJECT_ID('dbo.Pagos', 'U') IS NOT NULL DELETE FROM dbo.Pagos;
            IF OBJECT_ID('dbo.Clientes', 'U') IS NOT NULL DELETE FROM dbo.Clientes;
        END
        ELSE IF LOWER(@Modulo) = 'asesores'
        BEGIN
            IF OBJECT_ID('dbo.PlanillaComisiones', 'U') IS NOT NULL DELETE FROM dbo.PlanillaComisiones;
            IF OBJECT_ID('dbo.Asesores', 'U') IS NOT NULL DELETE FROM dbo.Asesores;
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

-- 7. DATABASE ADMIN: LIMPIAR TABLAS PRINCIPALES
CREATE OR ALTER PROCEDURE dbo.sp_Database_LimpiarTablasPrincipales
    @IncluirProyectos BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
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

        IF @IncluirProyectos = 1
        BEGIN
            IF OBJECT_ID('dbo.Proyectos', 'U') IS NOT NULL DELETE FROM dbo.Proyectos;
        END

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

-- 8. HEALTH CHECK
CREATE OR ALTER PROCEDURE dbo.sp_Database_HealthCheck
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 1 AS HealthStatus;
END;
GO

-- 9. ENSURE SYSTEM TABLES
CREATE OR ALTER PROCEDURE dbo.sp_System_EnsureTables
AS
BEGIN
    SET NOCOUNT ON;
    IF OBJECT_ID(N'dbo.AuditoriaFinanciera', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.AuditoriaFinanciera (
            Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
            Entidad NVARCHAR(50) NOT NULL,
            EntidadId NVARCHAR(50) NOT NULL,
            Accion NVARCHAR(50) NOT NULL,
            Usuario NVARCHAR(150) NOT NULL,
            Rol NVARCHAR(50) NOT NULL,
            IpAddress NVARCHAR(50) NULL,
            ValoresAntesJson NVARCHAR(MAX) NULL,
            ValoresDespuesJson NVARCHAR(MAX) NULL,
            Fecha DATETIME2 NOT NULL DEFAULT GETUTCDATE()
        );
        CREATE INDEX IX_AuditoriaFinanciera_Entidad ON dbo.AuditoriaFinanciera(Entidad, EntidadId);
        CREATE INDEX IX_AuditoriaFinanciera_Fecha ON dbo.AuditoriaFinanciera(Fecha);
    END;

    IF OBJECT_ID(N'dbo.RefreshTokens', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.RefreshTokens (
            Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
            Token NVARCHAR(255) NOT NULL UNIQUE,
            UserId NVARCHAR(50) NOT NULL,
            Email NVARCHAR(150) NOT NULL,
            Rol NVARCHAR(50) NOT NULL,
            ExpiresAtUtc DATETIME2 NOT NULL,
            CreatedAtUtc DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
            CreatedByIp NVARCHAR(50) NULL,
            RevokedAtUtc DATETIME2 NULL,
            ReplacedByToken NVARCHAR(255) NULL
        );
        CREATE INDEX IX_RefreshTokens_Token ON dbo.RefreshTokens(Token);
        CREATE INDEX IX_RefreshTokens_UserId ON dbo.RefreshTokens(UserId);
    END;

    IF OBJECT_ID(N'dbo.IngresosDiarios', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.IngresosDiarios (
            Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
            Fecha DATETIME2 NOT NULL,
            Descripcion NVARCHAR(250) NOT NULL,
            Monto DECIMAL(18,2) NOT NULL,
            MetodoPago NVARCHAR(50) NOT NULL DEFAULT 'Efectivo',
            ProyectoId VARCHAR(20) NULL,
            ManzanaId VARCHAR(20) NULL,
            LoteId VARCHAR(20) NULL,
            ClienteId VARCHAR(20) NULL,
            NumeroOperacion NVARCHAR(50) NULL,
            UsuarioRegistro NVARCHAR(100) NOT NULL DEFAULT 'Sistema',
            FechaCreacion DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
            EsEliminado BIT NOT NULL DEFAULT 0,
            FechaEliminacion DATETIME2 NULL,
            UsuarioEliminacion NVARCHAR(100) NULL,
            MotivoEliminacion NVARCHAR(250) NULL,
            CONSTRAINT CK_IngresosDiarios_Monto CHECK (Monto > 0)
        );
        CREATE INDEX IX_IngresosDiarios_Fecha ON dbo.IngresosDiarios(Fecha) WHERE EsEliminado = 0;
        CREATE INDEX IX_IngresosDiarios_Proyecto ON dbo.IngresosDiarios(ProyectoId) WHERE EsEliminado = 0;
        CREATE INDEX IX_IngresosDiarios_Cliente ON dbo.IngresosDiarios(ClienteId) WHERE EsEliminado = 0;
        CREATE INDEX IX_IngresosDiarios_Operacion ON dbo.IngresosDiarios(MetodoPago, NumeroOperacion, Fecha) WHERE EsEliminado = 0 AND NumeroOperacion IS NOT NULL;
    END;
END;
GO
