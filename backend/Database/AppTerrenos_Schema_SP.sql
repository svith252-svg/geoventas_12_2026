-- =================================================================================
-- SCRIPT DE BASE DE DATOS: AppTerrenosDB
-- Compatible con: Microsoft SQL Server 2016 / 2019 / 2022 / Azure SQL
-- Diseñado según los parámetros de la App y compatible con SqlHelper
-- =================================================================================

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'AppTerrenosDB')
BEGIN
    CREATE DATABASE [AppTerrenosDB];
END
GO

USE [AppTerrenosDB];
GO

-- =================================================================================
-- 1. TABLAS PRINCIPALES CON PARÁMETROS DEL APLICATIVO
-- =================================================================================

-- Tabla: Proyectos
IF OBJECT_ID(N'dbo.Proyectos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Proyectos (
        Id VARCHAR(20) NOT NULL PRIMARY KEY,
        Titulo NVARCHAR(150) NOT NULL,
        Ubicacion NVARCHAR(200) NOT NULL,
        Descripcion NVARCHAR(MAX) NULL,
        TotalLotes INT NOT NULL DEFAULT 0,
        LotesVendidos INT NOT NULL DEFAULT 0,
        LotesReservados INT NOT NULL DEFAULT 0,
        LotesDisponibles INT NOT NULL DEFAULT 0,
        RangoPrecio NVARCHAR(50) NULL,
        ImagenUrl NVARCHAR(500) NULL,
        AreaTotal NVARCHAR(50) NULL,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        Activo BIT NOT NULL DEFAULT 1
    );
END
GO

