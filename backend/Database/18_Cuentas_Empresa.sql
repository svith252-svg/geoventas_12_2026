-- Identidad central y relaciones empresariales opcionales. Las nuevas columnas
-- aceptan NULL para conservar intactas las filas preexistentes.
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.CuentasAcceso', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CuentasAcceso (
        CuentaId BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CuentasAcceso PRIMARY KEY,
        TipoCuenta NVARCHAR(20) NOT NULL,
        UsuarioId INT NULL,
        AsesorId VARCHAR(20) NULL,
        ClienteId VARCHAR(20) NULL,
        Email NVARCHAR(150) NOT NULL,
        Rol NVARCHAR(50) NOT NULL,
        EmpresaId INT NULL,
        FechaRegistro DATETIME2 NOT NULL CONSTRAINT DF_CuentasAcceso_Fecha DEFAULT SYSUTCDATETIME(),
        Activo BIT NOT NULL CONSTRAINT DF_CuentasAcceso_Activo DEFAULT 1,
        CONSTRAINT CK_CuentasAcceso_Tipo CHECK (
            (TipoCuenta=N'Usuario' AND UsuarioId IS NOT NULL AND AsesorId IS NULL AND ClienteId IS NULL) OR
            (TipoCuenta=N'Asesor' AND UsuarioId IS NULL AND AsesorId IS NOT NULL AND ClienteId IS NULL) OR
            (TipoCuenta=N'Cliente' AND UsuarioId IS NULL AND AsesorId IS NULL AND ClienteId IS NOT NULL)),
        CONSTRAINT FK_CuentasAcceso_Usuarios FOREIGN KEY (UsuarioId) REFERENCES dbo.Usuarios(UsuarioId),
        CONSTRAINT FK_CuentasAcceso_Asesores FOREIGN KEY (AsesorId) REFERENCES dbo.Asesores(Id),
        CONSTRAINT FK_CuentasAcceso_Clientes FOREIGN KEY (ClienteId) REFERENCES dbo.Clientes(Id),
        CONSTRAINT FK_CuentasAcceso_Empresa FOREIGN KEY (EmpresaId) REFERENCES dbo.Empresa(Id)
    );
    CREATE UNIQUE INDEX UX_CuentasAcceso_Usuario ON dbo.CuentasAcceso(UsuarioId) WHERE UsuarioId IS NOT NULL;
    CREATE UNIQUE INDEX UX_CuentasAcceso_Asesor ON dbo.CuentasAcceso(AsesorId) WHERE AsesorId IS NOT NULL;
    CREATE UNIQUE INDEX UX_CuentasAcceso_Cliente ON dbo.CuentasAcceso(ClienteId) WHERE ClienteId IS NOT NULL;
    CREATE INDEX IX_CuentasAcceso_EmailRol ON dbo.CuentasAcceso(Email, Rol) INCLUDE (EmpresaId, TipoCuenta, Activo);
END;
GO

