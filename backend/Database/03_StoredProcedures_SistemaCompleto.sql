-- =================================================================================
-- PROCEDIMIENTOS ALMACENADOS PARA EL SISTEMA COMPLETO: AppTerrenosDB
-- 100% STORED PROCEDURES (Eliminación de consultas sueltas / CommandType.Text)
-- =================================================================================

-- 1. PROVINCIAS
CREATE OR ALTER PROCEDURE dbo.sp_Provincia_Listar
    @Activo BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT p.Id, p.Nombre, p.Codigo, p.Departamento, p.Activo, p.FechaRegistro,
           (SELECT COUNT(1) FROM dbo.Distritos d WHERE d.ProvinciaId = p.Id AND d.Activo = 1) AS TotalDistritos
    FROM dbo.Provincias p
    WHERE (@Activo IS NULL OR p.Activo = @Activo)
    ORDER BY p.Nombre ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Provincia_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT p.Id, p.Nombre, p.Codigo, p.Departamento, p.Activo, p.FechaRegistro,
           (SELECT COUNT(1) FROM dbo.Distritos d WHERE d.ProvinciaId = p.Id AND d.Activo = 1) AS TotalDistritos
    FROM dbo.Provincias p
    WHERE p.Id = @Id;
END;    
GO

CREATE OR ALTER PROCEDURE dbo.sp_Provincia_Insertar
    @Nombre NVARCHAR(100),
    @Codigo NVARCHAR(20) = NULL,
    @Departamento NVARCHAR(100) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Provincias (Nombre, Codigo, Departamento, Activo, FechaRegistro)
    VALUES (@Nombre, @Codigo, @Departamento, @Activo, GETDATE());

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Provincia_Actualizar
    @Id INT,
    @Nombre NVARCHAR(100),
    @Codigo NVARCHAR(20) = NULL,
    @Departamento NVARCHAR(100) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Provincias
    SET Nombre = @Nombre,
        Codigo = @Codigo,
        Departamento = @Departamento,
        Activo = @Activo
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Provincia_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Ciudades WHERE DistritoId IN (SELECT Id FROM dbo.Distritos WHERE ProvinciaId = @Id);
    DELETE FROM dbo.Distritos WHERE ProvinciaId = @Id;
    DELETE FROM dbo.Provincias WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 2. DISTRITOS
CREATE OR ALTER PROCEDURE dbo.sp_Distrito_Listar
    @ProvinciaId INT = NULL,
    @Activo BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT d.Id, d.ProvinciaId, p.Nombre AS ProvinciaNombre, d.Nombre, d.Codigo, d.Activo, d.FechaRegistro,
           (SELECT COUNT(1) FROM dbo.Ciudades c WHERE c.DistritoId = d.Id AND c.Activo = 1) AS TotalCiudades
    FROM dbo.Distritos d
    INNER JOIN dbo.Provincias p ON p.Id = d.ProvinciaId
    WHERE (@ProvinciaId IS NULL OR d.ProvinciaId = @ProvinciaId)
      AND (@Activo IS NULL OR d.Activo = @Activo)
    ORDER BY p.Nombre ASC, d.Nombre ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Distrito_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT d.Id, d.ProvinciaId, p.Nombre AS ProvinciaNombre, d.Nombre, d.Codigo, d.Activo, d.FechaRegistro,
           (SELECT COUNT(1) FROM dbo.Ciudades c WHERE c.DistritoId = d.Id AND c.Activo = 1) AS TotalCiudades
    FROM dbo.Distritos d
    INNER JOIN dbo.Provincias p ON p.Id = d.ProvinciaId
    WHERE d.Id = @Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Distrito_Insertar
    @ProvinciaId INT,
    @Nombre NVARCHAR(100),
    @Codigo NVARCHAR(20) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Distritos (ProvinciaId, Nombre, Codigo, Activo, FechaRegistro)
    VALUES (@ProvinciaId, @Nombre, @Codigo, @Activo, GETDATE());

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Distrito_Actualizar
    @Id INT,
    @ProvinciaId INT,
    @Nombre NVARCHAR(100),
    @Codigo NVARCHAR(20) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Distritos
    SET ProvinciaId = @ProvinciaId,
        Nombre = @Nombre,
        Codigo = @Codigo,
        Activo = @Activo
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Distrito_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Ciudades WHERE DistritoId = @Id;
    DELETE FROM dbo.Distritos WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 3. CIUDADES
CREATE OR ALTER PROCEDURE dbo.sp_Ciudad_Listar
    @DistritoId INT = NULL,
    @ProvinciaId INT = NULL,
    @Activo BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT c.Id, c.DistritoId, d.Nombre AS DistritoNombre, d.ProvinciaId, p.Nombre AS ProvinciaNombre,
           c.Nombre, c.CodigoPostal, c.Activo, c.FechaRegistro
    FROM dbo.Ciudades c
    INNER JOIN dbo.Distritos d ON d.Id = c.DistritoId
    INNER JOIN dbo.Provincias p ON p.Id = d.ProvinciaId
    WHERE (@DistritoId IS NULL OR c.DistritoId = @DistritoId)
      AND (@ProvinciaId IS NULL OR d.ProvinciaId = @ProvinciaId)
      AND (@Activo IS NULL OR c.Activo = @Activo)
    ORDER BY p.Nombre ASC, d.Nombre ASC, c.Nombre ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Ciudad_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT c.Id, c.DistritoId, d.Nombre AS DistritoNombre, d.ProvinciaId, p.Nombre AS ProvinciaNombre,
           c.Nombre, c.CodigoPostal, c.Activo, c.FechaRegistro
    FROM dbo.Ciudades c
    INNER JOIN dbo.Distritos d ON d.Id = c.DistritoId
    INNER JOIN dbo.Provincias p ON p.Id = d.ProvinciaId
    WHERE c.Id = @Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Ciudad_Insertar
    @DistritoId INT,
    @Nombre NVARCHAR(100),
    @CodigoPostal NVARCHAR(20) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro)
    VALUES (@DistritoId, @Nombre, @CodigoPostal, @Activo, GETDATE());

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Ciudad_Actualizar
    @Id INT,
    @DistritoId INT,
    @Nombre NVARCHAR(100),
    @CodigoPostal NVARCHAR(20) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Ciudades
    SET DistritoId = @DistritoId,
        Nombre = @Nombre,
        CodigoPostal = @CodigoPostal,
        Activo = @Activo
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Ciudad_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Ciudades WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 4. PLANILLA DE COMISIONES
CREATE OR ALTER PROCEDURE dbo.sp_PlanillaComision_Listar
    @ProyectoId VARCHAR(20) = NULL,
    @AsesorId VARCHAR(50) = NULL,
    @Estado NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, ProyectoId, ProyectoNombre, AsesorId, AsesorNombre,
           ManzanaId, ManzanaNombre, LoteId, NumeroLote,
           MontoLote, PorcentajeComision, MontoComision,
           FechaVenta, FechaPago, MetodoPago, NroOperacion,
           Estado, Observaciones, UsuarioRegistro, FechaRegistro, Activo
    FROM dbo.PlanillaComisiones
    WHERE Activo = 1
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR @ProyectoId = 'todos' OR ProyectoId = @ProyectoId)
      AND (@AsesorId IS NULL OR @AsesorId = '' OR @AsesorId = 'todos' OR AsesorId = @AsesorId)
      AND (@Estado IS NULL OR @Estado = '' OR @Estado = 'todos' OR Estado = @Estado)
    ORDER BY FechaPago DESC, FechaVenta DESC, Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PlanillaComision_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, ProyectoId, ProyectoNombre, AsesorId, AsesorNombre,
           ManzanaId, ManzanaNombre, LoteId, NumeroLote,
           MontoLote, PorcentajeComision, MontoComision,
           FechaVenta, FechaPago, MetodoPago, NroOperacion,
           Estado, Observaciones, UsuarioRegistro, FechaRegistro, Activo
    FROM dbo.PlanillaComisiones
    WHERE Id = @Id AND Activo = 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PlanillaComision_Insertar
    @ProyectoId VARCHAR(20),
    @ProyectoNombre NVARCHAR(150),
    @AsesorId VARCHAR(50),
    @AsesorNombre NVARCHAR(150),
    @ManzanaId VARCHAR(20) = NULL,
    @ManzanaNombre NVARCHAR(100) = NULL,
    @LoteId VARCHAR(20) = NULL,
    @NumeroLote NVARCHAR(50) = NULL,
    @MontoLote DECIMAL(18,2),
    @PorcentajeComision DECIMAL(6,2),
    @MontoComision DECIMAL(18,2),
    @FechaVenta DATETIME2,
    @FechaPago DATETIME2,
    @MetodoPago NVARCHAR(50) = 'Transferencia',
    @NroOperacion NVARCHAR(50) = NULL,
    @Estado NVARCHAR(30) = 'Pagado',
    @Observaciones NVARCHAR(500) = NULL,
    @UsuarioRegistro NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.PlanillaComisiones (
        ProyectoId, ProyectoNombre, AsesorId, AsesorNombre,
        ManzanaId, ManzanaNombre, LoteId, NumeroLote,
        MontoLote, PorcentajeComision, MontoComision,
        FechaVenta, FechaPago, MetodoPago, NroOperacion,
        Estado, Observaciones, UsuarioRegistro, FechaRegistro, Activo
    )
    VALUES (
        @ProyectoId, @ProyectoNombre, @AsesorId, @AsesorNombre,
        @ManzanaId, @ManzanaNombre, @LoteId, @NumeroLote,
        @MontoLote, @PorcentajeComision, @MontoComision,
        @FechaVenta, @FechaPago, @MetodoPago, @NroOperacion,
        @Estado, @Observaciones, @UsuarioRegistro, GETDATE(), 1
    );

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PlanillaComision_Actualizar
    @Id INT,
    @ProyectoId VARCHAR(20),
    @ProyectoNombre NVARCHAR(150),
    @AsesorId VARCHAR(50),
    @AsesorNombre NVARCHAR(150),
    @ManzanaId VARCHAR(20) = NULL,
    @ManzanaNombre NVARCHAR(100) = NULL,
    @LoteId VARCHAR(20) = NULL,
    @NumeroLote NVARCHAR(50) = NULL,
    @MontoLote DECIMAL(18,2),
    @PorcentajeComision DECIMAL(6,2),
    @MontoComision DECIMAL(18,2),
    @FechaVenta DATETIME2,
    @FechaPago DATETIME2,
    @MetodoPago NVARCHAR(50),
    @NroOperacion NVARCHAR(50) = NULL,
    @Estado NVARCHAR(30),
    @Observaciones NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.PlanillaComisiones
    SET ProyectoId = @ProyectoId,
        ProyectoNombre = @ProyectoNombre,
        AsesorId = @AsesorId,
        AsesorNombre = @AsesorNombre,
        ManzanaId = @ManzanaId,
        ManzanaNombre = @ManzanaNombre,
        LoteId = @LoteId,
        NumeroLote = @NumeroLote,
        MontoLote = @MontoLote,
        PorcentajeComision = @PorcentajeComision,
        MontoComision = @MontoComision,
        FechaVenta = @FechaVenta,
        FechaPago = @FechaPago,
        MetodoPago = @MetodoPago,
        NroOperacion = @NroOperacion,
        Estado = @Estado,
        Observaciones = @Observaciones
    WHERE Id = @Id AND Activo = 1;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PlanillaComision_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.PlanillaComisiones
    SET Activo = 0
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_PlanillaComision_Resumen
    @ProyectoId VARCHAR(20) = NULL,
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        ISNULL(SUM(CASE WHEN Estado = 'Pagado' THEN MontoComision ELSE 0 END), 0) AS TotalComisionesPagadas,
        ISNULL(SUM(CASE WHEN Estado != 'Pagado' THEN MontoComision ELSE 0 END), 0) AS TotalComisionesPendientes,
        ISNULL(SUM(MontoLote), 0) AS TotalMontoVentasLotes,
        COUNT(1) AS TotalRegistros,
        COUNT(DISTINCT AsesorId) AS TotalAsesoresBeneficiados
    FROM dbo.PlanillaComisiones
    WHERE Activo = 1
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR @ProyectoId = 'todos' OR ProyectoId = @ProyectoId)
      AND (@AsesorId IS NULL OR @AsesorId = '' OR @AsesorId = 'todos' OR AsesorId = @AsesorId);