-- Tabla: Manzanas (División de bloques del proyecto)
IF OBJECT_ID(N'dbo.Manzanas', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Manzanas (
        Id VARCHAR(20) NOT NULL PRIMARY KEY,
        ProyectoId VARCHAR(20) NOT NULL,
        Nombre NVARCHAR(100) NOT NULL,
        TotalLotes INT NOT NULL DEFAULT 0,
        CONSTRAINT FK_Manzanas_Proyectos FOREIGN KEY (ProyectoId) REFERENCES dbo.Proyectos(Id) ON DELETE CASCADE
    );
END
GO

-- Tabla: Lotes (Lotes y coordenadas de mapa)
IF OBJECT_ID(N'dbo.Lotes', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Lotes (
        Id VARCHAR(20) NOT NULL PRIMARY KEY,
        ProyectoId VARCHAR(20) NOT NULL,
        ManzanaId VARCHAR(20) NOT NULL,
        Numero NVARCHAR(20) NOT NULL,
        Area DECIMAL(10,2) NOT NULL,
        Precio DECIMAL(12,2) NOT NULL,
        Estado NVARCHAR(30) NOT NULL DEFAULT 'Disponible', -- 'Disponible', 'Reservado', 'Vendido'
        CoordX INT NOT NULL DEFAULT 0,
        CoordY INT NOT NULL DEFAULT 0,
        Agua BIT NOT NULL DEFAULT 1,
        Luz BIT NOT NULL DEFAULT 1,
        Desague BIT NOT NULL DEFAULT 1,
        Internet BIT NOT NULL DEFAULT 1,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_Lotes_Proyectos FOREIGN KEY (ProyectoId) REFERENCES dbo.Proyectos(Id),
        CONSTRAINT FK_Lotes_Manzanas FOREIGN KEY (ManzanaId) REFERENCES dbo.Manzanas(Id)
    );
END
GO

-- Tabla: Clientes (Compradores y prospectos)
IF OBJECT_ID(N'dbo.Clientes', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Clientes (
        Id VARCHAR(20) NOT NULL PRIMARY KEY,
        Nombre NVARCHAR(150) NOT NULL,
        Telefono NVARCHAR(30) NULL,
        Email NVARCHAR(150) NULL,
        ProyectoInteresadoId VARCHAR(20) NULL,
        LoteInteresado NVARCHAR(50) NULL,
        Estado NVARCHAR(50) NOT NULL DEFAULT 'Nuevo', -- 'Interesado', 'Activo', 'Por Firmar', 'Nuevo'
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_Clientes_Proyectos FOREIGN KEY (ProyectoInteresadoId) REFERENCES dbo.Proyectos(Id) ON DELETE SET NULL
    );
END
GO

-- Tabla: Asesores y Usuarios del sistema
IF OBJECT_ID(N'dbo.Asesores', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Asesores (
        Id VARCHAR(20) NOT NULL PRIMARY KEY,
        Nombre NVARCHAR(150) NOT NULL,
        Telefono NVARCHAR(30) NULL,
        Email NVARCHAR(150) NULL,
        TotalVentas INT NOT NULL DEFAULT 0,
        Calificacion DECIMAL(3,1) NOT NULL DEFAULT 5.0,
        Activo BIT NOT NULL DEFAULT 1,
        AvatarUrl NVARCHAR(500) NULL,
        Clave NVARCHAR(100) NOT NULL DEFAULT '123',
        Rol NVARCHAR(50) NOT NULL DEFAULT 'Asesor de Ventas',
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE()
    );
END
ELSE
BEGIN
    IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Asesores') AND name = 'Clave')
        ALTER TABLE dbo.Asesores ADD Clave NVARCHAR(100) NOT NULL DEFAULT '123';
    IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Asesores') AND name = 'Rol')
        ALTER TABLE dbo.Asesores ADD Rol NVARCHAR(50) NOT NULL DEFAULT 'Asesor de Ventas';
END
GO

-- Procedimiento de Autenticación / Login
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Login
    @Email NVARCHAR(150),
    @Password NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl, Rol
    FROM dbo.Asesores
    WHERE Email = @Email AND Clave = @Password AND Activo = 1;
END
GO

-- Tabla: Usuarios (Módulo Registro y Gestión de Usuarios)
IF OBJECT_ID(N'dbo.Usuarios', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Usuarios (
        UsuarioId INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Correo NVARCHAR(150) NOT NULL UNIQUE,
        Celular NVARCHAR(30) NULL,
        Nombres NVARCHAR(100) NOT NULL,
        Apellidos NVARCHAR(100) NOT NULL,
        Clave NVARCHAR(100) NOT NULL DEFAULT '123',
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        Activo BIT NOT NULL DEFAULT 1,
        Perfil NVARCHAR(50) NOT NULL DEFAULT 'Administrador',
        EmpresaId INT NULL CONSTRAINT FK_Usuarios_Empresa FOREIGN KEY REFERENCES dbo.Empresa(Id),
        Empresa NVARCHAR(150) NULL
    );
    CREATE NONCLUSTERED INDEX IX_Usuarios_EmpresaId ON dbo.Usuarios (EmpresaId);
END
GO

-- Usuarios Iniciales Solicitados
IF NOT EXISTS (SELECT 1 FROM dbo.Usuarios WHERE Correo = 'elvisdelaguila@gmail.com')
BEGIN
    INSERT INTO dbo.Usuarios (Correo, Celular, Nombres, Apellidos, Clave, Activo, Perfil, EmpresaId, Empresa)
    VALUES ('elvisdelaguila@gmail.com', '987654321', 'Elvis', 'del Aguila', '123', 1, 'Administrador', 1, 'GeoVentas Inmobiliaria S.A.C.');
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Usuarios WHERE Correo = 'elvis.advisor@appterrenos.com')
BEGIN
    INSERT INTO dbo.Usuarios (Correo, Celular, Nombres, Apellidos, Clave, Activo, Perfil, EmpresaId, Empresa)
    VALUES ('elvis.advisor@appterrenos.com', '987654321', 'Elvis', 'Advisor', '123', 1, 'Asesor', 1, 'GeoVentas Inmobiliaria S.A.C.');
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Asesores WHERE Email = 'elvisdelaguila@gmail.com')
BEGIN
    INSERT INTO dbo.Asesores (Id, Nombre, Telefono, Email, Clave, Rol, Activo, TotalVentas, Calificacion)
    VALUES ('USR-001', 'Elvis del Aguila', '987654321', 'elvisdelaguila@gmail.com', '123', 'Administrador', 1, 5, 5.0);
END
GO

-- Tabla: Pagos (Cuotas y reservas)
IF OBJECT_ID(N'dbo.Pagos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Pagos (
        Id VARCHAR(20) NOT NULL PRIMARY KEY,
        ClienteId VARCHAR(20) NOT NULL,
        NumeroLote NVARCHAR(50) NOT NULL,
        Monto DECIMAL(12,2) NOT NULL,
        FechaPago DATETIME2 NOT NULL DEFAULT GETDATE(),
        MetodoPago NVARCHAR(50) NOT NULL, -- 'Transferencia', 'Tarjeta de Crédito', 'Depósito Bancario', 'Efectivo'
        Concepto NVARCHAR(100) NOT NULL,  -- 'Cuota Inicial', 'Cuota 01', 'Reserva', etc.
        NroOperacion NVARCHAR(50) NULL,
        CONSTRAINT FK_Pagos_Clientes FOREIGN KEY (ClienteId) REFERENCES dbo.Clientes(Id)
    );
END
GO

-- Tabla: ArchivosPlanos (Historial y trazabilidad de planos subidos)
IF OBJECT_ID(N'dbo.ArchivosPlanos', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ArchivosPlanos (
        Id VARCHAR(50) NOT NULL PRIMARY KEY,
        ProyectoId VARCHAR(20) NULL,
        NombreOriginal NVARCHAR(255) NOT NULL,
        NombreInterno NVARCHAR(255) NOT NULL,
        Extension NVARCHAR(20) NOT NULL,
        TamanioBytes BIGINT NOT NULL,
        HashSha256 NVARCHAR(64) NOT NULL,
        UsuarioSubio NVARCHAR(150) NULL,
        FechaSubida DATETIME2 NOT NULL DEFAULT GETDATE(),
        Estado NVARCHAR(50) NOT NULL, -- 'En cola', 'Subiendo', 'Validando', 'Convirtiendo', 'Leyendo', 'Listo', 'Error'
        MensajeError NVARCHAR(MAX) NULL,
        CONSTRAINT FK_ArchivosPlanos_Proyectos FOREIGN KEY (ProyectoId) REFERENCES dbo.Proyectos(Id) ON DELETE SET NULL
    );
END
GO

-- Tabla: PlanillaComisiones (Pago de planilla de comisiones por venta de lotes)
IF OBJECT_ID(N'dbo.PlanillaComisiones', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PlanillaComisiones (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        ProyectoId VARCHAR(20) NOT NULL,
        ProyectoNombre NVARCHAR(150) NOT NULL,
        AsesorId VARCHAR(20) NOT NULL,
        AsesorNombre NVARCHAR(150) NOT NULL,
        ManzanaId VARCHAR(20) NULL,
        ManzanaNombre NVARCHAR(100) NULL,
        LoteId VARCHAR(20) NULL,
        NumeroLote NVARCHAR(50) NULL,
        MontoLote DECIMAL(18,2) NOT NULL DEFAULT 0,
        PorcentajeComision DECIMAL(6,2) NOT NULL DEFAULT 0,
        MontoComision DECIMAL(18,2) NOT NULL,
        FechaVenta DATETIME2 NOT NULL DEFAULT GETDATE(),
        FechaPago DATETIME2 NOT NULL DEFAULT GETDATE(),
        MetodoPago NVARCHAR(50) NOT NULL DEFAULT 'Transferencia',
        NroOperacion NVARCHAR(50) NULL,
        Estado NVARCHAR(30) NOT NULL DEFAULT 'Pagado',
        Observaciones NVARCHAR(500) NULL,
        UsuarioRegistro NVARCHAR(100) NULL,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        Activo BIT NOT NULL DEFAULT 1
    );

    CREATE NONCLUSTERED INDEX IX_PlanillaComisiones_Proyecto ON dbo.PlanillaComisiones(ProyectoId) WHERE Activo = 1;
    CREATE NONCLUSTERED INDEX IX_PlanillaComisiones_Asesor ON dbo.PlanillaComisiones(AsesorId) WHERE Activo = 1;
    CREATE NONCLUSTERED INDEX IX_PlanillaComisiones_FechaVenta ON dbo.PlanillaComisiones(FechaVenta DESC) WHERE Activo = 1;
END
GO

-- Tabla: TramosComision (Configuración de porcentajes de comisión por tramos y montos)
IF OBJECT_ID(N'dbo.TramosComision', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.TramosComision (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Nombre NVARCHAR(100) NOT NULL,
        MontoMinimo DECIMAL(18,2) NOT NULL DEFAULT 0,
        MontoMaximo DECIMAL(18,2) NULL,
        Porcentaje DECIMAL(6,2) NOT NULL,
        ProyectoId VARCHAR(20) NULL,
        ProyectoNombre NVARCHAR(150) NULL,
        Descripcion NVARCHAR(300) NULL,
        Orden INT NOT NULL DEFAULT 1,
        Activo BIT NOT NULL DEFAULT 1,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE()
    );

    INSERT INTO dbo.TramosComision (Nombre, MontoMinimo, MontoMaximo, Porcentaje, Descripcion, Orden, Activo)
    VALUES 
        (N'Tramo Estándar (Hasta S/ 30,000)', 0, 30000, 5.0, N'Comisión del 5% para ventas de lotes de hasta S/ 30,000', 1, 1),
        (N'Tramo Preferente (S/ 30,001 a S/ 80,000)', 30000.01, 80000, 10.0, N'Comisión del 10% para ventas entre S/ 30,001 y S/ 80,000', 2, 1),
        (N'Tramo Premium (Más de S/ 80,000)', 80000.01, NULL, 12.0, N'Comisión del 12% para ventas mayores a S/ 80,000', 3, 1);
END
GO

-- =================================================================================
-- 2. PROCEDIMIENTOS ALMACENADOS CRUD COMPLETOS (SQLHELPER)
-- =================================================================================

-- ---------------------------------------------------------------------------------
-- CRUD: PROYECTOS
-- ---------------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        Id, Titulo, Ubicacion, Descripcion, 
        TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, 
        RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo
    FROM dbo.Proyectos
    WHERE Activo = 1
    ORDER BY FechaRegistro DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        Id, Titulo, Ubicacion, Descripcion, 
        TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, 
        RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo
    FROM dbo.Proyectos
    WHERE Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_Insertar
    @Id VARCHAR(20),
    @Titulo NVARCHAR(150),
    @Ubicacion NVARCHAR(200),
    @Descripcion NVARCHAR(MAX),
    @TotalLotes INT,
    @RangoPrecio NVARCHAR(50),
    @ImagenUrl NVARCHAR(500),
    @AreaTotal NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Proyectos (
        Id, Titulo, Ubicacion, Descripcion, 
        TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, 
        RangoPrecio, ImagenUrl, AreaTotal, Activo
    )
    VALUES (
        @Id, @Titulo, @Ubicacion, @Descripcion, 
        @TotalLotes, 0, 0, @TotalLotes, 
        @RangoPrecio, @ImagenUrl, @AreaTotal, 1
    );
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_Actualizar
    @Id VARCHAR(20),
    @Titulo NVARCHAR(150),
    @Ubicacion NVARCHAR(200),
    @Descripcion NVARCHAR(MAX),
    @RangoPrecio NVARCHAR(50),
    @ImagenUrl NVARCHAR(500),
    @AreaTotal NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Proyectos
    SET Titulo = @Titulo,
        Ubicacion = @Ubicacion,
        Descripcion = @Descripcion,
        RangoPrecio = @RangoPrecio,
        ImagenUrl = @ImagenUrl,
        AreaTotal = @AreaTotal
    WHERE Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Proyectos SET Activo = 0 WHERE Id = @Id;
END
GO

-- ---------------------------------------------------------------------------------
-- CRUD: MANZANAS
-- ---------------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_Manzana_ListarPorProyecto
    @ProyectoId VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, ProyectoId, Nombre, TotalLotes
    FROM dbo.Manzanas
    WHERE ProyectoId = @ProyectoId
    ORDER BY Nombre;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Manzana_Insertar
    @Id VARCHAR(20),
    @ProyectoId VARCHAR(20),
    @Nombre NVARCHAR(100),
    @TotalLotes INT
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Manzanas (Id, ProyectoId, Nombre, TotalLotes)
    VALUES (@Id, @ProyectoId, @Nombre, @TotalLotes);
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Manzana_Actualizar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(100),
    @TotalLotes INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Manzanas
    SET Nombre = @Nombre, TotalLotes = @TotalLotes
    WHERE Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Manzana_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT OFF;

    DECLARE @ProyectoId VARCHAR(20);
    SELECT @ProyectoId = ProyectoId FROM dbo.Manzanas WHERE Id = @Id;

    IF @ProyectoId IS NULL
    BEGIN
        SELECT 0;
        RETURN;
    END

    -- 1. Validar si contiene lotes que NO se deben eliminar (Vendidos o Reservados)
    IF EXISTS (
        SELECT 1 FROM dbo.Lotes l
        WHERE l.ManzanaId = @Id 
          AND LOWER(LTRIM(RTRIM(l.Estado))) IN ('vendido', 'reservado')
    )
    BEGIN
        RAISERROR('No se puede eliminar la manzana porque contiene lotes vendidos o reservados.', 16, 1);
        RETURN;
    END

    BEGIN TRANSACTION;
    BEGIN TRY
        -- 2. Limpiar referencias en IngresosDiarios si las hubiera
        UPDATE dbo.IngresosDiarios SET ManzanaId = NULL WHERE ManzanaId = @Id;

        -- 3. Eliminar lotes disponibles de la manzana
        DELETE FROM dbo.Lotes WHERE ManzanaId = @Id;

        -- 4. Eliminar la manzana
        DELETE FROM dbo.Manzanas WHERE Id = @Id;

        -- 5. Actualizar contadores del proyecto
        UPDATE dbo.Proyectos
        SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
            LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND (LOWER(Estado) = 'disponible' OR LOWER(Estado) = 'libre')),
            LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND LOWER(Estado) = 'reservado'),
            LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND LOWER(Estado) = 'vendido')
        WHERE Id = @ProyectoId;

        COMMIT TRANSACTION;
        SELECT 1;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- ---------------------------------------------------------------------------------
-- CRUD: LOTES
-- ---------------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_Lote_ListarPorProyecto
    @ProyectoId VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        l.Id, l.ProyectoId, l.ManzanaId, m.Nombre AS NombreManzana,
        l.Numero, l.Area, l.Precio, l.Estado,
        l.CoordX, l.CoordY, l.Agua, l.Luz, l.Desague, l.Internet,
        l.FechaRegistro
    FROM dbo.Lotes l
    INNER JOIN dbo.Manzanas m ON l.ManzanaId = m.Id
    WHERE l.ProyectoId = @ProyectoId
    ORDER BY m.Nombre, l.Numero;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lote_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        l.Id, l.ProyectoId, l.ManzanaId, m.Nombre AS NombreManzana,
        l.Numero, l.Area, l.Precio, l.Estado,
        l.CoordX, l.CoordY, l.Agua, l.Luz, l.Desague, l.Internet,
        l.FechaRegistro
    FROM dbo.Lotes l
    INNER JOIN dbo.Manzanas m ON l.ManzanaId = m.Id
    WHERE l.Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lote_Insertar
    @Id VARCHAR(20),
    @ProyectoId VARCHAR(20),
    @ManzanaId VARCHAR(50),
    @Numero NVARCHAR(20),
    @Area DECIMAL(10,2),
    @Precio DECIMAL(12,2),
    @Estado NVARCHAR(30) = 'Disponible',
    @CoordX INT = 0,
    @CoordY INT = 0,
    @Agua BIT = 1,
    @Luz BIT = 1,
    @Desague BIT = 1,
    @Internet BIT = 1
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Resolver o Crear la Manzana automáticamente para evitar errores de Foreign Key
    DECLARE @ResolvedManzanaId VARCHAR(20) = NULL;

    -- Buscar primero por Id exacto en el proyecto
    SELECT TOP 1 @ResolvedManzanaId = Id 
    FROM dbo.Manzanas 
    WHERE ProyectoId = @ProyectoId AND Id = @ManzanaId;

    -- Si no se encontró por Id, buscar por Nombre (ej: "Manzana A" o "A")
    IF @ResolvedManzanaId IS NULL
    BEGIN
        SELECT TOP 1 @ResolvedManzanaId = Id 
        FROM dbo.Manzanas 
        WHERE ProyectoId = @ProyectoId AND (Nombre = @ManzanaId OR Nombre = 'Manzana ' + @ManzanaId);
    END

    -- Si aún no existe, crear la manzana automáticamente en el proyecto
    IF @ResolvedManzanaId IS NULL
    BEGIN
        SET @ResolvedManzanaId = 'm-' + LEFT(@ProyectoId, 4) + '-' + CAST(ABS(CHECKSUM(NEWID())) % 10000 AS VARCHAR(10));
        INSERT INTO dbo.Manzanas (Id, ProyectoId, Nombre, TotalLotes)
        VALUES (@ResolvedManzanaId, @ProyectoId, @ManzanaId, 0);
    END

    -- 2. Asegurar que @Id sea único y no nulo
    IF @Id IS NULL OR LEN(LTRIM(RTRIM(@Id))) = 0
    BEGIN
        SET @Id = 'l-' + CAST(ABS(CHECKSUM(NEWID())) % 1000000 AS VARCHAR(10));
    END

    -- 3. Insertar el Lote en la base de datos
    INSERT INTO dbo.Lotes (
        Id, ProyectoId, ManzanaId, Numero, Area, Precio, Estado,
        CoordX, CoordY, Agua, Luz, Desague, Internet, FechaRegistro
    )
    VALUES (
        @Id, @ProyectoId, @ResolvedManzanaId, @Numero, @Area, @Precio, @Estado,
        @CoordX, @CoordY, @Agua, @Luz, @Desague, @Internet, GETDATE()
    );

    -- 4. Actualizar total de lotes de la manzana
    UPDATE dbo.Manzanas
    SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ResolvedManzanaId)
    WHERE Id = @ResolvedManzanaId;

    -- 5. Actualizar contadores del proyecto
    UPDATE dbo.Proyectos
    SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
        LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Disponible'),
        LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
        LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
    WHERE Id = @ProyectoId;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lote_Actualizar
    @Id VARCHAR(20),
    @Numero NVARCHAR(20),
    @Area DECIMAL(10,2),
    @Precio DECIMAL(12,2),
    @Agua BIT,
    @Luz BIT,
    @Desague BIT,
    @Internet BIT,
    @ManzanaId VARCHAR(20) = NULL,
    @CoordX INT = NULL,
    @CoordY INT = NULL
AS
BEGIN
    SET NOCOUNT OFF;

    DECLARE @OldManzanaId VARCHAR(20);
    SELECT @OldManzanaId = ManzanaId FROM dbo.Lotes WHERE Id = @Id;

    UPDATE dbo.Lotes
    SET Numero = @Numero,
        Area = @Area,
        Precio = @Precio,
        Agua = @Agua,
        Luz = @Luz,
        Desague = @Desague,
        Internet = @Internet,
        ManzanaId = COALESCE(@ManzanaId, ManzanaId),
        CoordX = COALESCE(@CoordX, CoordX),
        CoordY = COALESCE(@CoordY, CoordY)
    WHERE Id = @Id;

    IF @ManzanaId IS NOT NULL AND @ManzanaId <> @OldManzanaId
    BEGIN
        UPDATE dbo.Manzanas
        SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ManzanaId)
        WHERE Id = @ManzanaId;

        IF @OldManzanaId IS NOT NULL
        BEGIN
            UPDATE dbo.Manzanas
            SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @OldManzanaId)
            WHERE Id = @OldManzanaId;
        END
    END

    SELECT 1;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lote_ActualizarEstado
    @Id VARCHAR(20),
    @NuevoEstado NVARCHAR(30)
