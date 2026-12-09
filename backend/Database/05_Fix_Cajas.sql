IF OBJECT_ID(N'dbo.Cajas', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'dbo.Cajas', N'Activo') IS NULL
    BEGIN
        ALTER TABLE dbo.Cajas ADD Activo BIT NOT NULL DEFAULT 1;
    END;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ListarHistorial
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo
    FROM dbo.Cajas
    WHERE Activo = 1
    ORDER BY Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo
    FROM dbo.Cajas
    WHERE Id = @Id AND Activo = 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerAbierta
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP 1 Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo
    FROM dbo.Cajas
    WHERE Estado = 'Abierta' AND Activo = 1
    ORDER BY Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Abrir
    @UsuarioApertura NVARCHAR(100),
    @SaldoApertura DECIMAL(18,2),
    @ObservacionesApertura NVARCHAR(250) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Cajas 
        (FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura, Estado, FechaRegistro, Activo)
    VALUES 
        (GETDATE(), @UsuarioApertura, @SaldoApertura, @ObservacionesApertura, 'Abierta', GETDATE(), 1);

    SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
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
    @DesgloseMonedas NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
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
        Estado = 'Cerrada',
        DesgloseMonedas = @DesgloseMonedas
    WHERE Id = @Id AND Estado = 'Abierta' AND Activo = 1;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Cajas SET Activo = 0 WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO
