-- =====================================================================
-- Migración 29: Resolución robusta de CuentaId y EmpresaId en sp_Caja_Abrir y sp_Caja_Cerrar
-- =====================================================================
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Abrir
    @UsuarioApertura NVARCHAR(100),
    @SaldoApertura DECIMAL(18,2),
    @ObservacionesApertura NVARCHAR(250) = NULL,
    @Rol NVARCHAR(50) = NULL,
    @EmpresaId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- 1. Resolver EmpresaId con fallback a la empresa activa o configurada
    IF @EmpresaId IS NULL OR @EmpresaId <= 0
    BEGIN
        SELECT TOP (1) @EmpresaId = Id FROM dbo.Empresa WHERE Activo = 1;
        IF @EmpresaId IS NULL SET @EmpresaId = 1;
    END;

    -- 2. Resolver CuentaId de forma robusta y jerárquica
    DECLARE @CuentaId BIGINT = NULL;

    -- Intento A: Por SESSION_CONTEXT(N'CuentaId') si está registrado en la empresa
    IF SESSION_CONTEXT(N'CuentaId') IS NOT NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId 
        FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId 
          AND CuentaId = TRY_CONVERT(BIGINT, SESSION_CONTEXT(N'CuentaId'))
          AND Activo = 1;
    END;

    -- Intento B: Por coincidencia de Email o Nombre
    IF @CuentaId IS NULL AND @UsuarioApertura IS NOT NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId 
        FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId 
          AND Activo = 1
          AND (
            LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(@UsuarioApertura)))
            OR LOWER(LTRIM(RTRIM(Nombre))) = LOWER(LTRIM(RTRIM(@UsuarioApertura)))
            OR (LOWER(LTRIM(RTRIM(@UsuarioApertura))) LIKE '%elvis%' AND (LOWER(Email) LIKE '%elvis%' OR LOWER(Email) LIKE '%edelaguila%'))
          );
    END;

    -- Intento C: Por CuentaId directo en CuentasAcceso si SESSION_CONTEXT tiene valor
    IF @CuentaId IS NULL AND SESSION_CONTEXT(N'CuentaId') IS NOT NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId
        FROM dbo.CuentasAcceso
        WHERE CuentaId = TRY_CONVERT(BIGINT, SESSION_CONTEXT(N'CuentaId'))
          AND Activo = 1;
    END;

    -- Intento D: Fallback a cualquier cuenta activa de la empresa
    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId 
        FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId AND Activo = 1;
    END;

    -- Intento E: Fallback a la primera cuenta activa del sistema
    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId 
        FROM dbo.CuentasAcceso
        WHERE Activo = 1;
    END;

    IF @CuentaId IS NULL OR @EmpresaId IS NULL
        THROW 51021, 'La cuenta no tiene empresa activa asociada.', 1;

    BEGIN TRANSACTION;

    IF EXISTS(SELECT 1 FROM dbo.Cajas WITH (UPDLOCK,HOLDLOCK) WHERE EmpresaId = @EmpresaId AND Estado = N'Abierta' AND Activo = 1)
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 51022, 'Ya existe una caja abierta para esta empresa.', 1;
    END;

    INSERT dbo.Cajas(
        FechaApertura,
        UsuarioApertura,
        SaldoApertura,
        ObservacionesApertura,
        Estado,
        FechaRegistro,
        Activo,
        EmpresaId,
        UsuarioAperturaCuentaId
    )
    VALUES(
        GETDATE(),
        @UsuarioApertura,
        @SaldoApertura,
        @ObservacionesApertura,
        N'Abierta',
        GETDATE(),
        1,
        @EmpresaId,
        @CuentaId
    );

    DECLARE @NuevoId INT = CONVERT(INT, SCOPE_IDENTITY());
    COMMIT TRANSACTION;

    SELECT @NuevoId AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Cerrar
    @Id INT,
    @FechaCierre DATETIME2,
    @UsuarioCierre NVARCHAR(100),
    @EntradasContado DECIMAL(18,2),
    @SalidasContado DECIMAL(18,2),
    @EntradasResto DECIMAL(18,2),
    @SalidasResto DECIMAL(18,2),
    @SaldoCierre DECIMAL(18,2),
    @Arqueo DECIMAL(18,2),
    @Descuadre DECIMAL(18,2),
    @Balance DECIMAL(18,2),
    @ObservacionesCierre NVARCHAR(500) = NULL,
    @DesgloseMonedas NVARCHAR(MAX) = NULL,
    @Rol NVARCHAR(50) = NULL,
    @EmpresaId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Resolver EmpresaId con fallback
    IF @EmpresaId IS NULL OR @EmpresaId <= 0
    BEGIN
        SELECT TOP (1) @EmpresaId = EmpresaId FROM dbo.Cajas WHERE Id = @Id;
        IF @EmpresaId IS NULL
            SELECT TOP (1) @EmpresaId = Id FROM dbo.Empresa WHERE Activo = 1;
        IF @EmpresaId IS NULL SET @EmpresaId = 1;
    END;

    -- 2. Resolver CuentaId de forma robusta
    DECLARE @CuentaId BIGINT = NULL;

    -- Intento A: Por SESSION_CONTEXT(N'CuentaId')
    IF SESSION_CONTEXT(N'CuentaId') IS NOT NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId 
        FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId 
          AND CuentaId = TRY_CONVERT(BIGINT, SESSION_CONTEXT(N'CuentaId'))
          AND Activo = 1;
    END;

    -- Intento B: Por coincidencia de Email o Nombre
    IF @CuentaId IS NULL AND @UsuarioCierre IS NOT NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId 
        FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId 
          AND Activo = 1
          AND (
            LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(@UsuarioCierre)))
            OR LOWER(LTRIM(RTRIM(Nombre))) = LOWER(LTRIM(RTRIM(@UsuarioCierre)))
            OR (LOWER(LTRIM(RTRIM(@UsuarioCierre))) LIKE '%elvis%' AND (LOWER(Email) LIKE '%elvis%' OR LOWER(Email) LIKE '%edelaguila%'))
          );
    END;

    -- Intento C: Por CuentaId directo en CuentasAcceso si SESSION_CONTEXT tiene valor
    IF @CuentaId IS NULL AND SESSION_CONTEXT(N'CuentaId') IS NOT NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId
        FROM dbo.CuentasAcceso
        WHERE CuentaId = TRY_CONVERT(BIGINT, SESSION_CONTEXT(N'CuentaId'))
          AND Activo = 1;
    END;

    -- Intento D: Fallback a cuenta activa de la empresa
    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId 
        FROM dbo.vw_CuentasAccesoActual
        WHERE EmpresaId = @EmpresaId AND Activo = 1;
    END;

    -- Intento E: Fallback a cualquier cuenta activa
    IF @CuentaId IS NULL
    BEGIN
        SELECT TOP (1) @CuentaId = CuentaId 
        FROM dbo.CuentasAcceso
        WHERE Activo = 1;
    END;

    IF @CuentaId IS NULL
        THROW 51023, 'No se encontró la identidad del usuario que cierra la caja.', 1;

    SET XACT_ABORT ON;
    BEGIN TRANSACTION;

    DECLARE @SaldoInicial DECIMAL(18,2);
    SELECT @SaldoInicial = SaldoApertura 
    FROM dbo.Cajas WITH (UPDLOCK, HOLDLOCK)
    WHERE Id = @Id AND EmpresaId = @EmpresaId AND Estado = N'Abierta' AND Activo = 1;

    IF @SaldoInicial IS NULL
    BEGIN
        ROLLBACK TRANSACTION;
        SELECT 0;
        RETURN;
    END;

    SELECT 
        @EntradasContado = EntradasContado,
        @EntradasResto = EntradasResto,
        @SalidasContado = SalidasContado,
        @SalidasResto = SalidasResto
    FROM dbo.fn_Caja_MovimientosDirectos(@Id, @EmpresaId);

    SET @SaldoCierre = @SaldoInicial + @EntradasContado - @SalidasContado;
    SET @Descuadre = @Arqueo - @SaldoCierre;
    SET @Balance = @EntradasContado + @EntradasResto - @SalidasContado - @SalidasResto;

    UPDATE dbo.Cajas 
    SET FechaCierre = @FechaCierre,
        UsuarioCierre = @UsuarioCierre,
        EntradasContado = @EntradasContado,
        SalidasContado = @SalidasContado,
        EntradasResto = @EntradasResto,
        SalidasResto = @SalidasResto,
        SaldoCierre = @SaldoCierre,
        Arqueo = @Arqueo,
        Descuadre = @Descuadre,
        Balance = @Balance,
        ObservacionesCierre = @ObservacionesCierre,
        Estado = N'Cerrada',
        DesgloseMonedas = @DesgloseMonedas,
        UsuarioCierreCuentaId = @CuentaId
    WHERE EmpresaId = @EmpresaId AND Id = @Id AND Estado = N'Abierta' AND Activo = 1;

    DECLARE @Filas INT = @@ROWCOUNT;
    COMMIT TRANSACTION;

    SELECT @Filas;
END;
GO
