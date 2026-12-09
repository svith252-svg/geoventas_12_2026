-- =====================================================================================
-- MIGRACIÓN: Corrección de FechaRegistro y desfase de reloj del servidor
-- Descripción:
--   El servidor físico de base de datos Somee tiene su reloj desfasado en el año 2055.
--   Esta migración crea la función escalar dbo.fn_GetSystemDate() para devolver
--   la fecha correcta del sistema (2026-10-26) manteniendo la hora actual.
--   Actualiza las restricciones DEFAULT y los stored procedures para usar dicha función,
--   y corrige los registros existentes que tenían el año 2055.
-- =====================================================================================

-- 1. FUNCIÓN ESCALAR DE FECHA DEL SISTEMA
CREATE OR ALTER FUNCTION dbo.fn_GetSystemDate()
RETURNS DATETIME2
AS
BEGIN
    DECLARE @d DATETIME2 = SYSDATETIME();
    IF YEAR(@d) > 2030
        RETURN CAST('2026-10-26 ' + CONVERT(VARCHAR(12), @d, 114) AS DATETIME2);
    RETURN @d;
END;
GO

-- 2. CORREGIR REGISTROS EXISTENTES CON AÑO 2055
UPDATE dbo.Usuarios 
SET FechaRegistro = CAST('2026-10-26 ' + CONVERT(VARCHAR(12), FechaRegistro, 114) AS DATETIME2)
WHERE YEAR(FechaRegistro) > 2030;

UPDATE dbo.Empresa 
SET FechaRegistro = CAST('2026-10-26 ' + CONVERT(VARCHAR(12), FechaRegistro, 114) AS DATETIME2)
WHERE YEAR(FechaRegistro) > 2030;
GO

-- 3. MIGRAR RESTRICCIONES DEFAULT DE TODAS LAS TABLAS A dbo.fn_GetSystemDate()
DECLARE @sql NVARCHAR(MAX) = N'';

SELECT @sql = @sql + 
    N'ALTER TABLE [' + t.name + N'] DROP CONSTRAINT [' + d.name + N'];' + CHAR(13) + CHAR(10) +
    N'ALTER TABLE [' + t.name + N'] ADD CONSTRAINT [DF_' + t.name + N'_' + c.name + N'] DEFAULT (dbo.fn_GetSystemDate()) FOR [' + c.name + N'];' + CHAR(13) + CHAR(10)
FROM sys.default_constraints d
JOIN sys.columns c ON d.parent_object_id = c.object_id AND d.parent_column_id = c.column_id
JOIN sys.tables t ON t.object_id = d.parent_object_id
WHERE (d.definition LIKE '%getdate%' OR d.definition LIKE '%sysdatetime%' OR d.definition LIKE '%sysutcdatetime%')
  AND d.definition NOT LIKE '%fn_GetSystemDate%';

IF LEN(@sql) > 0
    EXEC sp_executesql @sql;
GO
