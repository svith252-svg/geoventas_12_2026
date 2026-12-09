-- Reparación CRUD: solo definiciones; no elimina ni actualiza registros existentes.
IF COL_LENGTH('dbo.Egresos', 'ComprobanteUrl') IS NULL
    ALTER TABLE dbo.Egresos ADD ComprobanteUrl NVARCHAR(500) NULL;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TramoComision_Listar
    @ProyectoId VARCHAR(20) = NULL,
    @AsesorId VARCHAR(50) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Nombre, MontoMinimo, MontoMaximo, Porcentaje, 
           ProyectoId, ProyectoNombre, AsesorId, AsesorNombre, 
           Descripcion, Orden, Activo, FechaRegistro
    FROM dbo.TramosComision
    WHERE Activo = @Activo
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR @ProyectoId = 'todos' OR ProyectoId = @ProyectoId OR ProyectoId IS NULL)
      AND (@AsesorId IS NULL OR @AsesorId = '' OR @AsesorId = 'todos' OR AsesorId = @AsesorId OR AsesorId IS NULL)
    ORDER BY Orden ASC, MontoMinimo ASC;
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
    @Orden INT = 1,
    @Activo BIT = 1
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
        @Descripcion, @Orden, @Activo, GETDATE()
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
    @Orden INT = 1,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT OFF;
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
        Orden = @Orden,
        Activo = @Activo
    WHERE Id = @Id AND Activo = 1;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TramoComision_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.TramosComision
    SET Activo = 0
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Empresa_Insertar
    @Nombre NVARCHAR(150),
    @Direccion NVARCHAR(250),
    @Telefono NVARCHAR(50),
    @ImagenUrl NVARCHAR(MAX) = NULL,
    @Ruc NVARCHAR(30) = NULL,
    @Email NVARCHAR(100) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Empresa (Nombre, Direccion, Telefono, ImagenUrl, Ruc, Email, Activo, FechaRegistro)
    VALUES (@Nombre, @Direccion, @Telefono, @ImagenUrl, @Ruc, @Email, @Activo, GETDATE());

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
    @Email NVARCHAR(100) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.Empresa
    SET Nombre = @Nombre,
        Direccion = @Direccion,
        Telefono = @Telefono,
        ImagenUrl = @ImagenUrl,
        Ruc = @Ruc,
        Email = @Email,
        Activo = @Activo
    WHERE Id = @Id;

    SELECT @@ROWCOUNT;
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
    @ComprobanteUrl NVARCHAR(500) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Egresos (Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, ComprobanteUrl, FechaRegistro)
    VALUES (@Fecha, @Monto, @Descripcion, @TipoPago, @NumeroOperacion, @NombreReceptor, @DniReceptor, @CelularReceptor, @ComprobanteUrl, GETDATE());

    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, ComprobanteUrl, FechaRegistro
    FROM dbo.Egresos
    ORDER BY Fecha DESC, Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, ComprobanteUrl, FechaRegistro
    FROM dbo.Egresos
    WHERE Id = @Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Egreso_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT OFF;
    DELETE FROM dbo.Egresos WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_Actualizar
    @Id INT,
    @Fecha DATETIME2,
    @Descripcion NVARCHAR(250),
    @Monto DECIMAL(18,2),
    @MetodoPago NVARCHAR(50),
    @ProyectoId VARCHAR(20) = NULL,
    @ManzanaId VARCHAR(20) = NULL,
    @LoteId VARCHAR(20) = NULL,
    @ClienteId VARCHAR(20) = NULL,
    @NumeroOperacion NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.IngresosDiarios SET 
        Fecha = @Fecha,
        Descripcion = @Descripcion,
        Monto = @Monto,
        MetodoPago = @MetodoPago,
        ProyectoId = @ProyectoId,
        ManzanaId = @ManzanaId,
        LoteId = @LoteId,
        ClienteId = @ClienteId,
        NumeroOperacion = @NumeroOperacion
    WHERE Id = @Id AND EsEliminado = 0;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_EliminarLogico
    @Id INT,
    @FechaEliminacion DATETIME2,
    @UsuarioEliminacion NVARCHAR(100),
    @MotivoEliminacion NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.IngresosDiarios SET 
        EsEliminado = 1,
        FechaEliminacion = @FechaEliminacion,
        UsuarioEliminacion = @UsuarioEliminacion,
        MotivoEliminacion = @MotivoEliminacion
    WHERE Id = @Id AND EsEliminado = 0;

    SELECT @@ROWCOUNT;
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
    SET NOCOUNT OFF;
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
    SET NOCOUNT OFF;
    UPDATE dbo.Usuarios
    SET Activo = 0
    WHERE UsuarioId = @UsuarioId;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Cerrar
    @Id INT,
    @FechaCierre DATETIME2,
    @UsuarioCierre NVARCHAR(100),
    @EntradasContado DECIMAL(18,2),
    @SalidasContado DECIMAL(18,2),
    @EntradasResto DECIMAL(18,2),
    @SalidasResto DECIMAL(18,2),
    @SaldoCierre DECIMAL(18,2),
    @Arqueo DECIMAL(18,2),
    @Descuadre DECIMAL(18,2),
    @Balance DECIMAL(18,2),
    @ObservacionesCierre NVARCHAR(500) = NULL,
    @DesgloseMonedas NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.Cajas
    SET FechaCierre = @FechaCierre,
        UsuarioCierre = @UsuarioCierre,
        EntradasContado = @EntradasContado,
        SalidasContado = @SalidasContado,
        EntradasResto = @EntradasResto,
        SalidasResto = @SalidasResto,
        SaldoCierre = @SaldoCierre,
        Arqueo = @Arqueo,
        Descuadre = @Descuadre,
        Balance = @Balance,
        ObservacionesCierre = @ObservacionesCierre,
        Estado = 'Cerrada',
        DesgloseMonedas = @DesgloseMonedas
    WHERE Id = @Id AND Estado = 'Abierta' AND Activo = 1;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.Cajas SET Activo = 0 WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Empresa_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT OFF;
    DELETE FROM dbo.Empresa WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Provincia_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT OFF;
    DELETE FROM dbo.Ciudades WHERE DistritoId IN (SELECT Id FROM dbo.Distritos WHERE ProvinciaId = @Id);
    DELETE FROM dbo.Distritos WHERE ProvinciaId = @Id;
    DELETE FROM dbo.Provincias WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Distrito_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT OFF;
    DELETE FROM dbo.Ciudades WHERE DistritoId = @Id;
    DELETE FROM dbo.Distritos WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Ciudad_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT OFF;
    DELETE FROM dbo.Ciudades WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        i.Id, i.Fecha, i.Descripcion, i.Monto, i.MetodoPago,
        i.ProyectoId, p.Titulo AS ProyectoTitulo,
        i.ManzanaId, m.Nombre AS ManzanaNombre,
        i.LoteId, l.Numero AS NumeroLote,
        i.ClienteId, c.Nombre AS ClienteNombre,
        i.NumeroOperacion, i.UsuarioRegistro, i.FechaCreacion,
        i.EsEliminado, i.FechaEliminacion, i.UsuarioEliminacion, i.MotivoEliminacion
    FROM dbo.IngresosDiarios i
    LEFT JOIN dbo.Proyectos p ON i.ProyectoId = p.Id
    LEFT JOIN dbo.Manzanas m ON i.ManzanaId = m.Id
    LEFT JOIN dbo.Lotes l ON i.LoteId = l.Id
    LEFT JOIN dbo.Clientes c ON i.ClienteId = c.Id
    WHERE i.Id = @Id AND i.EsEliminado = 0;
END;
GO