END;
GO

-- 5. TRAMOS DE COMISION
CREATE OR ALTER PROCEDURE dbo.sp_TramoComision_Listar
    @ProyectoId VARCHAR(20) = NULL,
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Nombre, MontoMinimo, MontoMaximo, Porcentaje, 
           ProyectoId, ProyectoNombre, AsesorId, AsesorNombre, 
           Descripcion, Orden, Activo, FechaRegistro
    FROM dbo.TramosComision
    WHERE Activo = 1
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR @ProyectoId = 'todos' OR ProyectoId = @ProyectoId OR ProyectoId IS NULL)
      AND (@AsesorId IS NULL OR @AsesorId = '' OR @AsesorId = 'todos' OR AsesorId = @AsesorId OR AsesorId IS NULL)
    ORDER BY Orden ASC, MontoMinimo ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TramoComision_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Nombre, MontoMinimo, MontoMaximo, Porcentaje, 
           ProyectoId, ProyectoNombre, AsesorId, AsesorNombre, 
           Descripcion, Orden, Activo, FechaRegistro
    FROM dbo.TramosComision
    WHERE Id = @Id AND Activo = 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TramoComision_ObtenerParaMonto
    @Monto DECIMAL(18,2),
    @ProyectoId VARCHAR(20) = NULL,
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP 1 Id, Nombre, MontoMinimo, MontoMaximo, Porcentaje, 
                 ProyectoId, ProyectoNombre, AsesorId, AsesorNombre, 
                 Descripcion, Orden, Activo, FechaRegistro
    FROM dbo.TramosComision
    WHERE Activo = 1
      AND MontoMinimo <= @Monto
      AND (MontoMaximo IS NULL OR MontoMaximo >= @Monto)
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR @ProyectoId = 'todos' OR ProyectoId = @ProyectoId OR ProyectoId IS NULL)
      AND (@AsesorId IS NULL OR @AsesorId = '' OR @AsesorId = 'todos' OR AsesorId = @AsesorId OR AsesorId IS NULL)
    ORDER BY 
        CASE WHEN AsesorId IS NOT NULL THEN 0 ELSE 1 END,
        CASE WHEN ProyectoId IS NOT NULL THEN 0 ELSE 1 END,
        Orden ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TramoComision_Insertar
    @Nombre NVARCHAR(100),
    @MontoMinimo DECIMAL(18,2),
    @MontoMaximo DECIMAL(18,2) = NULL,
    @Porcentaje DECIMAL(6,2),
    @ProyectoId VARCHAR(20) = NULL,
    @ProyectoNombre NVARCHAR(150) = NULL,
    @AsesorId VARCHAR(50) = NULL,
    @AsesorNombre NVARCHAR(150) = NULL,
    @Descripcion NVARCHAR(300) = NULL,
    @Orden INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.TramosComision (
        Nombre, MontoMinimo, MontoMaximo, Porcentaje, 
        ProyectoId, ProyectoNombre, AsesorId, AsesorNombre, 
        Descripcion, Orden, Activo, FechaRegistro
    )
    VALUES (
        @Nombre, @MontoMinimo, @MontoMaximo, @Porcentaje, 
        @ProyectoId, @ProyectoNombre, @AsesorId, @AsesorNombre, 
        @Descripcion, @Orden, 1, GETDATE()
    );

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TramoComision_Actualizar
    @Id INT,
    @Nombre NVARCHAR(100),
    @MontoMinimo DECIMAL(18,2),
    @MontoMaximo DECIMAL(18,2) = NULL,
    @Porcentaje DECIMAL(6,2),
    @ProyectoId VARCHAR(20) = NULL,
    @ProyectoNombre NVARCHAR(150) = NULL,
    @AsesorId VARCHAR(50) = NULL,
    @AsesorNombre NVARCHAR(150) = NULL,
    @Descripcion NVARCHAR(300) = NULL,
    @Orden INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.TramosComision
    SET Nombre = @Nombre,
        MontoMinimo = @MontoMinimo,
        MontoMaximo = @MontoMaximo,
        Porcentaje = @Porcentaje,
        ProyectoId = @ProyectoId,
        ProyectoNombre = @ProyectoNombre,
        AsesorId = @AsesorId,
        AsesorNombre = @AsesorNombre,
        Descripcion = @Descripcion,
        Orden = @Orden
    WHERE Id = @Id AND Activo = 1;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TramoComision_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.TramosComision
    SET Activo = 0
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

