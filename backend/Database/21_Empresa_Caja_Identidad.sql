-- Empresa, caja e identidad directas. Ejecutar dentro de una transaccion de despliegue.
SET XACT_ABORT ON; SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON;
GO

IF COL_LENGTH('dbo.Proyectos','EmpresaId') IS NULL ALTER TABLE dbo.Proyectos ADD EmpresaId INT NULL;
GO

IF COL_LENGTH('dbo.Proyectos','ProvinciaId') IS NULL ALTER TABLE dbo.Proyectos ADD ProvinciaId INT NULL;
GO

IF COL_LENGTH('dbo.Proyectos','DistritoId') IS NULL ALTER TABLE dbo.Proyectos ADD DistritoId INT NULL;
GO

IF COL_LENGTH('dbo.Proyectos','CiudadId') IS NULL ALTER TABLE dbo.Proyectos ADD CiudadId INT NULL;
GO

IF COL_LENGTH('dbo.Proyectos','Provincia') IS NULL ALTER TABLE dbo.Proyectos ADD Provincia NVARCHAR(100) NULL;
GO

IF COL_LENGTH('dbo.Proyectos','Distrito') IS NULL ALTER TABLE dbo.Proyectos ADD Distrito NVARCHAR(100) NULL;
GO

IF COL_LENGTH('dbo.Proyectos','Ciudad') IS NULL ALTER TABLE dbo.Proyectos ADD Ciudad NVARCHAR(100) NULL;
GO

IF COL_LENGTH('dbo.Proyectos','PartidaRegistral') IS NULL ALTER TABLE dbo.Proyectos ADD PartidaRegistral NVARCHAR(100) NULL;
GO

IF COL_LENGTH('dbo.Proyectos','Perimetro') IS NULL ALTER TABLE dbo.Proyectos ADD Perimetro NVARCHAR(50) NULL;
GO

IF COL_LENGTH('dbo.IngresosDiarios','EmpresaId') IS NULL ALTER TABLE dbo.IngresosDiarios ADD EmpresaId INT NULL;
GO

IF COL_LENGTH('dbo.IngresosDiarios','CajaId') IS NULL ALTER TABLE dbo.IngresosDiarios ADD CajaId INT NULL;
GO

IF COL_LENGTH('dbo.IngresosDiarios','RegistradoPorCuentaId') IS NULL ALTER TABLE dbo.IngresosDiarios ADD RegistradoPorCuentaId BIGINT NULL;
GO

IF COL_LENGTH('dbo.PrestamoPagos','EmpresaId') IS NULL ALTER TABLE dbo.PrestamoPagos ADD EmpresaId INT NULL;
GO

IF COL_LENGTH('dbo.PrestamoPagos','CajaId') IS NULL ALTER TABLE dbo.PrestamoPagos ADD CajaId INT NULL;
GO

IF COL_LENGTH('dbo.PrestamoPagos','RegistradoPorCuentaId') IS NULL ALTER TABLE dbo.PrestamoPagos ADD RegistradoPorCuentaId BIGINT NULL;
GO

IF COL_LENGTH('dbo.Pagos','EmpresaId') IS NULL ALTER TABLE dbo.Pagos ADD EmpresaId INT NULL;
GO

IF COL_LENGTH('dbo.Pagos','CajaId') IS NULL ALTER TABLE dbo.Pagos ADD CajaId INT NULL;
GO

IF COL_LENGTH('dbo.Pagos','RegistradoPorCuentaId') IS NULL ALTER TABLE dbo.Pagos ADD RegistradoPorCuentaId BIGINT NULL;
GO

IF COL_LENGTH('dbo.Pagos','Activo') IS NULL ALTER TABLE dbo.Pagos ADD Activo BIT NOT NULL CONSTRAINT DF_Pagos_Activo DEFAULT 1;
GO

