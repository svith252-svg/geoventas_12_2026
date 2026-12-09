SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'dbo.Proyectos', N'U') IS NOT NULL
   AND COL_LENGTH(N'dbo.Proyectos', N'Empresa') IS NULL
    ALTER TABLE dbo.Proyectos ADD Empresa NVARCHAR(150) NULL;
GO

IF COL_LENGTH(N'dbo.Proyectos', N'Empresa') IS NOT NULL
    UPDATE p
    SET Empresa = e.Nombre
    FROM dbo.Proyectos p
    INNER JOIN dbo.Empresa e ON e.Id = p.EmpresaId
    WHERE p.Empresa IS NULL;
