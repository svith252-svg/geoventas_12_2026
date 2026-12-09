-- Procedimientos compatibles con el backend y aislamiento financiero directo.
SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER FUNCTION dbo.fn_EmpresaActual() RETURNS INT AS
BEGIN
    DECLARE @Empresa INT=TRY_CONVERT(INT,SESSION_CONTEXT(N'EmpresaId'));
    IF @Empresa IS NULL SELECT @Empresa=CASE WHEN COUNT(*)=1 THEN MIN(Id) END FROM dbo.Empresa WHERE Activo=1;
    RETURN @Empresa;
END;
GO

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
    @FechaCreacion DATETIME2,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId<=0 THROW 51102, 'Empresa requerida.', 1;
    DECLARE @CajaId INT, @CuentaId BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    SELECT @CajaId=Id FROM dbo.Cajas WITH(UPDLOCK,HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1;
    IF @CajaId IS NULL THROW 51103, 'Debe abrir la caja de la empresa.', 1;
    INSERT INTO dbo.IngresosDiarios 
        (EmpresaId,CajaId,RegistradoPorCuentaId,Fecha, Descripcion, Monto, MetodoPago, ProyectoId, ManzanaId, LoteId, ClienteId, NumeroOperacion, UsuarioRegistro, FechaCreacion, EsEliminado)
    VALUES 
        (@EmpresaId,@CajaId,@CuentaId,@Fecha, @Descripcion, @Monto, @MetodoPago, @ProyectoId, @ManzanaId, @LoteId, @ClienteId, @NumeroOperacion, @UsuarioRegistro, @FechaCreacion, 0);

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
    @NumeroOperacion NVARCHAR(50) = NULL,
    @EmpresaId INT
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
    WHERE EmpresaId=@EmpresaId AND Id = @Id AND EsEliminado = 0 AND EXISTS(SELECT 1 FROM dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) WHERE c.Id=IngresosDiarios.CajaId AND c.EmpresaId=@EmpresaId AND c.Estado=N'Abierta' AND c.Activo=1);

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_EliminarLogico
    @Id INT,
    @FechaEliminacion DATETIME2,
    @UsuarioEliminacion NVARCHAR(100),
    @MotivoEliminacion NVARCHAR(500) = NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT OFF;
    UPDATE dbo.IngresosDiarios SET 
        EsEliminado = 1,
        FechaEliminacion = @FechaEliminacion,
        UsuarioEliminacion = @UsuarioEliminacion,
        MotivoEliminacion = @MotivoEliminacion
    WHERE EmpresaId=@EmpresaId AND Id = @Id AND EsEliminado = 0 AND EXISTS(SELECT 1 FROM dbo.Cajas c WITH(UPDLOCK,HOLDLOCK) WHERE c.Id=IngresosDiarios.CajaId AND c.EmpresaId=@EmpresaId AND c.Estado=N'Abierta' AND c.Activo=1);

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_ObtenerPorId
    @Id INT,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId<=0 THROW 51102, 'Empresa requerida.', 1;
    SELECT 
        i.EmpresaId,i.CajaId,i.RegistradoPorCuentaId,i.Id, i.Fecha, i.Descripcion, i.Monto, i.MetodoPago,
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
    WHERE i.EmpresaId=@EmpresaId AND i.Id = @Id AND i.EsEliminado = 0;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_ListarFiltrado
    @Texto NVARCHAR(150) = NULL,
    @MetodoPago NVARCHAR(50) = NULL,
    @ProyectoId VARCHAR(20) = NULL,
    @FechaDesde DATETIME2 = NULL,
    @FechaHasta DATETIME2 = NULL,
    @OrdenPor NVARCHAR(50) = 'fecha',
    @OrdenDireccion NVARCHAR(10) = 'DESC',
    @Offset INT = 0,
    @PageSize INT = 50,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId<=0 THROW 51102, 'Empresa requerida.', 1;

    -- Conteo y suma
    SELECT 
        COUNT(*) AS TotalRegistros, 
        COALESCE(SUM(i.Monto), 0) AS TotalMonto
    FROM dbo.IngresosDiarios i
    LEFT JOIN dbo.Proyectos p ON p.Id = i.ProyectoId
    LEFT JOIN dbo.Manzanas m ON m.Id = i.ManzanaId
    LEFT JOIN dbo.Lotes l ON l.Id = i.LoteId
    LEFT JOIN dbo.Clientes c ON c.Id = i.ClienteId
    WHERE i.EmpresaId=@EmpresaId AND i.EsEliminado = 0
      AND (@Texto IS NULL OR @Texto = '' OR i.Descripcion LIKE '%' + @Texto + '%' OR c.Nombre LIKE '%' + @Texto + '%' OR l.Numero LIKE '%' + @Texto + '%' OR i.NumeroOperacion LIKE '%' + @Texto + '%')
      AND (@MetodoPago IS NULL OR @MetodoPago = '' OR i.MetodoPago = @MetodoPago)
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId)
      AND (@FechaDesde IS NULL OR i.Fecha >= @FechaDesde)
      AND (@FechaHasta IS NULL OR i.Fecha <= @FechaHasta);

    -- Registros paginados
    SELECT 
        i.EmpresaId,i.CajaId,i.RegistradoPorCuentaId,i.Id, i.Fecha, i.Descripcion, i.Monto, i.MetodoPago, 
        i.ProyectoId, i.ManzanaId, i.LoteId, i.ClienteId, 
        i.NumeroOperacion, i.UsuarioRegistro, i.FechaCreacion, i.EsEliminado,
        p.Titulo AS ProyectoTitulo,
        m.Nombre AS ManzanaNombre,
        l.Numero AS NumeroLote,
        c.Nombre AS ClienteNombre
    FROM dbo.IngresosDiarios i
    LEFT JOIN dbo.Proyectos p ON p.Id = i.ProyectoId
    LEFT JOIN dbo.Manzanas m ON m.Id = i.ManzanaId
    LEFT JOIN dbo.Lotes l ON l.Id = i.LoteId
    LEFT JOIN dbo.Clientes c ON c.Id = i.ClienteId
    WHERE i.EmpresaId=@EmpresaId AND i.EsEliminado = 0
      AND (@Texto IS NULL OR @Texto = '' OR i.Descripcion LIKE '%' + @Texto + '%' OR c.Nombre LIKE '%' + @Texto + '%' OR l.Numero LIKE '%' + @Texto + '%' OR i.NumeroOperacion LIKE '%' + @Texto + '%')
      AND (@MetodoPago IS NULL OR @MetodoPago = '' OR i.MetodoPago = @MetodoPago)
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId)
      AND (@FechaDesde IS NULL OR i.Fecha >= @FechaDesde)
      AND (@FechaHasta IS NULL OR i.Fecha <= @FechaHasta)
    ORDER BY 
        CASE WHEN @OrdenPor = 'monto' AND LOWER(@OrdenDireccion) = 'asc' THEN i.Monto END ASC,
        CASE WHEN @OrdenPor = 'monto' AND LOWER(@OrdenDireccion) <> 'asc' THEN i.Monto END DESC,
        CASE WHEN @OrdenPor = 'id' AND LOWER(@OrdenDireccion) = 'asc' THEN i.Id END ASC,
        CASE WHEN @OrdenPor = 'id' AND LOWER(@OrdenDireccion) <> 'asc' THEN i.Id END DESC,
        CASE WHEN (@OrdenPor IS NULL OR @OrdenPor = '' OR @OrdenPor = 'fecha') AND LOWER(@OrdenDireccion) = 'asc' THEN i.Fecha END ASC,
        CASE WHEN (@OrdenPor IS NULL OR @OrdenPor = '' OR @OrdenPor = 'fecha') AND LOWER(@OrdenDireccion) <> 'asc' THEN i.Fecha END DESC,
        i.Id DESC
    OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_ObtenerTotales
    @FechaInicio DATETIME2,
    @FechaFin DATETIME2,
    @ProyectoId VARCHAR(20) = NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId<=0 THROW 51102, 'Empresa requerida.', 1;

    -- Totales Generales
    SELECT COUNT(*) AS CantidadRegistrosTotal, COALESCE(SUM(i.Monto), 0) AS TotalGeneral
    FROM dbo.IngresosDiarios i
    WHERE i.EmpresaId=@EmpresaId AND i.EsEliminado = 0 
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId);

    -- Totales del Día
    SELECT COUNT(*) AS CantidadRegistrosDia, COALESCE(SUM(i.Monto), 0) AS TotalDia
    FROM dbo.IngresosDiarios i
    WHERE i.EmpresaId=@EmpresaId AND i.EsEliminado = 0 
      AND i.Fecha >= @FechaInicio AND i.Fecha <= @FechaFin
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId);

    -- Desglose por Método de Pago
    SELECT i.MetodoPago, COUNT(*) AS Cantidad, COALESCE(SUM(i.Monto), 0) AS Monto
    FROM dbo.IngresosDiarios i
    WHERE i.EmpresaId=@EmpresaId AND i.EsEliminado = 0 
      AND i.Fecha >= @FechaInicio AND i.Fecha <= @FechaFin
      AND (@ProyectoId IS NULL OR @ProyectoId = '' OR i.ProyectoId = @ProyectoId)
    GROUP BY i.MetodoPago;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_IngresoDiario_ExisteOperacionDuplicada
    @MetodoPago NVARCHAR(50),
    @NumeroOperacion NVARCHAR(50),
    @FechaInicio DATETIME2,
    @FechaFin DATETIME2,
    @IgnorarId INT = NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    IF @EmpresaId IS NULL OR @EmpresaId<=0 THROW 51102, 'Empresa requerida.', 1;
    SELECT TOP 1 1 
    FROM dbo.IngresosDiarios 
    WHERE EmpresaId=@EmpresaId AND EsEliminado = 0 
      AND LOWER(MetodoPago) = LOWER(@MetodoPago)
      AND LOWER(NumeroOperacion) = LOWER(@NumeroOperacion)
      AND Fecha >= @FechaInicio AND Fecha <= @FechaFin
      AND (@IgnorarId IS NULL OR Id <> @IgnorarId);
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_Insertar
    @Id VARCHAR(20),
    @Titulo NVARCHAR(150),
    @Ubicacion NVARCHAR(200),
    @Descripcion NVARCHAR(MAX),
    @TotalLotes INT,
    @RangoPrecio NVARCHAR(50),
    @ImagenUrl NVARCHAR(500),
    @AreaTotal NVARCHAR(50),
    @ProvinciaId INT=NULL,
    @DistritoId INT=NULL,
    @CiudadId INT=NULL,
    @Provincia NVARCHAR(100)=NULL,
    @Distrito NVARCHAR(100)=NULL,
    @Ciudad NVARCHAR(100)=NULL,
    @PartidaRegistral NVARCHAR(100)=NULL,
    @Perimetro NVARCHAR(50)=NULL
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    INSERT INTO dbo.Proyectos (
        EmpresaId,ProvinciaId,DistritoId,CiudadId,Provincia,Distrito,Ciudad,PartidaRegistral,Perimetro,Id, Titulo, Ubicacion, Descripcion, 
        TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, 
        RangoPrecio, ImagenUrl, AreaTotal, Activo
    )
    VALUES (
        @EmpresaId,@ProvinciaId,@DistritoId,@CiudadId,@Provincia,@Distrito,@Ciudad,@PartidaRegistral,@Perimetro,@Id, @Titulo, @Ubicacion, @Descripcion, 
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
    @AreaTotal NVARCHAR(50),
    @ProvinciaId INT=NULL,
    @DistritoId INT=NULL,
    @CiudadId INT=NULL,
    @Provincia NVARCHAR(100)=NULL,
    @Distrito NVARCHAR(100)=NULL,
    @Ciudad NVARCHAR(100)=NULL,
    @PartidaRegistral NVARCHAR(100)=NULL,
    @Perimetro NVARCHAR(50)=NULL
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    UPDATE dbo.Proyectos
    SET ProvinciaId=@ProvinciaId,DistritoId=@DistritoId,CiudadId=@CiudadId,Provincia=@Provincia,Distrito=@Distrito,Ciudad=@Ciudad,PartidaRegistral=@PartidaRegistral,Perimetro=@Perimetro,Titulo = @Titulo,
        Ubicacion = @Ubicacion,
        Descripcion = @Descripcion,
        RangoPrecio = @RangoPrecio,
        ImagenUrl = @ImagenUrl,
        AreaTotal = @AreaTotal
    WHERE EmpresaId=@EmpresaId AND Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_Listar
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    SELECT 
        EmpresaId,ProvinciaId,DistritoId,CiudadId,Provincia,Distrito,Ciudad,PartidaRegistral,Perimetro,Id, Titulo, Ubicacion, Descripcion, 
        TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, 
        RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo
    FROM dbo.Proyectos
    WHERE EmpresaId=@EmpresaId AND Activo = 1
    ORDER BY FechaRegistro DESC;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    SELECT 
        EmpresaId,ProvinciaId,DistritoId,CiudadId,Provincia,Distrito,Ciudad,PartidaRegistral,Perimetro,Id, Titulo, Ubicacion, Descripcion, 
        TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, 
        RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo
    FROM dbo.Proyectos
    WHERE EmpresaId=@EmpresaId AND Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Proyecto_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    UPDATE dbo.Proyectos SET Activo = 0 WHERE EmpresaId=@EmpresaId AND Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Actualizar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Dni NVARCHAR(20) = NULL,
    @Direccion NVARCHAR(200) = NULL,
    @ProyectoInteresadoId VARCHAR(20) = NULL,
    @LoteInteresado NVARCHAR(50) = NULL,
    @Estado NVARCHAR(50) = 'Nuevo',
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    UPDATE dbo.Clientes
    SET Nombre = @Nombre,
        Telefono = @Telefono,
        Email = @Email,
        Dni = @Dni,
        Direccion = @Direccion,
        ProyectoInteresadoId = @ProyectoInteresadoId,
        LoteInteresado = @LoteInteresado,
        Estado = @Estado,
        AsesorId = @AsesorId
    WHERE EmpresaId=@EmpresaId AND Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    DELETE FROM dbo.Clientes WHERE EmpresaId=@EmpresaId AND Id = @Id;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Insertar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Dni NVARCHAR(20) = NULL,
    @Direccion NVARCHAR(200) = NULL,
    @ProyectoInteresadoId VARCHAR(20) = NULL,
    @LoteInteresado NVARCHAR(50) = NULL,
    @Estado NVARCHAR(50) = 'Nuevo',
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    INSERT INTO dbo.Clientes (EmpresaId,Id, Nombre, Telefono, Email, Dni, Direccion, ProyectoInteresadoId, LoteInteresado, Estado, AsesorId, FechaRegistro)
    VALUES (@EmpresaId,@Id, @Nombre, @Telefono, @Email, @Dni, @Direccion, @ProyectoInteresadoId, @LoteInteresado, @Estado, @AsesorId, GETDATE());

    SELECT @Id AS Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_Listar
    @AsesorId VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    SELECT 
        c.Id, c.Nombre, c.Telefono, c.Email, 
        c.Dni, c.Direccion,
        c.ProyectoInteresadoId, p.Titulo AS ProyectoInteresadoTitulo,
        c.LoteInteresado, c.Estado, c.AsesorId, c.FechaRegistro
    FROM dbo.Clientes c
    LEFT JOIN dbo.Proyectos p ON c.ProyectoInteresadoId = p.Id
    WHERE c.EmpresaId=@EmpresaId AND (@AsesorId IS NULL OR @AsesorId = '' OR @AsesorId = 'todos' OR c.AsesorId = @AsesorId OR c.AsesorId IS NULL)
    ORDER BY c.FechaRegistro DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Cliente_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    SELECT 
        c.Id, c.Nombre, c.Telefono, c.Email, 
        c.Dni, c.Direccion,
        c.ProyectoInteresadoId, p.Titulo AS ProyectoInteresadoTitulo,
        c.LoteInteresado, c.Estado, c.AsesorId, c.FechaRegistro
    FROM dbo.Clientes c
    LEFT JOIN dbo.Proyectos p ON c.ProyectoInteresadoId = p.Id
    WHERE c.EmpresaId=@EmpresaId AND c.Id = @Id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Actualizar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30) = NULL,
    @Email NVARCHAR(150) = NULL,
    @Activo BIT
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    UPDATE dbo.Asesores
    SET Nombre = @Nombre,
        Telefono = @Telefono,
        Email = @Email,
        Activo = @Activo
    WHERE EmpresaId=@EmpresaId AND Id = @Id;

    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_CambiarEstado
    @Id VARCHAR(20),
    @Activo BIT
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    UPDATE dbo.Asesores SET Activo = @Activo WHERE EmpresaId=@EmpresaId AND Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Eliminar
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    DELETE FROM dbo.Asesores WHERE EmpresaId=@EmpresaId AND Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Insertar
    @Id VARCHAR(20),
    @Nombre NVARCHAR(150),
    @Telefono NVARCHAR(30),
    @Email NVARCHAR(150),
    @AvatarUrl NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    INSERT INTO dbo.Asesores (EmpresaId,Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl)
    VALUES (@EmpresaId,@Id, @Nombre, @Telefono, @Email, 0, 5.0, 1, @AvatarUrl);
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_Listar
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    SELECT Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl, FechaRegistro
    FROM dbo.Asesores
    ORDER BY Nombre;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Asesor_ObtenerPorId
    @Id VARCHAR(20)
