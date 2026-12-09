-- ============================================================================
-- SCRIPT: 11_Completar_Tablas_Faltantes.sql
-- OBJETIVO: Crear tablas y columnas faltantes para sincronizar la base local
-- ============================================================================

IF OBJECT_ID(N'dbo.Cajas', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Cajas (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        FechaApertura DATETIME2 NOT NULL DEFAULT GETDATE(),
        UsuarioApertura NVARCHAR(100) NOT NULL,
        SaldoApertura DECIMAL(18,2) NOT NULL DEFAULT 0,
        ObservacionesApertura NVARCHAR(250) NULL,
        FechaCierre DATETIME2 NULL,
        UsuarioCierre NVARCHAR(100) NULL,
        EntradasContado DECIMAL(18,2) NOT NULL DEFAULT 0,
        SalidasContado DECIMAL(18,2) NOT NULL DEFAULT 0,
        EntradasResto DECIMAL(18,2) NOT NULL DEFAULT 0,
        SalidasResto DECIMAL(18,2) NOT NULL DEFAULT 0,
        SaldoCierre DECIMAL(18,2) NOT NULL DEFAULT 0,
        Arqueo DECIMAL(18,2) NOT NULL DEFAULT 0,
        Descuadre DECIMAL(18,2) NOT NULL DEFAULT 0,
        Balance DECIMAL(18,2) NOT NULL DEFAULT 0,
        ObservacionesCierre NVARCHAR(500) NULL,
        Estado NVARCHAR(20) NOT NULL DEFAULT 'Abierta',
        DesgloseMonedas NVARCHAR(MAX) NULL,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        Activo BIT NOT NULL DEFAULT 1
    );
END
GO

IF OBJECT_ID(N'dbo.Egresos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Egresos (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Fecha DATETIME2 NOT NULL DEFAULT GETDATE(),
        Monto DECIMAL(18,2) NOT NULL,
        Descripcion NVARCHAR(250) NOT NULL,
        TipoPago NVARCHAR(50) NOT NULL DEFAULT 'Efectivo',
        NumeroOperacion NVARCHAR(50) NULL,
        NombreReceptor NVARCHAR(150) NOT NULL,
        DniReceptor NVARCHAR(20) NULL,
        CelularReceptor NVARCHAR(30) NULL,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        ComprobanteUrl NVARCHAR(MAX) NULL,
        Activo BIT NOT NULL DEFAULT 1
    );
END
GO

IF OBJECT_ID(N'dbo.Empresa', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Empresa (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Nombre NVARCHAR(150) NOT NULL,
        Direccion NVARCHAR(250) NOT NULL,
        Telefono NVARCHAR(50) NOT NULL,
        ImagenUrl NVARCHAR(MAX) NULL,
        Ruc NVARCHAR(30) NULL,
        Email NVARCHAR(100) NULL,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        Activo BIT NOT NULL DEFAULT 1
    );
END
GO

IF OBJECT_ID(N'dbo.Prestamos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Prestamos (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Fecha DATETIME2 NOT NULL,
        Concepto NVARCHAR(250) NOT NULL,
        Monto DECIMAL(18,2) NOT NULL,
        EsEfectivo BIT NOT NULL DEFAULT 1,
        EsTransferencia BIT NOT NULL DEFAULT 0,
        FechaTransferencia DATETIME2 NULL,
        EsCheque BIT NOT NULL DEFAULT 0,
        NumeroCheque NVARCHAR(50) NULL,
        NumeroOperacion NVARCHAR(50) NULL,
        Observaciones NVARCHAR(500) NULL,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        Activo BIT NOT NULL DEFAULT 1
    );
END
GO

IF OBJECT_ID(N'dbo.Provincias', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Provincias (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Nombre NVARCHAR(100) NOT NULL,
        Codigo NVARCHAR(20) NULL,
        Departamento NVARCHAR(100) NULL,
        Activo BIT NOT NULL DEFAULT 1,
        FechaRegistro DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

IF OBJECT_ID(N'dbo.Distritos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Distritos (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        ProvinciaId INT NOT NULL,
        Nombre NVARCHAR(100) NOT NULL,
        Codigo NVARCHAR(20) NULL,
        Activo BIT NOT NULL DEFAULT 1,
        FechaRegistro DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

IF OBJECT_ID(N'dbo.Ciudades', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Ciudades (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        DistritoId INT NOT NULL,
        Nombre NVARCHAR(100) NOT NULL,
        CodigoPostal NVARCHAR(20) NULL,
        Activo BIT NOT NULL DEFAULT 1,
        FechaRegistro DATETIME NOT NULL DEFAULT GETDATE()
    );
END
GO

IF COL_LENGTH('dbo.Clientes', 'Dni') IS NULL ALTER TABLE dbo.Clientes ADD Dni NVARCHAR(20) NULL;
IF COL_LENGTH('dbo.Clientes', 'Direccion') IS NULL ALTER TABLE dbo.Clientes ADD Direccion NVARCHAR(200) NULL;
IF COL_LENGTH('dbo.Clientes', 'AsesorId') IS NULL ALTER TABLE dbo.Clientes ADD AsesorId VARCHAR(20) NULL;
IF COL_LENGTH('dbo.Usuarios', 'Perfil') IS NULL ALTER TABLE dbo.Usuarios ADD Perfil NVARCHAR(50) NOT NULL DEFAULT 'Administrador';
IF COL_LENGTH('dbo.TramosComision', 'AsesorId') IS NULL ALTER TABLE dbo.TramosComision ADD AsesorId VARCHAR(20) NULL;
IF COL_LENGTH('dbo.TramosComision', 'AsesorNombre') IS NULL ALTER TABLE dbo.TramosComision ADD AsesorNombre NVARCHAR(150) NULL;
GO