-- 6. EMPRESA
CREATE OR ALTER PROCEDURE dbo.sp_Empresa_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Nombre, Direccion, Telefono, ImagenUrl, Ruc, Email, FechaRegistro, Activo
    FROM dbo.Empresa
    ORDER BY Id ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Empresa_ObtenerPorId
    @Id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @Id IS NULL OR @Id <= 0
    BEGIN
        SELECT TOP 1 Id, Nombre, Direccion, Telefono, ImagenUrl, Ruc, Email, FechaRegistro, Activo
        FROM dbo.Empresa
        ORDER BY Id ASC;
    END
    ELSE
    BEGIN
        SELECT Id, Nombre, Direccion, Telefono, ImagenUrl, Ruc, Email, FechaRegistro, Activo
        FROM dbo.Empresa
        WHERE Id = @Id;
    END
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Empresa_Insertar
    @Nombre NVARCHAR(150),
    @Direccion NVARCHAR(250),
    @Telefono NVARCHAR(50),
    @ImagenUrl NVARCHAR(MAX) = NULL,
    @Ruc NVARCHAR(30) = NULL,
    @Email NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Empresa (Nombre, Direccion, Telefono, ImagenUrl, Ruc, Email, Activo, FechaRegistro)
    VALUES (@Nombre, @Direccion, @Telefono, @ImagenUrl, @Ruc, @Email, 1, GETDATE());

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Empresa_Actualizar
    @Id INT,
    @Nombre NVARCHAR(150),
    @Direccion NVARCHAR(250),
    @Telefono NVARCHAR(50),
    @ImagenUrl NVARCHAR(MAX) = NULL,
    @Ruc NVARCHAR(30) = NULL,
    @Email NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Empresa
    SET Nombre = @Nombre,
        Direccion = @Direccion,
        Telefono = @Telefono,
        ImagenUrl = @ImagenUrl,
        Ruc = @Ruc,
        Email = @Email
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Empresa_ActualizarLogo
    @Id INT,
    @ImagenUrl NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Empresa
    SET ImagenUrl = @ImagenUrl
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

