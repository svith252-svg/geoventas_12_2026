SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.PrestamoPagos', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.PrestamoPagos', 'NumeroPago') IS NULL
    ALTER TABLE dbo.PrestamoPagos
        ADD NumeroPago INT NOT NULL CONSTRAINT DF_PrestamoPagos_NumeroPago DEFAULT 1;

IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Proyectos') AND name='IX_Proyectos_EmpresaId')
    DROP INDEX IX_Proyectos_EmpresaId ON dbo.Proyectos;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Cajas') AND name='IX_Cajas_EmpresaId')
    DROP INDEX IX_Cajas_EmpresaId ON dbo.Cajas;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Pagos') AND name='IX_Pagos_EmpresaId')
    DROP INDEX IX_Pagos_EmpresaId ON dbo.Pagos;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.IngresosDiarios') AND name='IX_IngresosDiarios_EmpresaId')
    DROP INDEX IX_IngresosDiarios_EmpresaId ON dbo.IngresosDiarios;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Egresos') AND name='IX_Egresos_EmpresaId')
    DROP INDEX IX_Egresos_EmpresaId ON dbo.Egresos;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Prestamos') AND name='IX_Prestamos_EmpresaId')
    DROP INDEX IX_Prestamos_EmpresaId ON dbo.Prestamos;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.PrestamoPagos') AND name='IX_PrestamoPagos_EmpresaId')
    DROP INDEX IX_PrestamoPagos_EmpresaId ON dbo.PrestamoPagos;