AS
BEGIN
    SET NOCOUNT ON;
    
    DECLARE @ProyectoId VARCHAR(20);

    SELECT @ProyectoId = ProyectoId FROM dbo.Lotes WHERE Id = @Id;

    IF @ProyectoId IS NOT NULL
    BEGIN
        UPDATE dbo.Lotes
        SET Estado = @NuevoEstado
        WHERE Id = @Id;

        UPDATE dbo.Proyectos
        SET 
            LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Disponible'),
            LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
            LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
        WHERE Id = @ProyectoId;
    END
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lote_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @ProyectoId VARCHAR(20), @ManzanaId VARCHAR(20), @Estado NVARCHAR(30);
    SELECT @ProyectoId = ProyectoId, @ManzanaId = ManzanaId, @Estado = Estado FROM dbo.Lotes WHERE Id = @Id;

    -- Desvincular de ingresos diarios si tuviera referencia
    UPDATE dbo.IngresosDiarios SET LoteId = NULL WHERE LoteId = @Id;

    DELETE FROM dbo.Lotes WHERE Id = @Id;

    IF @ProyectoId IS NOT NULL
    BEGIN
        UPDATE dbo.Proyectos
        SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
            LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Disponible'),
            LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
            LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
        WHERE Id = @ProyectoId;
    END

    IF @ManzanaId IS NOT NULL
    BEGIN
        UPDATE dbo.Manzanas
        SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ManzanaId)
        WHERE Id = @ManzanaId;
    END