AS
BEGIN
    SET NOCOUNT OFF;
    DECLARE @EmpresaId INT=dbo.fn_EmpresaActual();
    IF @EmpresaId IS NULL THROW 51104, 'Se requiere una empresa de sesion.', 1;
    SELECT Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl, FechaRegistro
    FROM dbo.Asesores
    WHERE EmpresaId=@EmpresaId AND Id = @Id;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Pago_Listar
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT 
        p.EmpresaId,p.CajaId,p.RegistradoPorCuentaId,p.Id, p.ClienteId,
        COALESCE(p.ClientesNombres, c.Nombre) AS ClienteNombre,
        p.ClientesIds, p.ClientesNombres,
        p.AsesorId, p.AsesorNombre,
        p.ProyectoId, p.ProyectoNombre, p.ManzanaNombre,
        p.NumeroLote, p.Monto, p.FechaPago,
        p.MetodoPago, p.Concepto, p.NroOperacion
    FROM dbo.Pagos p
    LEFT JOIN dbo.Clientes c ON p.ClienteId = c.Id
    WHERE p.EmpresaId=@EmpresaId AND p.Activo=1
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
    @ManzanaNombre NVARCHAR(50) = NULL,
    @EmpresaId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @Monto<=0 THROW 51105, 'El monto debe ser positivo.', 1;
    DECLARE @CajaId INT,@CuentaId BIGINT=TRY_CONVERT(BIGINT,SESSION_CONTEXT(N'CuentaId'));
    DECLARE @Clientes TABLE(Id VARCHAR(20) PRIMARY KEY);
    INSERT @Clientes SELECT DISTINCT LTRIM(RTRIM(value)) FROM STRING_SPLIT(REPLACE(COALESCE(@ClientesIds,@ClienteId),';',','),',') WHERE LTRIM(RTRIM(value))<>'';
    IF NOT EXISTS(SELECT 1 FROM @Clientes WHERE Id=@ClienteId) INSERT @Clientes VALUES(@ClienteId);
    BEGIN TRANSACTION;
    SELECT @CajaId=Id FROM dbo.Cajas WITH(UPDLOCK,HOLDLOCK) WHERE EmpresaId=@EmpresaId AND Estado=N'Abierta' AND Activo=1;
    IF @CajaId IS NULL THROW 51103, 'Debe abrir la caja de la empresa.', 1;
    IF EXISTS(SELECT 1 FROM @Clientes x LEFT JOIN dbo.Clientes c ON c.Id=x.Id AND c.EmpresaId=@EmpresaId WHERE c.Id IS NULL)
        THROW 51106, 'Todos los clientes del pago deben pertenecer a la empresa.', 1;
    INSERT INTO dbo.Pagos (
        EmpresaId,CajaId,RegistradoPorCuentaId,Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion,
        ClientesIds, ClientesNombres, AsesorId, AsesorNombre, ProyectoId, ProyectoNombre, ManzanaNombre
    )
    VALUES (
        @EmpresaId,@CajaId,@CuentaId,@Id, @ClienteId, @NumeroLote, @Monto, @FechaPago, @MetodoPago, @Concepto, @NroOperacion,
        @ClientesIds, @ClientesNombres, @AsesorId, @AsesorNombre, @ProyectoId, @ProyectoNombre, @ManzanaNombre
    );

    INSERT dbo.PagoClientes(PagoId,ClienteId,EsPrincipal,FechaRegistro)
    SELECT @Id,Id,CASE WHEN Id=@ClienteId THEN 1 ELSE 0 END,SYSUTCDATETIME() FROM @Clientes;
    COMMIT TRANSACTION;
    SELECT 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Pago_Eliminar @Id VARCHAR(20),@EmpresaId INT AS
BEGIN SET NOCOUNT ON;
    UPDATE dbo.Pagos SET Activo=0 WHERE Id=@Id AND EmpresaId=@EmpresaId AND Activo=1;
    SELECT @@ROWCOUNT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_Auditoria_Listar @Entidad NVARCHAR(50)=NULL,@EntidadId NVARCHAR(50)=NULL,@EmpresaId INT AS
BEGIN SET NOCOUNT ON;
    SELECT * FROM dbo.AuditoriaFinanciera WHERE EmpresaId=@EmpresaId
      AND (@Entidad IS NULL OR Entidad=@Entidad) AND (@EntidadId IS NULL OR EntidadId=@EntidadId)
    ORDER BY Fecha DESC,Id DESC;
END;
GO