-- 7. CLIENTES (Ampliando con DNI, Dirección, Asesor y Empresa)
CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Listar
    @AsesorId VARCHAR(50) = NULL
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
    WHERE (@AsesorId IS NULL OR @AsesorId = '' OR @AsesorId = 'todos' OR c.AsesorId = @AsesorId OR c.AsesorId IS NULL)
    ORDER BY c.FechaRegistro DESC;
END;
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
END;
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
END;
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
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Clientes WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 8. PAGOS
CREATE OR ALTER PROCEDURE dbo.sp_Pago_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        p.Id, p.ClienteId,
        COALESCE(p.ClientesNombres, c.Nombre) AS ClienteNombre,
        p.ClientesIds, p.ClientesNombres,
        p.AsesorId, p.AsesorNombre,
        p.ProyectoId, p.ProyectoNombre, p.ManzanaNombre,
        p.NumeroLote, p.Monto, p.FechaPago,
        p.MetodoPago, p.Concepto, p.NroOperacion
    FROM dbo.Pagos p
    LEFT JOIN dbo.Clientes c ON p.ClienteId = c.Id
    ORDER BY p.FechaPago DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Pago_Registrar
    @Id VARCHAR(20),
    @ClienteId VARCHAR(20),
    @NumeroLote NVARCHAR(20),
    @Monto DECIMAL(12,2),
    @FechaPago DATETIME2,
    @MetodoPago NVARCHAR(50),
    @Concepto NVARCHAR(100),
    @NroOperacion NVARCHAR(50) = NULL,
    @ClientesIds NVARCHAR(500) = NULL,
    @ClientesNombres NVARCHAR(500) = NULL,
    @AsesorId VARCHAR(50) = NULL,
    @AsesorNombre NVARCHAR(150) = NULL,
    @ProyectoId VARCHAR(20) = NULL,
    @ProyectoNombre NVARCHAR(150) = NULL,
    @ManzanaNombre NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Pagos (
        Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion,
        ClientesIds, ClientesNombres, AsesorId, AsesorNombre, ProyectoId, ProyectoNombre, ManzanaNombre
    )
    VALUES (
        @Id, @ClienteId, @NumeroLote, @Monto, @FechaPago, @MetodoPago, @Concepto, @NroOperacion,
        @ClientesIds, @ClientesNombres, @AsesorId, @AsesorNombre, @ProyectoId, @ProyectoNombre, @ManzanaNombre
    );

    SELECT @Id AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Pago_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.PagoClientes WHERE PagoId = @Id;
    DELETE FROM dbo.Pagos WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 9. CAJA
