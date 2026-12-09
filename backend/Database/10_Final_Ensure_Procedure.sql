-- ============================================================================
-- SCRIPT: 10_Final_Ensure_Procedure.sql
-- OBJETIVO: SP centralizado para asegurar todas las tablas del sistema
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_System_EnsureTables
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Auditoria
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

    -- 2. RefreshTokens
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

    -- 3. IngresosDiarios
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

    -- 4. Cajas
    IF OBJECT_ID(N'dbo.Cajas', N'U') IS NOT NULL
    BEGIN
        IF COL_LENGTH('dbo.Cajas', 'Activo') IS NULL
        BEGIN
            ALTER TABLE dbo.Cajas ADD Activo BIT NOT NULL CONSTRAINT DF_Cajas_Activo DEFAULT 1;
        END;
    END;

    -- 5. Pagos y PagoClientes
    IF OBJECT_ID(N'dbo.Pagos', N'U') IS NOT NULL
    BEGIN
        IF COL_LENGTH('dbo.Pagos', 'ClientesIds') IS NULL
        BEGIN
            ALTER TABLE dbo.Pagos ADD ClientesIds NVARCHAR(500) NULL;
            ALTER TABLE dbo.Pagos ADD ClientesNombres NVARCHAR(500) NULL;
            ALTER TABLE dbo.Pagos ADD AsesorId VARCHAR(50) NULL;
            ALTER TABLE dbo.Pagos ADD AsesorNombre NVARCHAR(150) NULL;
            ALTER TABLE dbo.Pagos ADD ProyectoId VARCHAR(20) NULL;
            ALTER TABLE dbo.Pagos ADD ProyectoNombre NVARCHAR(150) NULL;
            ALTER TABLE dbo.Pagos ADD ManzanaNombre NVARCHAR(50) NULL;
        END;
    END;

    IF OBJECT_ID(N'dbo.PagoClientes', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.PagoClientes (
            PagoId VARCHAR(20) NOT NULL,
            ClienteId VARCHAR(20) NOT NULL,
            EsPrincipal BIT NOT NULL DEFAULT 1,
            FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
            PRIMARY KEY (PagoId, ClienteId)
        );
    END;

    -- 6. Garantizar columna EmpresaId en todas las tablas del sistema
    DECLARE @tbl NVARCHAR(100);
    DECLARE curTablas CURSOR LOCAL FAST_FORWARD FOR
        SELECT TABLE_NAME 
        FROM INFORMATION_SCHEMA.TABLES 
        WHERE TABLE_TYPE = 'BASE TABLE' 
          AND TABLE_NAME <> 'Empresa';

    OPEN curTablas;
    FETCH NEXT FROM curTablas INTO @tbl;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = @tbl AND COLUMN_NAME = 'EmpresaId'
        )
        BEGIN
            DECLARE @sql NVARCHAR(MAX) = N'ALTER TABLE dbo.[' + @tbl + N'] ADD EmpresaId INT NULL; '
                                       + N'EXEC(N''UPDATE dbo.[' + @tbl + N'] SET EmpresaId = 1 WHERE EmpresaId IS NULL;'');';
            EXEC sp_executesql @sql;
        END;

        IF NOT EXISTS (
            SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = @tbl AND COLUMN_NAME = 'Empresa'
        )
        BEGIN
            DECLARE @sqlEmp NVARCHAR(MAX) = N'ALTER TABLE dbo.[' + @tbl + N'] ADD Empresa NVARCHAR(150) NULL; '
                                          + N'EXEC(N''UPDATE dbo.[' + @tbl + N'] SET Empresa = ''''GeoVentas Inmobiliaria S.A.C.'''' WHERE Empresa IS NULL;'');';
            EXEC sp_executesql @sqlEmp;
        END;

        DECLARE @fkName NVARCHAR(150) = N'FK_' + @tbl + N'_Empresa';
        IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = @fkName)
        BEGIN
            DECLARE @sqlFk NVARCHAR(MAX) = N'ALTER TABLE dbo.[' + @tbl + N'] WITH CHECK ADD CONSTRAINT [' + @fkName + N'] FOREIGN KEY (EmpresaId) REFERENCES dbo.Empresa(Id);';
            BEGIN TRY
                EXEC sp_executesql @sqlFk;
            END TRY
            BEGIN CATCH
                -- ignore if constraint cannot be added due to existing data
            END CATCH
        END;

        FETCH NEXT FROM curTablas INTO @tbl;
    END;

    CLOSE curTablas;
    DEALLOCATE curTablas;
END;
GO