IF COL_LENGTH('dbo.Usuarios','EmpresaId') IS NULL ALTER TABLE dbo.Usuarios ADD EmpresaId INT NULL;
IF COL_LENGTH('dbo.Asesores','EmpresaId') IS NULL ALTER TABLE dbo.Asesores ADD EmpresaId INT NULL;
IF COL_LENGTH('dbo.Clientes','EmpresaId') IS NULL ALTER TABLE dbo.Clientes ADD EmpresaId INT NULL;
IF COL_LENGTH('dbo.Cajas','EmpresaId') IS NULL ALTER TABLE dbo.Cajas ADD EmpresaId INT NULL;
IF COL_LENGTH('dbo.Cajas','UsuarioAperturaCuentaId') IS NULL ALTER TABLE dbo.Cajas ADD UsuarioAperturaCuentaId BIGINT NULL;
IF COL_LENGTH('dbo.Cajas','UsuarioCierreCuentaId') IS NULL ALTER TABLE dbo.Cajas ADD UsuarioCierreCuentaId BIGINT NULL;
IF COL_LENGTH('dbo.Egresos','EmpresaId') IS NULL ALTER TABLE dbo.Egresos ADD EmpresaId INT NULL;
IF COL_LENGTH('dbo.Egresos','CajaId') IS NULL ALTER TABLE dbo.Egresos ADD CajaId INT NULL;
IF COL_LENGTH('dbo.Egresos','RegistradoPorCuentaId') IS NULL ALTER TABLE dbo.Egresos ADD RegistradoPorCuentaId BIGINT NULL;
IF COL_LENGTH('dbo.Prestamos','EmpresaId') IS NULL ALTER TABLE dbo.Prestamos ADD EmpresaId INT NULL;
IF COL_LENGTH('dbo.Prestamos','CajaId') IS NULL ALTER TABLE dbo.Prestamos ADD CajaId INT NULL;
IF COL_LENGTH('dbo.Prestamos','RegistradoPorCuentaId') IS NULL ALTER TABLE dbo.Prestamos ADD RegistradoPorCuentaId BIGINT NULL;
IF COL_LENGTH('dbo.AuditoriaFinanciera','EmpresaId') IS NULL ALTER TABLE dbo.AuditoriaFinanciera ADD EmpresaId INT NULL;
IF COL_LENGTH('dbo.AuditoriaFinanciera','CuentaId') IS NULL ALTER TABLE dbo.AuditoriaFinanciera ADD CuentaId BIGINT NULL;
IF COL_LENGTH('dbo.RefreshTokens','EmpresaId') IS NULL ALTER TABLE dbo.RefreshTokens ADD EmpresaId INT NULL;
IF COL_LENGTH('dbo.RefreshTokens','CuentaId') IS NULL ALTER TABLE dbo.RefreshTokens ADD CuentaId BIGINT NULL;
IF COL_LENGTH('dbo.ConfiguracionSistema','EmpresaId') IS NULL ALTER TABLE dbo.ConfiguracionSistema ADD EmpresaId INT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Usuarios_Empresa')
    ALTER TABLE dbo.Usuarios WITH CHECK ADD CONSTRAINT FK_Usuarios_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Asesores_Empresa')
    ALTER TABLE dbo.Asesores WITH CHECK ADD CONSTRAINT FK_Asesores_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Clientes_Empresa')
    ALTER TABLE dbo.Clientes WITH CHECK ADD CONSTRAINT FK_Clientes_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Cajas_Empresa')
    ALTER TABLE dbo.Cajas WITH CHECK ADD CONSTRAINT FK_Cajas_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Cajas_UsuarioAperturaCuenta')
    ALTER TABLE dbo.Cajas WITH CHECK ADD CONSTRAINT FK_Cajas_UsuarioAperturaCuenta FOREIGN KEY(UsuarioAperturaCuentaId) REFERENCES dbo.CuentasAcceso(CuentaId);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Cajas_UsuarioCierreCuenta')
    ALTER TABLE dbo.Cajas WITH CHECK ADD CONSTRAINT FK_Cajas_UsuarioCierreCuenta FOREIGN KEY(UsuarioCierreCuentaId) REFERENCES dbo.CuentasAcceso(CuentaId);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Egresos_Empresa')
    ALTER TABLE dbo.Egresos WITH CHECK ADD CONSTRAINT FK_Egresos_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Egresos_Cajas')
    ALTER TABLE dbo.Egresos WITH CHECK ADD CONSTRAINT FK_Egresos_Cajas FOREIGN KEY(CajaId) REFERENCES dbo.Cajas(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Egresos_CuentasAcceso')
    ALTER TABLE dbo.Egresos WITH CHECK ADD CONSTRAINT FK_Egresos_CuentasAcceso FOREIGN KEY(RegistradoPorCuentaId) REFERENCES dbo.CuentasAcceso(CuentaId);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Prestamos_Empresa')
    ALTER TABLE dbo.Prestamos WITH CHECK ADD CONSTRAINT FK_Prestamos_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Prestamos_Cajas')
    ALTER TABLE dbo.Prestamos WITH CHECK ADD CONSTRAINT FK_Prestamos_Cajas FOREIGN KEY(CajaId) REFERENCES dbo.Cajas(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_Prestamos_CuentasAcceso')
    ALTER TABLE dbo.Prestamos WITH CHECK ADD CONSTRAINT FK_Prestamos_CuentasAcceso FOREIGN KEY(RegistradoPorCuentaId) REFERENCES dbo.CuentasAcceso(CuentaId);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_AuditoriaFinanciera_Empresa')
    ALTER TABLE dbo.AuditoriaFinanciera WITH CHECK ADD CONSTRAINT FK_AuditoriaFinanciera_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_AuditoriaFinanciera_CuentasAcceso')
    ALTER TABLE dbo.AuditoriaFinanciera WITH CHECK ADD CONSTRAINT FK_AuditoriaFinanciera_CuentasAcceso FOREIGN KEY(CuentaId) REFERENCES dbo.CuentasAcceso(CuentaId);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_RefreshTokens_Empresa')
    ALTER TABLE dbo.RefreshTokens WITH CHECK ADD CONSTRAINT FK_RefreshTokens_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_RefreshTokens_CuentasAcceso')
    ALTER TABLE dbo.RefreshTokens WITH CHECK ADD CONSTRAINT FK_RefreshTokens_CuentasAcceso FOREIGN KEY(CuentaId) REFERENCES dbo.CuentasAcceso(CuentaId);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK_ConfiguracionSistema_Empresa')
    ALTER TABLE dbo.ConfiguracionSistema WITH CHECK ADD CONSTRAINT FK_ConfiguracionSistema_Empresa FOREIGN KEY(EmpresaId) REFERENCES dbo.Empresa(Id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.ConfiguracionSistema') AND name=N'UX_ConfiguracionSistema_Empresa')
    CREATE UNIQUE INDEX UX_ConfiguracionSistema_Empresa ON dbo.ConfiguracionSistema(EmpresaId) WHERE EmpresaId IS NOT NULL;

COMMIT TRANSACTION;
GO