END
GO

-- ---------------------------------------------------------------------------------
-- CRUD: CLIENTES
-- ---------------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        c.Id, c.Nombre, c.Telefono, c.Email, 
        c.Dni, c.Direccion,
        c.ProyectoInteresadoId, p.Titulo AS ProyectoInteresadoTitulo,
        c.LoteInteresado, c.Estado, c.AsesorId, c.FechaRegistro,
        COALESCE(c.EmpresaId, e.Id, 1) AS EmpresaId,
        COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS EmpresaNombre,
        COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Clientes c
    LEFT JOIN dbo.Proyectos p ON c.ProyectoInteresadoId = p.Id
    LEFT JOIN dbo.Empresa e ON c.EmpresaId = e.Id
    ORDER BY c.FechaRegistro DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        c.Id, c.Nombre, c.Telefono, c.Email, 
        c.Dni, c.Direccion,
        c.ProyectoInteresadoId, p.Titulo AS ProyectoInteresadoTitulo,
        c.LoteInteresado, c.Estado, c.AsesorId, c.FechaRegistro,
        COALESCE(c.EmpresaId, e.Id, 1) AS EmpresaId,
        COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS EmpresaNombre,
        COALESCE(c.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Clientes c
    LEFT JOIN dbo.Proyectos p ON c.ProyectoInteresadoId = p.Id
    LEFT JOIN dbo.Empresa e ON c.EmpresaId = e.Id
    WHERE c.Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Insertar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Dni NVARCHAR(30) = NULL,
    @Direccion NVARCHAR(250) = NULL,
    @ProyectoInteresadoId VARCHAR(20) = NULL,
    @LoteInteresado NVARCHAR(50) = NULL,
    @Estado NVARCHAR(50) = N'Interesado',
    @AsesorId VARCHAR(50) = NULL,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Estado IS NULL OR LTRIM(RTRIM(@Estado)) = ''
        SET @Estado = N'Interesado';

    -- Validar que ProyectoInteresadoId exista en dbo.Proyectos para prevenir error FK
    IF @ProyectoInteresadoId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @ProyectoInteresadoId)
        SET @ProyectoInteresadoId = NULL;

    -- Asignar empresa por defecto si viene NULL
    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = Id, @Empresa = Nombre FROM dbo.Empresa ORDER BY Id;
    END
    ELSE IF @Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = ''
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    INSERT INTO dbo.Clientes (
        Id, Nombre, Telefono, Email, Dni, Direccion, 
        ProyectoInteresadoId, LoteInteresado, Estado, AsesorId, 
        FechaRegistro, EmpresaId, Empresa
    )
    VALUES (
        @Id, @Nombre, @Telefono, @Email, @Dni, @Direccion, 
        @ProyectoInteresadoId, @LoteInteresado, @Estado, @AsesorId, 
        dbo.fn_GetSystemDate(), @EmpresaId, @Empresa
    );

    SELECT @Id AS Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Actualizar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Dni NVARCHAR(30) = NULL,
    @Direccion NVARCHAR(250) = NULL,
    @ProyectoInteresadoId VARCHAR(20) = NULL,
    @LoteInteresado NVARCHAR(50) = NULL,
    @Estado NVARCHAR(50) = N'Interesado',
    @AsesorId VARCHAR(50) = NULL,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Estado IS NULL OR LTRIM(RTRIM(@Estado)) = ''
        SET @Estado = N'Interesado';

    -- Validar que ProyectoInteresadoId exista en dbo.Proyectos para prevenir error FK
    IF @ProyectoInteresadoId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @ProyectoInteresadoId)
        SET @ProyectoInteresadoId = NULL;

    -- Resolver nombre de empresa si viene EmpresaId
    IF @EmpresaId IS NOT NULL AND (@Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = '')
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    UPDATE dbo.Clientes
    SET Nombre = @Nombre,
        Telefono = @Telefono,
        Email = @Email,
        Dni = @Dni,
        Direccion = @Direccion,
        ProyectoInteresadoId = @ProyectoInteresadoId,
        LoteInteresado = @LoteInteresado,
        Estado = @Estado,
        AsesorId = COALESCE(@AsesorId, AsesorId),
        EmpresaId = COALESCE(@EmpresaId, EmpresaId, 1),
        Empresa = COALESCE(@Empresa, Empresa)
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Clientes WHERE Id = @Id;
END
GO