-- Regla historica explicita: solo completar empresa cuando existe exactamente una
-- empresa activa. Nunca modificar claves, correos, roles ni importes.
DECLARE @Empresa INT=(SELECT CASE WHEN COUNT(*)=1 THEN MIN(Id) END FROM dbo.Empresa WHERE Activo=1);
IF @Empresa IS NOT NULL
BEGIN
    UPDATE dbo.Usuarios SET EmpresaId=@Empresa WHERE EmpresaId IS NULL;
    UPDATE dbo.Asesores SET EmpresaId=@Empresa WHERE EmpresaId IS NULL;
    UPDATE dbo.Clientes SET EmpresaId=@Empresa WHERE EmpresaId IS NULL;
    UPDATE dbo.Proyectos SET EmpresaId=@Empresa WHERE EmpresaId IS NULL;
    UPDATE dbo.ConfiguracionSistema SET EmpresaId=@Empresa WHERE EmpresaId IS NULL
        AND NOT EXISTS (SELECT 1 FROM dbo.ConfiguracionSistema c WHERE c.EmpresaId=@Empresa);
END;
-- Las tablas financieras existentes deben conservar su atribucion. Si hay
-- movimientos sin empresa/caja, abortar en vez de atribuir dinero por conjetura.
IF EXISTS(SELECT 1 FROM dbo.Pagos WHERE EmpresaId IS NULL OR CajaId IS NULL)
 OR EXISTS(SELECT 1 FROM dbo.IngresosDiarios WHERE EmpresaId IS NULL OR CajaId IS NULL)
 OR EXISTS(SELECT 1 FROM dbo.Egresos WHERE EmpresaId IS NULL OR CajaId IS NULL)
 OR EXISTS(SELECT 1 FROM dbo.Prestamos WHERE EmpresaId IS NULL OR CajaId IS NULL)
 OR EXISTS(SELECT 1 FROM dbo.Cajas WHERE EmpresaId IS NULL)
 OR EXISTS(SELECT 1 FROM dbo.PrestamoPagos WHERE EmpresaId IS NULL OR CajaId IS NULL)
    THROW 51100, 'Hay movimientos historicos sin empresa/caja: se requiere una asignacion documentada.', 1;
IF EXISTS(SELECT 1 FROM dbo.Proyectos WHERE EmpresaId IS NULL)
    THROW 51101, 'Hay proyectos sin empresa y la empresa no se puede deducir de forma unica.', 1;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Proyectos') AND name='IX_Proyectos_EmpresaId') DROP INDEX IX_Proyectos_EmpresaId ON dbo.Proyectos;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Cajas') AND name='IX_Cajas_EmpresaId') DROP INDEX IX_Cajas_EmpresaId ON dbo.Cajas;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Pagos') AND name='IX_Pagos_EmpresaId') DROP INDEX IX_Pagos_EmpresaId ON dbo.Pagos;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.IngresosDiarios') AND name='IX_IngresosDiarios_EmpresaId') DROP INDEX IX_IngresosDiarios_EmpresaId ON dbo.IngresosDiarios;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Egresos') AND name='IX_Egresos_EmpresaId') DROP INDEX IX_Egresos_EmpresaId ON dbo.Egresos;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Prestamos') AND name='IX_Prestamos_EmpresaId') DROP INDEX IX_Prestamos_EmpresaId ON dbo.Prestamos;
IF EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.PrestamoPagos') AND name='IX_PrestamoPagos_EmpresaId') DROP INDEX IX_PrestamoPagos_EmpresaId ON dbo.PrestamoPagos;
GO

ALTER TABLE dbo.Proyectos ALTER COLUMN EmpresaId INT NOT NULL;
GO

ALTER TABLE dbo.Cajas ALTER COLUMN EmpresaId INT NOT NULL;
GO

ALTER TABLE dbo.Pagos ALTER COLUMN EmpresaId INT NOT NULL;
GO

ALTER TABLE dbo.IngresosDiarios ALTER COLUMN EmpresaId INT NOT NULL;
GO

ALTER TABLE dbo.Egresos ALTER COLUMN EmpresaId INT NOT NULL;
GO

ALTER TABLE dbo.Prestamos ALTER COLUMN EmpresaId INT NOT NULL;
GO

ALTER TABLE dbo.PrestamoPagos ALTER COLUMN EmpresaId INT NOT NULL;
GO

ALTER TABLE dbo.Pagos ALTER COLUMN CajaId INT NOT NULL;
GO

ALTER TABLE dbo.IngresosDiarios ALTER COLUMN CajaId INT NOT NULL;
GO

ALTER TABLE dbo.Egresos ALTER COLUMN CajaId INT NOT NULL;
GO

ALTER TABLE dbo.Prestamos ALTER COLUMN CajaId INT NOT NULL;
GO

