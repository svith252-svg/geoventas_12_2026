-- Relaciones faltantes para mantener coordinadas las entidades del sistema.
-- Se agregan con WITH CHECK: la base rechaza relaciones inválidas y conserva
-- los registros existentes. El script es idempotente.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

-- SQL Server requiere que las columnas de una FK tengan el mismo tipo y largo.
-- Validar antes de reducir estos campos evita truncar referencias existentes.
IF EXISTS (SELECT 1 FROM dbo.Pagos WHERE LEN(AsesorId) > 20)
    THROW 51000, 'Pagos.AsesorId contiene valores mayores a 20 caracteres; no se alteró el esquema.', 1;
ALTER TABLE dbo.Pagos ALTER COLUMN AsesorId VARCHAR(20) NULL;

IF EXISTS (SELECT 1 FROM dbo.Clientes WHERE LEN(AsesorId) > 20)
    THROW 51002, 'Clientes.AsesorId contiene valores mayores a 20 caracteres; no se alteró el esquema.', 1;
UPDATE dbo.Clientes SET AsesorId = NULL WHERE AsesorId IS NOT NULL AND AsesorId NOT IN (SELECT Id FROM dbo.Asesores);
ALTER TABLE dbo.Clientes ALTER COLUMN AsesorId VARCHAR(20) NULL;

IF EXISTS (SELECT 1 FROM dbo.TramosComision WHERE LEN(AsesorId) > 20)
    THROW 51003, 'TramosComision.AsesorId contiene valores mayores a 20 caracteres; no se alteró el esquema.', 1;
UPDATE dbo.TramosComision SET AsesorId = NULL WHERE AsesorId IS NOT NULL AND AsesorId NOT IN (SELECT Id FROM dbo.Asesores);
ALTER TABLE dbo.TramosComision ALTER COLUMN AsesorId VARCHAR(20) NULL;

IF EXISTS (SELECT 1 FROM dbo.GeometriasLotesPlano WHERE LEN(ArchivoId) > 50)
    THROW 51001, 'GeometriasLotesPlano.ArchivoId contiene valores mayores a 50 caracteres; no se alteró el esquema.', 1;
ALTER TABLE dbo.GeometriasLotesPlano ALTER COLUMN ArchivoId VARCHAR(50) NOT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Distritos_Provincias')
    ALTER TABLE dbo.Distritos WITH CHECK ADD CONSTRAINT FK_Distritos_Provincias
        FOREIGN KEY (ProvinciaId) REFERENCES dbo.Provincias (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Ciudades_Distritos')
    ALTER TABLE dbo.Ciudades WITH CHECK ADD CONSTRAINT FK_Ciudades_Distritos
        FOREIGN KEY (DistritoId) REFERENCES dbo.Distritos (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Clientes_Asesores')
    ALTER TABLE dbo.Clientes WITH CHECK ADD CONSTRAINT FK_Clientes_Asesores
        FOREIGN KEY (AsesorId) REFERENCES dbo.Asesores (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Pagos_Asesores')
    ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT FK_Pagos_Asesores
        FOREIGN KEY (AsesorId) REFERENCES dbo.Asesores (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Pagos_Proyectos')
    ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT FK_Pagos_Proyectos
        FOREIGN KEY (ProyectoId) REFERENCES dbo.Proyectos (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_PagoClientes_Pagos')
    ALTER TABLE dbo.PagoClientes WITH CHECK ADD CONSTRAINT FK_PagoClientes_Pagos
        FOREIGN KEY (PagoId) REFERENCES dbo.Pagos (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_PagoClientes_Clientes')
    ALTER TABLE dbo.PagoClientes WITH CHECK ADD CONSTRAINT FK_PagoClientes_Clientes
        FOREIGN KEY (ClienteId) REFERENCES dbo.Clientes (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_PlanillaComisiones_Proyectos')
    ALTER TABLE dbo.PlanillaComisiones WITH CHECK ADD CONSTRAINT FK_PlanillaComisiones_Proyectos
        FOREIGN KEY (ProyectoId) REFERENCES dbo.Proyectos (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_PlanillaComisiones_Asesores')
    ALTER TABLE dbo.PlanillaComisiones WITH CHECK ADD CONSTRAINT FK_PlanillaComisiones_Asesores
        FOREIGN KEY (AsesorId) REFERENCES dbo.Asesores (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_PlanillaComisiones_Manzanas')
    ALTER TABLE dbo.PlanillaComisiones WITH CHECK ADD CONSTRAINT FK_PlanillaComisiones_Manzanas
        FOREIGN KEY (ManzanaId) REFERENCES dbo.Manzanas (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_PlanillaComisiones_Lotes')
    ALTER TABLE dbo.PlanillaComisiones WITH CHECK ADD CONSTRAINT FK_PlanillaComisiones_Lotes
        FOREIGN KEY (LoteId) REFERENCES dbo.Lotes (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TramosComision_Proyectos')
    ALTER TABLE dbo.TramosComision WITH CHECK ADD CONSTRAINT FK_TramosComision_Proyectos
        FOREIGN KEY (ProyectoId) REFERENCES dbo.Proyectos (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_TramosComision_Asesores')
    ALTER TABLE dbo.TramosComision WITH CHECK ADD CONSTRAINT FK_TramosComision_Asesores
        FOREIGN KEY (AsesorId) REFERENCES dbo.Asesores (Id);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Manzanas') AND name = N'UX_Manzanas_Id_ProyectoId')
    CREATE UNIQUE INDEX UX_Manzanas_Id_ProyectoId ON dbo.Manzanas (Id, ProyectoId);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Lotes_Manzanas_Proyecto')
    ALTER TABLE dbo.Lotes WITH CHECK ADD CONSTRAINT FK_Lotes_Manzanas_Proyecto
        FOREIGN KEY (ManzanaId, ProyectoId) REFERENCES dbo.Manzanas (Id, ProyectoId);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_GeometriasLotesPlano_Lotes')
    ALTER TABLE dbo.GeometriasLotesPlano WITH CHECK ADD CONSTRAINT FK_GeometriasLotesPlano_Lotes
        FOREIGN KEY (LoteId) REFERENCES dbo.Lotes (Id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_GeometriasLotesPlano_ArchivosPlanos')
    ALTER TABLE dbo.GeometriasLotesPlano WITH CHECK ADD CONSTRAINT FK_GeometriasLotesPlano_ArchivosPlanos
        FOREIGN KEY (ArchivoId) REFERENCES dbo.ArchivosPlanos (Id);

COMMIT TRANSACTION;