-- ---------------------------------------------------------------------------------
-- CRUD: ASESORES Y USUARIOS
-- ---------------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Listar
    @EmpresaId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        a.Id, 
        a.Nombre, 
        a.Telefono, 
        a.Email, 
        a.TotalVentas, 
        a.Calificacion, 
        a.Activo, 
        a.AvatarUrl, 
        a.Clave, 
        a.Rol, 
        a.FechaRegistro,
        a.Dni,
        COALESCE(a.EmpresaId, e.Id, 1) AS EmpresaId,
        COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS EmpresaNombre,
        COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Asesores a
    LEFT JOIN dbo.Empresa e ON a.EmpresaId = e.Id
    WHERE (@EmpresaId IS NULL OR a.EmpresaId = @EmpresaId)
    ORDER BY a.Nombre ASC;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        a.Id, 
        a.Nombre, 
        a.Telefono, 
        a.Email, 
        a.TotalVentas, 
        a.Calificacion, 
        a.Activo, 
        a.AvatarUrl, 
        a.Clave, 
        a.Rol, 
        a.FechaRegistro,
        a.Dni,
        COALESCE(a.EmpresaId, e.Id, 1) AS EmpresaId,
        COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS EmpresaNombre,
        COALESCE(a.Empresa, e.Nombre, N'Inmobiliaria Geoventas') AS Empresa
    FROM dbo.Asesores a
    LEFT JOIN dbo.Empresa e ON a.EmpresaId = e.Id
    WHERE a.Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Insertar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @AvatarUrl NVARCHAR(500) = NULL,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL,
    @Dni NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Asignar empresa por defecto si viene NULL
    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = Id, @Empresa = Nombre FROM dbo.Empresa ORDER BY Id;
    END
    ELSE IF @Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = ''
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    INSERT INTO dbo.Asesores (
        Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, 
        AvatarUrl, EmpresaId, Empresa, Dni
    )
    VALUES (
        @Id, @Nombre, @Telefono, @Email, 0, 5.0, 1, 
        @AvatarUrl, @EmpresaId, @Empresa, @Dni
    );

    SELECT @Id AS Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Actualizar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Activo BIT = 1,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL,
    @Dni NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Resolver nombre de empresa si viene EmpresaId
    IF @EmpresaId IS NOT NULL AND (@Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = '')
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    UPDATE dbo.Asesores
    SET Nombre = @Nombre,
        Telefono = @Telefono,
        Email = @Email,
        Activo = COALESCE(@Activo, Activo),
        EmpresaId = COALESCE(@EmpresaId, EmpresaId, 1),
        Empresa = COALESCE(@Empresa, Empresa),
        Dni = COALESCE(@Dni, Dni)
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_CambiarEstado
    @Id VARCHAR(20),
    @Activo BIT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Asesores SET Activo = @Activo WHERE Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Asesores WHERE Id = @Id;
