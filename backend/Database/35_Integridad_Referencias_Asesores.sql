SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF EXISTS (SELECT 1 FROM dbo.Clientes WHERE LEN(AsesorId) > 20)
    THROW 51002, 'Clientes.AsesorId contiene valores mayores a 20 caracteres; no se alteró el esquema.', 1;
UPDATE dbo.Clientes SET AsesorId = NULL WHERE AsesorId IS NOT NULL AND AsesorId NOT IN (SELECT Id FROM dbo.Asesores);
ALTER TABLE dbo.Clientes ALTER COLUMN AsesorId VARCHAR(20) NULL;

IF EXISTS (SELECT 1 FROM dbo.TramosComision WHERE LEN(AsesorId) > 20)
    THROW 51003, 'TramosComision.AsesorId contiene valores mayores a 20 caracteres; no se alteró el esquema.', 1;
UPDATE dbo.TramosComision SET AsesorId = NULL WHERE AsesorId IS NOT NULL AND AsesorId NOT IN (SELECT Id FROM dbo.Asesores);
ALTER TABLE dbo.TramosComision ALTER COLUMN AsesorId VARCHAR(20) NULL;
