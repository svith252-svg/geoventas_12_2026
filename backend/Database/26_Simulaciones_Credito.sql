SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.SimulacionesCredito','U') IS NULL
BEGIN
    CREATE TABLE dbo.SimulacionesCredito(
        Id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_SimulacionesCredito PRIMARY KEY,
        EmpresaId INT NOT NULL,
        Codigo NVARCHAR(50) NOT NULL,
        ProyectoId VARCHAR(20) NULL,
        ProyectoTitulo NVARCHAR(150) NULL,
        AsesorId VARCHAR(20) NULL,
        AsesorNombre NVARCHAR(150) NULL,
        LoteId VARCHAR(20) NULL,
        Manzana NVARCHAR(100) NULL,
        LoteNumero NVARCHAR(50) NULL,
        ClienteNombre NVARCHAR(150) NULL,
        ClienteDocumento NVARCHAR(50) NULL,
        PrecioLote DECIMAL(18,2) NOT NULL,
        CuotaInicial DECIMAL(18,2) NOT NULL,
        SaldoFinanciar DECIMAL(18,2) NOT NULL,
        TasaInteresAnual DECIMAL(9,4) NOT NULL,
        FechaPagoCuota NVARCHAR(50) NULL,
        NumeroMeses INT NOT NULL,
        FrecuenciaPago NVARCHAR(30) NOT NULL,
        CuotaPeriodica DECIMAL(18,2) NOT NULL,
        TotalCuotas INT NOT NULL,
        TotalIntereses DECIMAL(18,2) NOT NULL,
        TotalAmortizacion DECIMAL(18,2) NOT NULL,
        TotalPagar DECIMAL(18,2) NOT NULL,
        CronogramaJson NVARCHAR(MAX) NULL,
        Observaciones NVARCHAR(MAX) NULL,
        UsuarioCreacion NVARCHAR(150) NULL,
        FechaCreacion DATETIME2 NOT NULL CONSTRAINT DF_Simulaciones_Fecha DEFAULT SYSUTCDATETIME(),
        Activo BIT NOT NULL CONSTRAINT DF_Simulaciones_Activo DEFAULT 1,
        CONSTRAINT UQ_Simulaciones_EmpresaCodigo UNIQUE(EmpresaId,Codigo),
        CONSTRAINT FK_Simulaciones_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id),
        CONSTRAINT FK_Simulaciones_ProyectoEmpresa FOREIGN KEY(ProyectoId,EmpresaId) REFERENCES dbo.Proyectos(Id,EmpresaId),
        CONSTRAINT FK_Simulaciones_AsesorEmpresa FOREIGN KEY(AsesorId,EmpresaId) REFERENCES dbo.Asesores(Id,EmpresaId),
        CONSTRAINT FK_Simulaciones_Lote FOREIGN KEY(LoteId) REFERENCES dbo.Lotes(Id),
        CONSTRAINT CK_Simulaciones_Montos CHECK(PrecioLote>0 AND CuotaInicial>=0 AND SaldoFinanciar>=0 AND CuotaInicial<=PrecioLote AND ABS(PrecioLote-CuotaInicial-SaldoFinanciar)<=0.01),
        CONSTRAINT CK_Simulaciones_Plazo CHECK(NumeroMeses>0 AND TotalCuotas>0 AND TasaInteresAnual>=0),
        CONSTRAINT CK_Simulaciones_Cronograma CHECK(CronogramaJson IS NULL OR ISJSON(CronogramaJson)=1)
    );
    CREATE INDEX IX_Simulaciones_EmpresaFecha ON dbo.SimulacionesCredito(EmpresaId,FechaCreacion) WHERE Activo=1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Simulacion_Guardar
    @Codigo NVARCHAR(50)=NULL,@ProyectoId VARCHAR(20)=NULL,@ProyectoTitulo NVARCHAR(150)=NULL,
    @AsesorId VARCHAR(20)=NULL,@AsesorNombre NVARCHAR(150)=NULL,@LoteId VARCHAR(20)=NULL,
    @Manzana NVARCHAR(100)=NULL,@LoteNumero NVARCHAR(50)=NULL,@ClienteNombre NVARCHAR(150)=NULL,@ClienteDocumento NVARCHAR(50)=NULL,
    @PrecioLote DECIMAL(18,2),@CuotaInicial DECIMAL(18,2),@SaldoFinanciar DECIMAL(18,2),@TasaInteresAnual DECIMAL(9,4),
    @FechaPagoCuota NVARCHAR(50)=NULL,@NumeroMeses INT,@FrecuenciaPago NVARCHAR(30),@CuotaPeriodica DECIMAL(18,2),
    @TotalCuotas INT,@TotalIntereses DECIMAL(18,2),@TotalAmortizacion DECIMAL(18,2),@TotalPagar DECIMAL(18,2),
    @CronogramaJson NVARCHAR(MAX)=NULL,@Observaciones NVARCHAR(MAX)=NULL,@UsuarioCreacion NVARCHAR(150)=NULL,
    @EmpresaId INT=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0
        SET @EmpresaId = dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL OR @EmpresaId <= 0
        SET @EmpresaId = 1;

    IF @LoteId IS NOT NULL AND NOT EXISTS(
        SELECT 1 FROM dbo.Lotes l 
        WHERE l.Id=@LoteId AND (@ProyectoId IS NULL OR l.ProyectoId=@ProyectoId)
    )
    BEGIN
        IF NOT EXISTS(SELECT 1 FROM dbo.Lotes WHERE Id=@LoteId)
            THROW 51120, 'El lote indicado no existe.', 1;
    END

    SET @Codigo=COALESCE(NULLIF(LTRIM(RTRIM(@Codigo)),N''),N'SIM-'+CONVERT(NVARCHAR(32),REPLACE(CONVERT(NVARCHAR(36),NEWID()),N'-',N'')));
    
    INSERT dbo.SimulacionesCredito(
        EmpresaId,Codigo,ProyectoId,ProyectoTitulo,AsesorId,AsesorNombre,LoteId,Manzana,LoteNumero,
        ClienteNombre,ClienteDocumento,PrecioLote,CuotaInicial,SaldoFinanciar,TasaInteresAnual,FechaPagoCuota,
        NumeroMeses,FrecuenciaPago,CuotaPeriodica,TotalCuotas,TotalIntereses,TotalAmortizacion,TotalPagar,
        CronogramaJson,Observaciones,UsuarioCreacion
    )
    VALUES(
        @EmpresaId,@Codigo,@ProyectoId,@ProyectoTitulo,@AsesorId,@AsesorNombre,@LoteId,@Manzana,@LoteNumero,
        @ClienteNombre,@ClienteDocumento,@PrecioLote,@CuotaInicial,@SaldoFinanciar,@TasaInteresAnual,@FechaPagoCuota,
        @NumeroMeses,@FrecuenciaPago,@CuotaPeriodica,@TotalCuotas,@TotalIntereses,@TotalAmortizacion,@TotalPagar,
        @CronogramaJson,@Observaciones,@UsuarioCreacion
    );
    
    SELECT CONVERT(INT,SCOPE_IDENTITY()) Id, @Codigo Codigo;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Simulacion_Listar
    @ProyectoId VARCHAR(20)=NULL,@AsesorId VARCHAR(20)=NULL,@Manzana NVARCHAR(100)=NULL,@LoteNumero NVARCHAR(50)=NULL,
    @EmpresaId INT=NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId <= 0
        SET @EmpresaId = dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL OR @EmpresaId <= 0
        SET @EmpresaId = 1;

    SELECT *, CASE WHEN NULLIF(CronogramaJson,N'') IS NULL THEN 0 ELSE 1 END TieneCronograma 
    FROM dbo.SimulacionesCredito
    WHERE (EmpresaId = @EmpresaId OR @EmpresaId IS NULL OR EmpresaId = 1) 
      AND Activo = 1
      AND (NULLIF(@ProyectoId,'') IS NULL OR ProyectoId=@ProyectoId)
      AND (NULLIF(@AsesorId,'') IS NULL OR AsesorId=@AsesorId)
      AND (NULLIF(@Manzana,N'') IS NULL OR Manzana=@Manzana)
      AND (NULLIF(@LoteNumero,N'') IS NULL OR LoteNumero=@LoteNumero)
    ORDER BY FechaCreacion DESC, Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Simulacion_ObtenerPorId 
    @Id INT,
    @EmpresaId INT=NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT * FROM dbo.SimulacionesCredito 
    WHERE Id = @Id AND Activo = 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Simulacion_Eliminar 
    @Id INT,
    @EmpresaId INT=NULL
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.SimulacionesCredito SET Activo = 0 WHERE Id = @Id;
END;
GO