END
GO

-- ---------------------------------------------------------------------------------
-- CRUD: PAGOS
-- ---------------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_Pago_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        p.Id, p.ClienteId, c.Nombre AS ClienteNombre,
        p.NumeroLote, p.Monto, p.FechaPago,
        p.MetodoPago, p.Concepto, p.NroOperacion
    FROM dbo.Pagos p
    INNER JOIN dbo.Clientes c ON p.ClienteId = c.Id
    ORDER BY p.FechaPago DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Pago_Registrar
    @Id VARCHAR(20),
    @ClienteId VARCHAR(20),
    @NumeroLote NVARCHAR(50),
    @Monto DECIMAL(12,2),
    @MetodoPago NVARCHAR(50),
    @Concepto NVARCHAR(100),
    @NroOperacion NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Pagos (Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion)
    VALUES (@Id, @ClienteId, @NumeroLote, @Monto, GETDATE(), @MetodoPago, @Concepto, @NroOperacion);
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Pago_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Pagos WHERE Id = @Id;
END
GO

-- ---------------------------------------------------------------------------------
-- RESUMEN DASHBOARD
-- ---------------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_Dashboard_Resumen
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        (SELECT COUNT(1) FROM dbo.Proyectos WHERE Activo = 1) AS TotalProyectos,
        (SELECT COUNT(1) FROM dbo.Lotes) AS TotalLotes,
        (SELECT COUNT(1) FROM dbo.Lotes WHERE Estado = 'Disponible') AS LotesDisponibles,
        (SELECT COUNT(1) FROM dbo.Lotes WHERE Estado = 'Reservado') AS LotesReservados,
        (SELECT COUNT(1) FROM dbo.Lotes WHERE Estado = 'Vendido') AS LotesVendidos,
        (SELECT COUNT(1) FROM dbo.Clientes) AS TotalClientes,
        (SELECT ISNULL(SUM(Monto), 0) FROM dbo.Pagos) AS TotalRecaudado;
