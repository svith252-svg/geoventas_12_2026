-- La importacion CAD escribe proyectos directamente y comparte la empresa de sesion.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF NOT EXISTS(SELECT 1 FROM sys.default_constraints WHERE parent_object_id=OBJECT_ID('dbo.Proyectos') AND parent_column_id=COLUMNPROPERTY(OBJECT_ID('dbo.Proyectos'),'EmpresaId','ColumnId'))
    ALTER TABLE dbo.Proyectos ADD CONSTRAINT DF_Proyectos_Empresa DEFAULT(dbo.fn_EmpresaActual()) FOR EmpresaId;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Dashboard_Resumen AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    SELECT
      (SELECT COUNT(*) FROM dbo.Proyectos WHERE EmpresaId=@EmpresaId AND Activo=1) TotalProyectos,
      (SELECT COUNT(*) FROM dbo.Lotes l JOIN dbo.Proyectos p ON p.Id=l.ProyectoId WHERE p.EmpresaId=@EmpresaId) TotalLotes,
      (SELECT COUNT(*) FROM dbo.Lotes l JOIN dbo.Proyectos p ON p.Id=l.ProyectoId WHERE p.EmpresaId=@EmpresaId AND l.Estado=N'Disponible') LotesDisponibles,
      (SELECT COUNT(*) FROM dbo.Lotes l JOIN dbo.Proyectos p ON p.Id=l.ProyectoId WHERE p.EmpresaId=@EmpresaId AND l.Estado=N'Reservado') LotesReservados,
      (SELECT COUNT(*) FROM dbo.Lotes l JOIN dbo.Proyectos p ON p.Id=l.ProyectoId WHERE p.EmpresaId=@EmpresaId AND l.Estado=N'Vendido') LotesVendidos,
      (SELECT COUNT(*) FROM dbo.Clientes WHERE EmpresaId=@EmpresaId) TotalClientes,
      (SELECT COALESCE(SUM(Monto),0) FROM dbo.Pagos WHERE EmpresaId=@EmpresaId AND Activo=1) TotalRecaudado;
END;
GO
