-- =================================================================================
-- PROCEDIMIENTOS ALMACENADOS FASE FINAL: CORRECCIÓN Y COMPLETITUD AL 100%
-- =================================================================================

-- 1. ASEGURAR COLUMNAS EN dbo.Pagos Y TABLA dbo.PagoClientes
IF OBJECT_ID(N'dbo.Pagos', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.Pagos', 'ClientesIds') IS NULL
        ALTER TABLE dbo.Pagos ADD ClientesIds NVARCHAR(500) NULL;
    IF COL_LENGTH('dbo.Pagos', 'ClientesNombres') IS NULL
        ALTER TABLE dbo.Pagos ADD ClientesNombres NVARCHAR(500) NULL;
    IF COL_LENGTH('dbo.Pagos', 'AsesorId') IS NULL
        ALTER TABLE dbo.Pagos ADD AsesorId VARCHAR(50) NULL;
    IF COL_LENGTH('dbo.Pagos', 'AsesorNombre') IS NULL
        ALTER TABLE dbo.Pagos ADD AsesorNombre NVARCHAR(150) NULL;
    IF COL_LENGTH('dbo.Pagos', 'ProyectoId') IS NULL
        ALTER TABLE dbo.Pagos ADD ProyectoId VARCHAR(20) NULL;
    IF COL_LENGTH('dbo.Pagos', 'ProyectoNombre') IS NULL
        ALTER TABLE dbo.Pagos ADD ProyectoNombre NVARCHAR(150) NULL;
    IF COL_LENGTH('dbo.Pagos', 'ManzanaNombre') IS NULL
        ALTER TABLE dbo.Pagos ADD ManzanaNombre NVARCHAR(50) NULL;
END;
GO

IF OBJECT_ID(N'dbo.PagoClientes', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PagoClientes (
        PagoId VARCHAR(20) NOT NULL,
        ClienteId VARCHAR(20) NOT NULL,
        EsPrincipal BIT NOT NULL DEFAULT 1,
        FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
        PRIMARY KEY (PagoId, ClienteId)
    );
END;
GO

-- 2. PROCEDIMIENTOS ALMACENADOS PARA PAGOS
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
    @NumeroLote NVARCHAR(50),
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

    SELECT @@ROWCOUNT;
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

CREATE OR ALTER PROCEDURE dbo.sp_PagoCliente_Insertar
    @PagoId VARCHAR(20),
    @ClienteId VARCHAR(20),
    @EsPrincipal BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.PagoClientes WHERE PagoId = @PagoId AND ClienteId = @ClienteId)
    BEGIN
        INSERT INTO dbo.PagoClientes (PagoId, ClienteId, EsPrincipal, FechaRegistro)
        VALUES (@PagoId, @ClienteId, @EsPrincipal, GETDATE());
    END
    SELECT @@ROWCOUNT;
END;
GO

-- 3. PROCEDIMIENTOS ALMACENADOS PARA CAJA
CREATE OR ALTER PROCEDURE dbo.sp_Caja_ListarHistorial
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo
    FROM dbo.Cajas
    WHERE Activo = 1
    ORDER BY Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo
    FROM dbo.Cajas
    WHERE Id = @Id AND Activo = 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_ObtenerAbierta
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP 1 Id, FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura,
           FechaCierre, UsuarioCierre, EntradasContado, SalidasContado, EntradasResto, SalidasResto,
           SaldoCierre, Arqueo, Descuadre, Balance, ObservacionesCierre, Estado, DesgloseMonedas, FechaRegistro, Activo
    FROM dbo.Cajas
    WHERE Estado = 'Abierta' AND Activo = 1
    ORDER BY Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Caja_Abrir
    @UsuarioApertura NVARCHAR(100),
    @SaldoApertura DECIMAL(18,2),
    @ObservacionesApertura NVARCHAR(250) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Cajas 
        (FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura, Estado, FechaRegistro, Activo)
    VALUES 
        (GETDATE(), @UsuarioApertura, @SaldoApertura, @ObservacionesApertura, 'Abierta', GETDATE(), 1);

    SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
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
    SET NOCOUNT ON;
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
    SET NOCOUNT ON;
    UPDATE dbo.Cajas SET Activo = 0 WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 4. PROCEDIMIENTOS ALMACENADOS PARA PRESTAMOS
CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Fecha, Concepto, Monto, EsEfectivo, EsTransferencia, FechaTransferencia, 
           EsCheque, NumeroCheque, NumeroOperacion, Observaciones, FechaRegistro, Activo
    FROM dbo.Prestamos
    WHERE Activo = 1
    ORDER BY Fecha DESC, Id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_ObtenerPorId
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Fecha, Concepto, Monto, EsEfectivo, EsTransferencia, FechaTransferencia, 
           EsCheque, NumeroCheque, NumeroOperacion, Observaciones, FechaRegistro, Activo
    FROM dbo.Prestamos
    WHERE Id = @Id AND Activo = 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Insertar
    @Fecha DATETIME2,
    @Concepto NVARCHAR(250),
    @Monto DECIMAL(18,2),
    @EsEfectivo BIT,
    @EsTransferencia BIT,
    @FechaTransferencia DATETIME2 = NULL,
    @EsCheque BIT,
    @NumeroCheque NVARCHAR(50) = NULL,
    @NumeroOperacion NVARCHAR(50) = NULL,
    @Observaciones NVARCHAR(500) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Prestamos 
        (Fecha, Concepto, Monto, EsEfectivo, EsTransferencia, FechaTransferencia, 
         EsCheque, NumeroCheque, NumeroOperacion, Observaciones, Activo, FechaRegistro)
    VALUES 
        (@Fecha, @Concepto, @Monto, @EsEfectivo, @EsTransferencia, @FechaTransferencia, 
         @EsCheque, @NumeroCheque, @NumeroOperacion, @Observaciones, @Activo, GETDATE());

    SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Actualizar
    @Id INT,
    @Fecha DATETIME2,
    @Concepto NVARCHAR(250),
    @Monto DECIMAL(18,2),
    @EsEfectivo BIT,
    @EsTransferencia BIT,
    @FechaTransferencia DATETIME2 = NULL,
    @EsCheque BIT,
    @NumeroCheque NVARCHAR(50) = NULL,
    @NumeroOperacion NVARCHAR(50) = NULL,
    @Observaciones NVARCHAR(500) = NULL,
    @Activo BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Prestamos
    SET Fecha = @Fecha,
        Concepto = @Concepto,
        Monto = @Monto,
        EsEfectivo = @EsEfectivo,
        EsTransferencia = @EsTransferencia,
        FechaTransferencia = @FechaTransferencia,
        EsCheque = @EsCheque,
        NumeroCheque = @NumeroCheque,
        NumeroOperacion = @NumeroOperacion,
        Observaciones = @Observaciones,
        Activo = @Activo
    WHERE Id = @Id AND Activo = 1;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Prestamo_Eliminar
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.Prestamos SET Activo = 0 WHERE Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

-- 5. REPORTE IMPRESIÓN LOTES
CREATE OR ALTER PROCEDURE dbo.sp_Lote_ReporteImpresion
    @ProyectoId VARCHAR(50) = NULL,
    @ManzanaId VARCHAR(50) = NULL,
    @Estado NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        l.Id AS LoteId,
        p.Id AS ProyectoId,
        p.Titulo AS ProyectoTitulo,
        ISNULL(m.Id, '') AS ManzanaId,
        ISNULL(m.Nombre, 'Sin Manzana') AS ManzanaNombre,
        l.Numero AS LoteNumero,
        l.Precio,
        l.Estado,
        ISNULL(pg.TotalPagos, 0) AS SumaPagos,
        CASE 
            WHEN l.Precio > ISNULL(pg.TotalPagos, 0) THEN l.Precio - ISNULL(pg.TotalPagos, 0)
            ELSE 0
        END AS Resto
    FROM dbo.Lotes l
    INNER JOIN dbo.Proyectos p ON l.ProyectoId = p.Id
    LEFT JOIN dbo.Manzanas m ON l.ManzanaId = m.Id
    LEFT JOIN (
        SELECT NumeroLote, SUM(Monto) AS TotalPagos
        FROM dbo.Pagos
        GROUP BY NumeroLote
    ) pg ON (pg.NumeroLote = l.Numero OR pg.NumeroLote = l.Id)
    WHERE (@ProyectoId IS NULL OR @ProyectoId = '' OR l.ProyectoId = @ProyectoId)
      AND (@ManzanaId IS NULL OR @ManzanaId = '' OR l.ManzanaId = @ManzanaId)
      AND (@Estado IS NULL OR @Estado = '' OR l.Estado = @Estado)
    ORDER BY p.Titulo, m.Nombre, l.Numero;
END;
GO

-- 6. INGRESOS DIARIOS
CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_Insertar
    @Fecha DATETIME2,
    @Descripcion NVARCHAR(250),
    @Monto DECIMAL(18,2),
    @MetodoPago NVARCHAR(50),
    @ProyectoId VARCHAR(20) = NULL,
    @ManzanaId VARCHAR(20) = NULL,
    @LoteId VARCHAR(20) = NULL,
    @ClienteId VARCHAR(20) = NULL,
    @NumeroOperacion NVARCHAR(50) = NULL,
    @UsuarioRegistro NVARCHAR(100),
    @FechaCreacion DATETIME2
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.IngresosDiarios 
        (Fecha, Descripcion, Monto, MetodoPago, ProyectoId, ManzanaId, LoteId, ClienteId, NumeroOperacion, UsuarioRegistro, FechaCreacion, EsEliminado)
    VALUES 
        (@Fecha, @Descripcion, @Monto, @MetodoPago, @ProyectoId, @ManzanaId, @LoteId, @ClienteId, @NumeroOperacion, @UsuarioRegistro, @FechaCreacion, 0);

    SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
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
    SET NOCOUNT ON;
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
    SET NOCOUNT ON;
    UPDATE dbo.IngresosDiarios SET 
        EsEliminado = 1,
        FechaEliminacion = @FechaEliminacion,
        UsuarioEliminacion = @UsuarioEliminacion,
        MotivoEliminacion = @MotivoEliminacion
    WHERE Id = @Id AND EsEliminado = 0;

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
        i.ProyectoId, p.Titulo AS ProyectoNombre,
        i.ManzanaId, m.Nombre AS ManzanaNombre,
        i.LoteId, l.Numero AS LoteNumero,
        i.ClienteId, c.Nombre AS ClienteNombre,
        i.NumeroOperacion, i.UsuarioRegistro, i.FechaCreacion,
        i.EsEliminado, i.FechaEliminacion, i.UsuarioEliminacion, i.MotivoEliminacion
    FROM dbo.IngresosDiarios i
    LEFT JOIN dbo.Proyectos p ON i.ProyectoId = p.Id
    LEFT JOIN dbo.Manzanas m ON i.ManzanaId = m.Id
    LEFT JOIN dbo.Lotes l ON i.LoteId = l.Id
    LEFT JOIN dbo.Clientes c ON i.ClienteId = c.Id
    WHERE i.Id = @Id;
END;
GO

-- 7. REFRESH TOKENS
CREATE OR ALTER PROCEDURE dbo.sp_RefreshToken_ObtenerPorToken
    @Token NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT Id, Token, UserId, Email, Rol, ExpiresAtUtc, CreatedAtUtc, CreatedByIp, RevokedAtUtc, ReplacedByToken
    FROM dbo.RefreshTokens
    WHERE Token = @Token;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_RefreshToken_Insertar
    @Token NVARCHAR(255),
    @UserId NVARCHAR(50),
    @Email NVARCHAR(150),
    @Rol NVARCHAR(50),
    @ExpiresAtUtc DATETIME2,
    @CreatedAtUtc DATETIME2,
    @CreatedByIp NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.RefreshTokens (Token, UserId, Email, Rol, ExpiresAtUtc, CreatedAtUtc, CreatedByIp)
    VALUES (@Token, @UserId, @Email, @Rol, @ExpiresAtUtc, @CreatedAtUtc, @CreatedByIp);
    SELECT SCOPE_IDENTITY() AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_RefreshToken_RevocarPorUsuario
    @UserId NVARCHAR(50),
    @RevokedAtUtc DATETIME2
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.RefreshTokens
    SET RevokedAtUtc = @RevokedAtUtc
    WHERE UserId = @UserId AND RevokedAtUtc IS NULL;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_RefreshToken_Revocar
    @Token NVARCHAR(255),
    @RevokedAtUtc DATETIME2,
    @ReplacedByToken NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.RefreshTokens
    SET RevokedAtUtc = @RevokedAtUtc,
        ReplacedByToken = @ReplacedByToken
    WHERE Token = @Token AND RevokedAtUtc IS NULL;
    SELECT @@ROWCOUNT;
END;
GO

-- 8. AUDITORIA
CREATE OR ALTER PROCEDURE dbo.sp_Auditoria_Insertar
    @Entidad NVARCHAR(50),
    @EntidadId NVARCHAR(50),
    @Accion NVARCHAR(50),
    @Usuario NVARCHAR(150),
    @Rol NVARCHAR(50),
    @IpAddress NVARCHAR(50) = NULL,
    @ValoresAntesJson NVARCHAR(MAX) = NULL,
    @ValoresDespuesJson NVARCHAR(MAX) = NULL,
    @Fecha DATETIME2
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.AuditoriaFinanciera
        (Entidad, EntidadId, Accion, Usuario, Rol, IpAddress, ValoresAntesJson, ValoresDespuesJson, Fecha)
    VALUES
        (@Entidad, @EntidadId, @Accion, @Usuario, @Rol, @IpAddress, @ValoresAntesJson, @ValoresDespuesJson, @Fecha);
    SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Auditoria_Listar
    @Entidad NVARCHAR(50) = NULL,
    @EntidadId NVARCHAR(50) = NULL,
    @Top INT = 100
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP (@Top)
        Id, Entidad, EntidadId, Accion, Usuario, Rol, IpAddress, ValoresAntesJson, ValoresDespuesJson, Fecha
    FROM dbo.AuditoriaFinanciera
    WHERE (@Entidad IS NULL OR Entidad = @Entidad)
      AND (@EntidadId IS NULL OR EntidadId = @EntidadId)
    ORDER BY Fecha DESC;
END;
GO

-- 9. AUTH
CREATE OR ALTER PROCEDURE dbo.sp_Auth_ObtenerPorEmail
    @Email NVARCHAR(150)
AS
BEGIN
    SET NOCOUNT ON;
    -- 1. Buscar en Asesores (por Email o DNI)
    IF EXISTS (SELECT 1 FROM dbo.Asesores WHERE (Email = @Email OR Dni = @Email) AND Activo = 1)
    BEGIN
        SELECT TOP 1 
            Id, Nombre, Email, 
            ISNULL(Rol, 'Asesor') AS Rol, 
            AvatarUrl, Telefono, Clave AS ClaveHash,
            'Asesor' AS Origen
        FROM dbo.Asesores
        WHERE (Email = @Email OR Dni = @Email) AND Activo = 1;
        RETURN;
    END

    -- 2. Buscar en Usuarios (por Correo)
    IF EXISTS (SELECT 1 FROM dbo.Usuarios WHERE Correo = @Email AND Activo = 1)
    BEGIN
        SELECT TOP 1 
            CAST(UsuarioId AS VARCHAR(20)) AS Id, 
            (Nombres + ' ' + Apellidos) AS Nombre, 
            Correo AS Email, 
            ISNULL(Perfil, 'Administrador') AS Rol, 
            NULL AS AvatarUrl, 
            Celular AS Telefono, 
            Clave AS ClaveHash,
            'Usuario' AS Origen
        FROM dbo.Usuarios
        WHERE Correo = @Email AND Activo = 1;
        RETURN;
    END

    -- 3. Buscar en Clientes (por Email o DNI)
    IF EXISTS (SELECT 1 FROM dbo.Clientes WHERE (Email = @Email OR Dni = @Email) AND (Estado IS NULL OR LOWER(Estado) <> 'inactivo'))
    BEGIN
        SELECT TOP 1 
            Id, Nombre, 
            ISNULL(Email, @Email) AS Email, 
            'Cliente' AS Rol, 
            NULL AS AvatarUrl, 
            Telefono, 
            ISNULL(Clave, '123') AS ClaveHash,
            'Cliente' AS Origen
        FROM dbo.Clientes
        WHERE (Email = @Email OR Dni = @Email) AND (Estado IS NULL OR LOWER(Estado) <> 'inactivo');
        RETURN;
    END
END;
GO