END
GO

-- ---------------------------------------------------------------------------------
-- GESTIÓN DE PLANOS Y ARCHIVOS CAD
-- ---------------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_ArchivoPlano_Insertar
    @Id VARCHAR(50),
    @ProyectoId VARCHAR(20) = NULL,
    @NombreOriginal NVARCHAR(255),
    @NombreInterno NVARCHAR(255),
    @Extension NVARCHAR(20),
    @TamanioBytes BIGINT,
    @HashSha256 NVARCHAR(64),
    @UsuarioSubio NVARCHAR(150) = NULL,
    @Estado NVARCHAR(50),
    @MensajeError NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.ArchivosPlanos (
        Id, ProyectoId, NombreOriginal, NombreInterno, Extension,
        TamanioBytes, HashSha256, UsuarioSubio, FechaSubida, Estado, MensajeError
    )
    VALUES (
        @Id, @ProyectoId, @NombreOriginal, @NombreInterno, @Extension,
        @TamanioBytes, @HashSha256, @UsuarioSubio, GETDATE(), @Estado, @MensajeError
    );
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_ArchivoPlano_ActualizarEstado
    @Id VARCHAR(50),
    @Estado NVARCHAR(50),
    @MensajeError NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.ArchivosPlanos
    SET Estado = @Estado,
        MensajeError = @MensajeError
    WHERE Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_ArchivoPlano_ObtenerPorId
    @Id VARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, ProyectoId, NombreOriginal, NombreInterno, Extension,
           TamanioBytes, HashSha256, UsuarioSubio, FechaSubida, Estado, MensajeError
    FROM dbo.ArchivosPlanos
    WHERE Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_ArchivoPlano_BuscarPorHashProyecto
    @HashSha256 NVARCHAR(64),
    @ProyectoId VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP 1 Id, ProyectoId, NombreOriginal, NombreInterno, Extension,
                 TamanioBytes, HashSha256, UsuarioSubio, FechaSubida, Estado, MensajeError
    FROM dbo.ArchivosPlanos
    WHERE HashSha256 = @HashSha256
      AND (@ProyectoId IS NULL OR ProyectoId = @ProyectoId);
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_ArchivoPlano_ListarPorProyecto
    @ProyectoId VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, ProyectoId, NombreOriginal, NombreInterno, Extension,
           TamanioBytes, HashSha256, UsuarioSubio, FechaSubida, Estado, MensajeError
    FROM dbo.ArchivosPlanos
    WHERE ProyectoId = @ProyectoId
    ORDER BY FechaSubida DESC;
END
GO

-- =================================================================================
-- 3. DATOS INICIALES (SEED DATA DEL MOCKUP DE LA APP)
-- =================================================================================