ALTER TABLE dbo.PrestamoPagos ALTER COLUMN CajaId INT NOT NULL;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Cajas') AND name='UX_Cajas_IdEmpresa') CREATE UNIQUE INDEX UX_Cajas_IdEmpresa ON dbo.Cajas(Id,EmpresaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.CuentasAcceso') AND name='UX_CuentasAcceso_IdEmpresa') CREATE UNIQUE INDEX UX_CuentasAcceso_IdEmpresa ON dbo.CuentasAcceso(CuentaId,EmpresaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Proyectos') AND name='UX_Proyectos_IdEmpresa') CREATE UNIQUE INDEX UX_Proyectos_IdEmpresa ON dbo.Proyectos(Id,EmpresaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Clientes') AND name='UX_Clientes_IdEmpresa') CREATE UNIQUE INDEX UX_Clientes_IdEmpresa ON dbo.Clientes(Id,EmpresaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Asesores') AND name='UX_Asesores_IdEmpresa') CREATE UNIQUE INDEX UX_Asesores_IdEmpresa ON dbo.Asesores(Id,EmpresaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Prestamos') AND name='UX_Prestamos_IdEmpresa') CREATE UNIQUE INDEX UX_Prestamos_IdEmpresa ON dbo.Prestamos(Id,EmpresaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Cajas') AND name='UX_Cajas_EmpresaAbierta') CREATE UNIQUE INDEX UX_Cajas_EmpresaAbierta ON dbo.Cajas(EmpresaId) WHERE Estado=N'Abierta' AND Activo=1;
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Proyectos_Empresa') ALTER TABLE dbo.Proyectos WITH CHECK ADD CONSTRAINT FK_Proyectos_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Pagos_Empresa') ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT FK_Pagos_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_IngresosDiarios_Empresa') ALTER TABLE dbo.IngresosDiarios WITH CHECK ADD CONSTRAINT FK_IngresosDiarios_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_PrestamoPagos_Empresa') ALTER TABLE dbo.PrestamoPagos WITH CHECK ADD CONSTRAINT FK_PrestamoPagos_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Pagos_CajaEmpresa') ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT FK_Pagos_CajaEmpresa FOREIGN KEY(CajaId,EmpresaId) REFERENCES dbo.Cajas(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Pagos_CuentaEmpresa') ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT FK_Pagos_CuentaEmpresa FOREIGN KEY(RegistradoPorCuentaId,EmpresaId) REFERENCES dbo.CuentasAcceso(CuentaId,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Pagos') AND name='IX_Pagos_EmpresaCaja') CREATE INDEX IX_Pagos_EmpresaCaja ON dbo.Pagos(EmpresaId,CajaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_IngresosDiarios_CajaEmpresa') ALTER TABLE dbo.IngresosDiarios WITH CHECK ADD CONSTRAINT FK_IngresosDiarios_CajaEmpresa FOREIGN KEY(CajaId,EmpresaId) REFERENCES dbo.Cajas(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_IngresosDiarios_CuentaEmpresa') ALTER TABLE dbo.IngresosDiarios WITH CHECK ADD CONSTRAINT FK_IngresosDiarios_CuentaEmpresa FOREIGN KEY(RegistradoPorCuentaId,EmpresaId) REFERENCES dbo.CuentasAcceso(CuentaId,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.IngresosDiarios') AND name='IX_IngresosDiarios_EmpresaCaja') CREATE INDEX IX_IngresosDiarios_EmpresaCaja ON dbo.IngresosDiarios(EmpresaId,CajaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Egresos_CajaEmpresa') ALTER TABLE dbo.Egresos WITH CHECK ADD CONSTRAINT FK_Egresos_CajaEmpresa FOREIGN KEY(CajaId,EmpresaId) REFERENCES dbo.Cajas(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Egresos_CuentaEmpresa') ALTER TABLE dbo.Egresos WITH CHECK ADD CONSTRAINT FK_Egresos_CuentaEmpresa FOREIGN KEY(RegistradoPorCuentaId,EmpresaId) REFERENCES dbo.CuentasAcceso(CuentaId,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Egresos') AND name='IX_Egresos_EmpresaCaja') CREATE INDEX IX_Egresos_EmpresaCaja ON dbo.Egresos(EmpresaId,CajaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Prestamos_CajaEmpresa') ALTER TABLE dbo.Prestamos WITH CHECK ADD CONSTRAINT FK_Prestamos_CajaEmpresa FOREIGN KEY(CajaId,EmpresaId) REFERENCES dbo.Cajas(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Prestamos_CuentaEmpresa') ALTER TABLE dbo.Prestamos WITH CHECK ADD CONSTRAINT FK_Prestamos_CuentaEmpresa FOREIGN KEY(RegistradoPorCuentaId,EmpresaId) REFERENCES dbo.CuentasAcceso(CuentaId,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Prestamos') AND name='IX_Prestamos_EmpresaCaja') CREATE INDEX IX_Prestamos_EmpresaCaja ON dbo.Prestamos(EmpresaId,CajaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_PrestamoPagos_CajaEmpresa') ALTER TABLE dbo.PrestamoPagos WITH CHECK ADD CONSTRAINT FK_PrestamoPagos_CajaEmpresa FOREIGN KEY(CajaId,EmpresaId) REFERENCES dbo.Cajas(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_PrestamoPagos_CuentaEmpresa') ALTER TABLE dbo.PrestamoPagos WITH CHECK ADD CONSTRAINT FK_PrestamoPagos_CuentaEmpresa FOREIGN KEY(RegistradoPorCuentaId,EmpresaId) REFERENCES dbo.CuentasAcceso(CuentaId,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.PrestamoPagos') AND name='IX_PrestamoPagos_EmpresaCaja') CREATE INDEX IX_PrestamoPagos_EmpresaCaja ON dbo.PrestamoPagos(EmpresaId,CajaId) ;
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Proyectos_ProvinciaId') ALTER TABLE dbo.Proyectos WITH CHECK ADD CONSTRAINT FK_Proyectos_ProvinciaId FOREIGN KEY(ProvinciaId) REFERENCES dbo.Provincias(Id);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Proyectos_DistritoId') ALTER TABLE dbo.Proyectos WITH CHECK ADD CONSTRAINT FK_Proyectos_DistritoId FOREIGN KEY(DistritoId) REFERENCES dbo.Distritos(Id);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Proyectos_CiudadId') ALTER TABLE dbo.Proyectos WITH CHECK ADD CONSTRAINT FK_Proyectos_CiudadId FOREIGN KEY(CiudadId) REFERENCES dbo.Ciudades(Id);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Pagos_ClienteEmpresa') ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT FK_Pagos_ClienteEmpresa FOREIGN KEY(ClienteId,EmpresaId) REFERENCES dbo.Clientes(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Pagos_ProyectoEmpresa') ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT FK_Pagos_ProyectoEmpresa FOREIGN KEY(ProyectoId,EmpresaId) REFERENCES dbo.Proyectos(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_IngresosDiarios_ClienteEmpresa') ALTER TABLE dbo.IngresosDiarios WITH CHECK ADD CONSTRAINT FK_IngresosDiarios_ClienteEmpresa FOREIGN KEY(ClienteId,EmpresaId) REFERENCES dbo.Clientes(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_IngresosDiarios_ProyectoEmpresa') ALTER TABLE dbo.IngresosDiarios WITH CHECK ADD CONSTRAINT FK_IngresosDiarios_ProyectoEmpresa FOREIGN KEY(ProyectoId,EmpresaId) REFERENCES dbo.Proyectos(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_PrestamoPagos_PrestamoEmpresa') ALTER TABLE dbo.PrestamoPagos WITH CHECK ADD CONSTRAINT FK_PrestamoPagos_PrestamoEmpresa FOREIGN KEY(PrestamoId,EmpresaId) REFERENCES dbo.Prestamos(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Pagos_AsesorEmpresa') ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT FK_Pagos_AsesorEmpresa FOREIGN KEY(AsesorId,EmpresaId) REFERENCES dbo.Asesores(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Clientes_ProyectoEmpresa') ALTER TABLE dbo.Clientes WITH CHECK ADD CONSTRAINT FK_Clientes_ProyectoEmpresa FOREIGN KEY(ProyectoInteresadoId,EmpresaId) REFERENCES dbo.Proyectos(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Clientes_AsesorEmpresa') ALTER TABLE dbo.Clientes WITH CHECK ADD CONSTRAINT FK_Clientes_AsesorEmpresa FOREIGN KEY(AsesorId,EmpresaId) REFERENCES dbo.Asesores(Id,EmpresaId);
GO

IF NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE name='CK_Pagos_MontoPositivo') ALTER TABLE dbo.Pagos WITH CHECK ADD CONSTRAINT CK_Pagos_MontoPositivo CHECK(Monto>0);
GO

