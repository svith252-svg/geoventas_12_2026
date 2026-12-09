-- Pagos de préstamos y resúmenes calculados desde su tabla de detalle.
SET XACT_ABORT ON;

IF OBJECT_ID(N'dbo.PrestamoPagos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PrestamoPagos (
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_PrestamoPagos PRIMARY KEY,
        PrestamoId INT NOT NULL,
        NumeroPago INT NOT NULL,
        Fecha DATETIME2 NOT NULL,
        Monto DECIMAL(18,2) NOT NULL,
        MetodoPago NVARCHAR(50) NOT NULL,
        NumeroOperacion NVARCHAR(50) NULL,
        Observaciones NVARCHAR(250) NULL,
        FechaRegistro DATETIME2 NOT NULL CONSTRAINT DF_PrestamoPagos_FechaRegistro DEFAULT GETDATE(),
        Activo BIT NOT NULL CONSTRAINT DF_PrestamoPagos_Activo DEFAULT 1,
        CONSTRAINT FK_PrestamoPagos_Prestamos FOREIGN KEY (PrestamoId) REFERENCES dbo.Prestamos(Id),
        CONSTRAINT UQ_PrestamoPagos_Numero UNIQUE (PrestamoId, NumeroPago),
        CONSTRAINT CK_PrestamoPagos_Monto CHECK (Monto > 0)
    );
END
ELSE
BEGIN
    IF COL_LENGTH('dbo.PrestamoPagos', 'NumeroPago') IS NULL
        ALTER TABLE dbo.PrestamoPagos ADD NumeroPago INT NOT NULL CONSTRAINT DF_PrestamoPagos_NumeroPago DEFAULT 1;
END;
GO

IF COL_LENGTH('dbo.Prestamos', 'Cancelado') IS NULL
    ALTER TABLE dbo.Prestamos ADD Cancelado BIT NULL;
IF COL_LENGTH('dbo.Prestamos', 'FechaCancelacion') IS NULL
    ALTER TABLE dbo.Prestamos ADD FechaCancelacion DATETIME2 NULL;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PrestamoPago_ListarPorPrestamoId
    @PrestamoId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, PrestamoId, NumeroPago, Fecha, Monto, MetodoPago,
           NumeroOperacion, Observaciones, FechaRegistro, Activo
    FROM dbo.PrestamoPagos
    WHERE PrestamoId = @PrestamoId AND Activo = 1
    ORDER BY NumeroPago, Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PrestamoPago_Insertar
    @PrestamoId INT,
    @Fecha DATETIME2,
    @Monto DECIMAL(18,2),
    @MetodoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50) = NULL,
    @Observaciones NVARCHAR(250) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Monto <= 0 THROW 51010, 'El pago debe ser mayor a cero.', 1;

    DECLARE @NuevoId INT;
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.Prestamos WITH (UPDLOCK, HOLDLOCK) WHERE Id = @PrestamoId AND Activo = 1)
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
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.PrestamoPagos SET Activo = 0 WHERE Id = @Id AND Activo = 1;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_ToggleCancelado
    @Id INT,
    @Cancelado BIT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Prestamos
    SET Cancelado = @Cancelado,
        FechaCancelacion = CASE WHEN @Cancelado = 1 THEN COALESCE(FechaCancelacion, SYSUTCDATETIME()) ELSE NULL END
    WHERE Id = @Id AND Activo = 1;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Listar
AS
BEGIN
    SET NOCOUNT ON;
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
    WHERE p.Activo=1 ORDER BY p.Fecha DESC,p.Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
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
    WHERE p.Id=@Id AND p.Activo=1;
END;
GO