-- Insertar Proyectos iniciales
IF NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = 'p1')
BEGIN
    INSERT INTO dbo.Proyectos (Id, Titulo, Ubicacion, Descripcion, TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, RangoPrecio, ImagenUrl, AreaTotal)
    VALUES 
    ('p1', 'Portal del Sol', 'Cieneguilla, Lima', 'Exclusivo condominio campestre con sol todo el año, seguridad 24/7 y áreas comunes premium.', 120, 85, 15, 20, '$35,000 - $68,000', 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80', '45,000 m²'),
    ('p2', 'Praderas del Viento', 'Chaclacayo, Lima', 'Lotes residenciales listos para construir, rodeados de naturaleza con vista panorámica al valle.', 80, 42, 8, 30, '$28,000 - $52,000', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=80', '28,000 m²'),
    ('p3', 'Bosques Verdes', 'Oxapampa, Pasco', 'Lotes ecológicos en la selva central, ideales para cabañas de campo con servicios eco-amigables.', 50, 15, 5, 30, '$20,000 - $40,000', 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=600&q=80', '35,000 m²');
END
GO

-- Insertar Manzanas
IF NOT EXISTS (SELECT 1 FROM dbo.Manzanas WHERE Id = 'm-A')
BEGIN
    INSERT INTO dbo.Manzanas (Id, ProyectoId, Nombre, TotalLotes)
    VALUES
    ('m-A', 'p1', 'Manzana A', 40),
    ('m-B', 'p1', 'Manzana B', 40),
    ('m-C', 'p1', 'Manzana C', 40),
    ('m-p2-A', 'p2', 'Manzana A', 40),
    ('m-p2-B', 'p2', 'Manzana B', 40);
END
GO

-- Insertar Lotes de muestra
IF NOT EXISTS (SELECT 1 FROM dbo.Lotes WHERE Id = 'l1')
BEGIN
    INSERT INTO dbo.Lotes (Id, ProyectoId, ManzanaId, Numero, Area, Precio, Estado, CoordX, CoordY, Agua, Luz, Desague, Internet)
    VALUES
    ('l1', 'p1', 'm-A', '101', 120.00, 36000.00, 'Disponible', 50, 80, 1, 1, 1, 1),
    ('l2', 'p1', 'm-A', '102', 120.00, 36000.00, 'Vendido', 120, 80, 1, 1, 1, 0),
    ('l3', 'p1', 'm-A', '103', 150.00, 45000.00, 'Reservado', 190, 80, 1, 1, 1, 1),
    ('l4', 'p1', 'm-A', '104', 150.00, 45000.00, 'Disponible', 260, 80, 1, 1, 1, 1),
    ('l5', 'p1', 'm-A', '105', 200.00, 60000.00, 'Disponible', 330, 80, 1, 1, 1, 1),
    ('l6', 'p1', 'm-B', '201', 120.00, 38000.00, 'Vendido', 50, 160, 1, 1, 1, 0),
    ('l7', 'p1', 'm-B', '202', 120.00, 38000.00, 'Disponible', 120, 160, 1, 1, 1, 1),
    ('l8', 'p1', 'm-B', '203', 130.00, 41000.00, 'Reservado', 190, 160, 1, 1, 1, 1),
    ('l9', 'p1', 'm-B', '204', 130.00, 41000.00, 'Disponible', 260, 160, 1, 1, 1, 1),
    ('l10', 'p2', 'm-p2-A', '101', 160.00, 32000.00, 'Disponible', 50, 100, 1, 1, 0, 0),
    ('l11', 'p2', 'm-p2-A', '102', 180.00, 36000.00, 'Vendido', 130, 100, 1, 1, 1, 0),
    ('l12', 'p2', 'm-p2-A', '103', 200.00, 40000.00, 'Disponible', 210, 100, 1, 1, 1, 1);
END
GO

-- Insertar Clientes
IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'c1')
BEGIN
    INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado)
    VALUES
    ('c1', 'Carlos Mendoza', '+51 987 654 321', 'carlos.m@gmail.com', 'p1', '103', 'Interesado'),
    ('c2', 'Ana Sofía Torres', '+51 912 345 678', 'ana.torres@hotmail.com', 'p1', '102', 'Activo'),
    ('c3', 'Ricardo Guerrero', '+51 955 888 777', 'rguerrero@outlook.com', 'p2', '102', 'Por Firmar'),
    ('c4', 'María Elena Prado', '+51 944 123 456', 'maria.prado@gmail.com', 'p3', 'N/A', 'Nuevo');
END
GO

-- Insertar Asesores
IF NOT EXISTS (SELECT 1 FROM dbo.Asesores WHERE Id = 'a1')
BEGIN
    INSERT INTO dbo.Asesores (Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl, Clave, Rol)
    VALUES
    ('a1', 'Elvis del Aguila', '+51 999 111 222', 'elvis.advisor@appterrenos.com', 18, 4.9, 1, 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80', '123', 'Administrador'),
    ('a2', 'Lucía Fernández', '+51 988 222 333', 'lucia.f@appterrenos.com', 12, 4.7, 1, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80', '123', 'Asesor de Ventas'),
    ('a3', 'Roberto Valdivia', '+51 977 333 444', 'roberto.v@appterrenos.com', 8, 4.5, 0, 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=80&q=80', '123', 'Asesor de Ventas');
END
GO

-- Insertar Pagos
IF NOT EXISTS (SELECT 1 FROM dbo.Pagos WHERE Id = 'pay1')
BEGIN
    INSERT INTO dbo.Pagos (Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion)
    VALUES
    ('pay1', 'c2', '102', 15000.00, '2026-08-10', 'Transferencia', 'Cuota Inicial', 'OP-774812'),
    ('pay2', 'c2', '102', 1200.00, '2026-08-20', 'Tarjeta de Crédito', 'Cuota 01', 'OP-882319'),
    ('pay3', 'c3', '102 (P2)', 8000.00, '2026-08-15', 'Depósito Bancario', 'Reserva', 'OP-991204');
END
GO

-- =================================================================================
-- Tabla: IngresosDiarios (Tesorería y Registro de Ingresos)
-- =================================================================================
IF OBJECT_ID(N'dbo.IngresosDiarios', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.IngresosDiarios (
        Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        Fecha DATETIME2(7) NOT NULL,
        Descripcion NVARCHAR(250) NOT NULL,
        Monto DECIMAL(18,2) NOT NULL,
        MetodoPago NVARCHAR(50) NOT NULL DEFAULT 'Efectivo',
        ProyectoId VARCHAR(20) NULL,
        ManzanaId VARCHAR(20) NULL,
        LoteId VARCHAR(20) NULL,
        ClienteId VARCHAR(20) NULL,
        NumeroOperacion NVARCHAR(50) NULL,
        UsuarioRegistro NVARCHAR(100) NOT NULL DEFAULT 'Sistema',
        FechaCreacion DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        EsEliminado BIT NOT NULL DEFAULT 0,
        FechaEliminacion DATETIME2(7) NULL,
        UsuarioEliminacion NVARCHAR(100) NULL,
        MotivoEliminacion NVARCHAR(250) NULL,
        CONSTRAINT CK_IngresosDiarios_Monto CHECK (Monto > 0),
        CONSTRAINT FK_IngresosDiarios_Proyectos FOREIGN KEY (ProyectoId) REFERENCES dbo.Proyectos(Id) ON DELETE SET NULL,
        CONSTRAINT FK_IngresosDiarios_Manzanas FOREIGN KEY (ManzanaId) REFERENCES dbo.Manzanas(Id) ON DELETE NO ACTION,
        CONSTRAINT FK_IngresosDiarios_Lotes FOREIGN KEY (LoteId) REFERENCES dbo.Lotes(Id) ON DELETE SET NULL,
        CONSTRAINT FK_IngresosDiarios_Clientes FOREIGN KEY (ClienteId) REFERENCES dbo.Clientes(Id) ON DELETE SET NULL
    );

    CREATE NONCLUSTERED INDEX IX_IngresosDiarios_Fecha ON dbo.IngresosDiarios(Fecha DESC) INCLUDE (Monto, MetodoPago) WHERE EsEliminado = 0;
    CREATE NONCLUSTERED INDEX IX_IngresosDiarios_Proyecto ON dbo.IngresosDiarios(ProyectoId) WHERE EsEliminado = 0;
    CREATE NONCLUSTERED INDEX IX_IngresosDiarios_Cliente ON dbo.IngresosDiarios(ClienteId) WHERE EsEliminado = 0;
    CREATE NONCLUSTERED INDEX IX_IngresosDiarios_Operacion ON dbo.IngresosDiarios(MetodoPago, NumeroOperacion, Fecha) WHERE EsEliminado = 0 AND NumeroOperacion IS NOT NULL;
END
GO