IF NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE name='CK_Egresos_MontoPositivo') ALTER TABLE dbo.Egresos WITH CHECK ADD CONSTRAINT CK_Egresos_MontoPositivo CHECK(Monto>0);
GO

IF NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE name='CK_IngresosDiarios_MontoPositivo') ALTER TABLE dbo.IngresosDiarios WITH CHECK ADD CONSTRAINT CK_IngresosDiarios_MontoPositivo CHECK(Monto>0);
GO

IF NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE name='CK_Prestamos_MontoPositivo') ALTER TABLE dbo.Prestamos WITH CHECK ADD CONSTRAINT CK_Prestamos_MontoPositivo CHECK(Monto>0);
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.IngresosDiarios') AND name='IX_IngresosDiarios_EmpresaFecha') CREATE INDEX IX_IngresosDiarios_EmpresaFecha ON dbo.IngresosDiarios(EmpresaId,Fecha) WHERE EsEliminado=0;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.AuditoriaFinanciera') AND name='IX_Auditoria_EmpresaEntidad') CREATE INDEX IX_Auditoria_EmpresaEntidad ON dbo.AuditoriaFinanciera(EmpresaId,Entidad,EntidadId,Fecha) ;
GO

INSERT dbo.CuentasAcceso(TipoCuenta,UsuarioId,Email,Rol,EmpresaId,Activo)
SELECT N'Usuario',u.UsuarioId,u.Correo,u.Perfil,u.EmpresaId,u.Activo FROM dbo.Usuarios u
WHERE u.EmpresaId IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.CuentasAcceso c WHERE c.UsuarioId=u.UsuarioId);
INSERT dbo.CuentasAcceso(TipoCuenta,AsesorId,Email,Rol,EmpresaId,Activo)
SELECT N'Asesor',a.Id,COALESCE(a.Email,N''),a.Rol,a.EmpresaId,a.Activo FROM dbo.Asesores a
WHERE a.EmpresaId IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.CuentasAcceso c WHERE c.AsesorId=a.Id);
INSERT dbo.CuentasAcceso(TipoCuenta,ClienteId,Email,Rol,EmpresaId,Activo)
SELECT N'Cliente',cl.Id,COALESCE(cl.Email,N''),N'Cliente',cl.EmpresaId,CASE WHEN LOWER(cl.Estado)=N'inactivo' THEN 0 ELSE 1 END
FROM dbo.Clientes cl WHERE cl.EmpresaId IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.CuentasAcceso c WHERE c.ClienteId=cl.Id);
-- Vincular tokens solo por identificador de origen, correo y rol coincidentes y unicos.
;WITH Candidatos AS (
 SELECT r.Id,MIN(c.CuentaId) CuentaId,MIN(c.EmpresaId) EmpresaId
 FROM dbo.RefreshTokens r JOIN dbo.CuentasAcceso c ON
 ((c.TipoCuenta=N'Usuario' AND CONVERT(nvarchar(50),c.UsuarioId)=r.UserId)
  OR (c.TipoCuenta=N'Asesor' AND c.AsesorId=r.UserId)
  OR (c.TipoCuenta=N'Cliente' AND c.ClienteId=r.UserId))
 AND LOWER(LTRIM(RTRIM(c.Email)))=LOWER(LTRIM(RTRIM(r.Email))) AND c.Rol=r.Rol
 WHERE r.CuentaId IS NULL GROUP BY r.Id HAVING COUNT(*)=1
)
UPDATE r SET CuentaId=c.CuentaId,EmpresaId=c.EmpresaId FROM dbo.RefreshTokens r JOIN Candidatos c ON c.Id=r.Id;
-- Tokens historicos ambiguos: revocar, nunca atribuir a una identidad por aproximacion.
UPDATE dbo.RefreshTokens SET RevokedAtUtc=COALESCE(RevokedAtUtc,SYSUTCDATETIME())
WHERE CuentaId IS NULL;

GO