CREATE OR ALTER PROCEDURE dbo.sp_Caja_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, FechaApertura, MontoApertura, FechaCierre, MontoCierre, TotalIngresos, TotalEgresos, SaldoFinal, Estado, Observaciones, UsuarioApertura, UsuarioCierre, FechaRegistro
    FROM dbo.Cajas
    ORDER BY Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, FechaApertura, MontoApertura, FechaCierre, MontoCierre, TotalIngresos, TotalEgresos, SaldoFinal, Estado, Observaciones, UsuarioApertura, UsuarioCierre, FechaRegistro
    FROM dbo.Cajas
    WHERE Id = @Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerAbierta
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP 1 Id, FechaApertura, MontoApertura, FechaCierre, MontoCierre, TotalIngresos, TotalEgresos, SaldoFinal, Estado, Observaciones, UsuarioApertura, UsuarioCierre, FechaRegistro
    FROM dbo.Cajas
    WHERE Estado = 'Abierta'
    ORDER BY Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Abrir
    @MontoApertura DECIMAL(18,2),
    @UsuarioApertura NVARCHAR(100),
    @Observaciones NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Cajas (FechaApertura, MontoApertura, Estado, UsuarioApertura, Observaciones, FechaRegistro)
    VALUES (GETDATE(), @MontoApertura, 'Abierta', @UsuarioApertura, @Observaciones, GETDATE());

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Cerrar
    @Id INT,
    @MontoCierre DECIMAL(18,2),
    @TotalIngresos DECIMAL(18,2),
    @TotalEgresos DECIMAL(18,2),
    @SaldoFinal DECIMAL(18,2),
    @UsuarioCierre NVARCHAR(100),
    @Observaciones NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Cajas
    SET FechaCierre = GETDATE(),
        MontoCierre = @MontoCierre,
        TotalIngresos = @TotalIngresos,
        TotalEgresos = @TotalEgresos,
        SaldoFinal = @SaldoFinal,
        UsuarioCierre = @UsuarioCierre,
        Observaciones = @Observaciones,
        Estado = 'Cerrada'
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Cajas WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 10. EGRESOS
CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, FechaRegistro
    FROM dbo.Egresos
    ORDER BY Fecha DESC, Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, FechaRegistro
    FROM dbo.Egresos
    WHERE Id = @Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Insertar
    @Fecha DATETIME2,
    @Monto DECIMAL(18,2),
    @Descripcion NVARCHAR(250),
    @TipoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50) = NULL,
    @NombreReceptor NVARCHAR(150),
    @DniReceptor NVARCHAR(20) = NULL,
    @CelularReceptor NVARCHAR(30) = NULL,
    @ComprobanteUrl NVARCHAR(MAX) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Egresos (Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, ComprobanteUrl, Activo, FechaRegistro)
    VALUES (@Fecha, @Monto, @Descripcion, @TipoPago, @NumeroOperacion, @NombreReceptor, @DniReceptor, @CelularReceptor, @ComprobanteUrl, @Activo, GETDATE());

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.Egresos WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 11. PRESTAMOS
CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Codigo, ClienteId, ClienteNombre, MontoPrestamo, TasaInteres, PlazoMeses, MontoCuota, TotalAPagar, TotalPagado, SaldoPendiente, Estado, FechaInicio, FechaVencimiento, FechaRegistro
    FROM dbo.Prestamos
    ORDER BY FechaRegistro DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Codigo, ClienteId, ClienteNombre, MontoPrestamo, TasaInteres, PlazoMeses, MontoCuota, TotalAPagar, TotalPagado, SaldoPendiente, Estado, FechaInicio, FechaVencimiento, FechaRegistro
    FROM dbo.Prestamos
    WHERE Id = @Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Insertar
    @Codigo NVARCHAR(50),
    @ClienteId NVARCHAR(50),
    @ClienteNombre NVARCHAR(150),
    @MontoPrestamo DECIMAL(18,2),
    @TasaInteres DECIMAL(5,2),
    @PlazoMeses INT,
    @MontoCuota DECIMAL(18,2),
    @TotalAPagar DECIMAL(18,2),
    @TotalPagado DECIMAL(18,2),
    @SaldoPendiente DECIMAL(18,2),
    @Estado NVARCHAR(50),
    @FechaInicio DATETIME2,
    @FechaVencimiento DATETIME2
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Prestamos (Codigo, ClienteId, ClienteNombre, MontoPrestamo, TasaInteres, PlazoMeses, MontoCuota, TotalAPagar, TotalPagado, SaldoPendiente, Estado, FechaInicio, FechaVencimiento, FechaRegistro)
    VALUES (@Codigo, @ClienteId, @ClienteNombre, @MontoPrestamo, @TasaInteres, @PlazoMeses, @MontoCuota, @TotalAPagar, @TotalPagado, @SaldoPendiente, @Estado, @FechaInicio, @FechaVencimiento, GETDATE());

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Actualizar
    @Id INT,
    @TotalPagado DECIMAL(18,2),
    @SaldoPendiente DECIMAL(18,2),
    @Estado NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Prestamos
    SET TotalPagado = @TotalPagado,
        SaldoPendiente = @SaldoPendiente,
        Estado = @Estado
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM dbo.DetallePrestamos WHERE PrestamoId = @Id;
    DELETE FROM dbo.Prestamos WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 12. USUARIOS
CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT UsuarioId, Correo, Celular, Nombres, Apellidos, Clave, FechaRegistro, Activo, Perfil
    FROM dbo.Usuarios
    WHERE Activo = 1
    ORDER BY Nombres ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Usuario_ObtenerPorId
    @UsuarioId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT UsuarioId, Correo, Celular, Nombres, Apellidos, Clave, FechaRegistro, Activo, Perfil
    FROM dbo.Usuarios
    WHERE UsuarioId = @UsuarioId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Usuario_ObtenerPorEmail
    @Correo NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT UsuarioId, Correo, Celular, Nombres, Apellidos, Clave, FechaRegistro, Activo, Perfil
    FROM dbo.Usuarios
    WHERE Correo = @Correo;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Insertar
    @Correo NVARCHAR(100),
    @Celular NVARCHAR(20) = NULL,
    @Nombres NVARCHAR(100),
    @Apellidos NVARCHAR(100),
    @Clave NVARCHAR(255),
    @Perfil NVARCHAR(50) = 'Vendedor',
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Usuarios (Correo, Celular, Nombres, Apellidos, Clave, FechaRegistro, Activo, Perfil)
    VALUES (@Correo, @Celular, @Nombres, @Apellidos, @Clave, GETDATE(), @Activo, @Perfil);

    SELECT SCOPE_IDENTITY() AS UsuarioId;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Actualizar
    @UsuarioId INT,
    @Correo NVARCHAR(100),
    @Celular NVARCHAR(20) = NULL,
    @Nombres NVARCHAR(100),
    @Apellidos NVARCHAR(100),
    @Perfil NVARCHAR(50) = 'Vendedor',
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Usuarios
    SET Correo = @Correo,
        Celular = @Celular,
        Nombres = @Nombres,
        Apellidos = @Apellidos,
        Perfil = @Perfil,
        Activo = @Activo
    WHERE UsuarioId = @UsuarioId;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Usuario_Eliminar
    @UsuarioId INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Usuarios
    SET Activo = 0
    WHERE UsuarioId = @UsuarioId;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Usuario_ActualizarClave
    @UsuarioId INT,
    @Clave NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Usuarios
    SET Clave = @Clave
    WHERE UsuarioId = @UsuarioId;

    SELECT @@ROWCOUNT;
END;
GO

-- 12. ASESORES (Con EmpresaId, Empresa y Dni)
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
END;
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
END;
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
END;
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
END;
GO
