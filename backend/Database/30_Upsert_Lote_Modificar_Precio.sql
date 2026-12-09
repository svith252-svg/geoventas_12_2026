-- =================================================================================
-- Migración 30: Soporte de UPSERT y Modificación de Precios en Lotes
-- Permite modificar el precio de lotes existentes tanto de forma individual como masiva
-- =================================================================================

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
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
    @Internet BIT = 1,
    @EmpresaId INT = NULL,
    @Empresa NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Resolver o Crear la Manzana automáticamente para evitar errores de Foreign Key
    DECLARE @ResolvedManzanaId VARCHAR(20) = NULL;

    SELECT TOP 1 @ResolvedManzanaId = Id 
    FROM dbo.Manzanas 
    WHERE ProyectoId = @ProyectoId AND Id = @ManzanaId;

    IF @ResolvedManzanaId IS NULL
    BEGIN
        SELECT TOP 1 @ResolvedManzanaId = Id 
        FROM dbo.Manzanas 
        WHERE ProyectoId = @ProyectoId AND (Nombre = @ManzanaId OR Nombre = 'Manzana ' + @ManzanaId);
    END

    IF @ResolvedManzanaId IS NULL
    BEGIN
        SET @ResolvedManzanaId = 'm-' + LEFT(@ProyectoId, 4) + '-' + CAST(ABS(CHECKSUM(NEWID())) % 10000 AS VARCHAR(10));
        INSERT INTO dbo.Manzanas (Id, ProyectoId, Nombre, TotalLotes)
        VALUES (@ResolvedManzanaId, @ProyectoId, @ManzanaId, 0);
    END

    -- 2. Resolver EmpresaId y Empresa si no fueron suministrados
    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = p.EmpresaId, @Empresa = p.Empresa 
        FROM dbo.Proyectos p 
        WHERE p.Id = @ProyectoId;
    END

    IF @EmpresaId IS NULL
    BEGIN
        SELECT TOP 1 @EmpresaId = Id, @Empresa = Nombre FROM dbo.Empresa ORDER BY Id;
    END
    ELSE IF @Empresa IS NULL OR LTRIM(RTRIM(@Empresa)) = ''
    BEGIN
        SELECT TOP 1 @Empresa = Nombre FROM dbo.Empresa WHERE Id = @EmpresaId;
    END

    -- 3. Verificar si el lote YA EXISTE (por Id directo o por Proyecto + Manzana + Número)
    DECLARE @ExistingId VARCHAR(20) = NULL;

    IF @Id IS NOT NULL AND LEN(LTRIM(RTRIM(@Id))) > 0
    BEGIN
        SELECT TOP 1 @ExistingId = Id FROM dbo.Lotes WHERE Id = @Id;
    END

    IF @ExistingId IS NULL
    BEGIN
        SELECT TOP 1 @ExistingId = Id 
        FROM dbo.Lotes 
        WHERE ProyectoId = @ProyectoId 
          AND ManzanaId = @ResolvedManzanaId 
          AND LTRIM(RTRIM(Numero)) = LTRIM(RTRIM(@Numero));
    END

    -- 4. Si el lote ya existe: ACTUALIZAR SU PRECIO Y PROPIEDADES (UPSERT)
    IF @ExistingId IS NOT NULL
    BEGIN
        UPDATE dbo.Lotes
        SET Precio = @Precio,
            Area = CASE WHEN @Area > 0 THEN @Area ELSE Area END,
            Estado = CASE WHEN Estado = 'Disponible' THEN @Estado ELSE Estado END,
            CoordX = CASE WHEN @CoordX <> 0 THEN @CoordX ELSE CoordX END,
            CoordY = CASE WHEN @CoordY <> 0 THEN @CoordY ELSE CoordY END,
            Agua = @Agua,
            Luz = @Luz,
            Desague = @Desague,
            Internet = @Internet,
            EmpresaId = COALESCE(@EmpresaId, EmpresaId),
            Empresa = COALESCE(@Empresa, Empresa)
        WHERE Id = @ExistingId;

        -- Actualizar contadores
        UPDATE dbo.Manzanas
        SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ResolvedManzanaId)
        WHERE Id = @ResolvedManzanaId;

        UPDATE dbo.Proyectos
        SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
            LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Disponible'),
            LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
            LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
        WHERE Id = @ProyectoId;

        RETURN;
    END

    -- 5. Si no existe: Generar Id único e insertar nuevo lote
    IF @Id IS NULL OR LEN(LTRIM(RTRIM(@Id))) = 0
    BEGIN
        SET @Id = 'l-' + CAST(ABS(CHECKSUM(NEWID())) % 1000000 AS VARCHAR(10));
    END

    INSERT INTO dbo.Lotes (
        Id, ProyectoId, ManzanaId, Numero, Area, Precio, Estado,
        CoordX, CoordY, Agua, Luz, Desague, Internet, FechaRegistro,
        EmpresaId, Empresa
    )
    VALUES (
        @Id, @ProyectoId, @ResolvedManzanaId, @Numero, @Area, @Precio, @Estado,
        @CoordX, @CoordY, @Agua, @Luz, @Desague, @Internet, GETDATE(),
        @EmpresaId, @Empresa
    );

    -- 6. Actualizar total de lotes de la manzana
    UPDATE dbo.Manzanas
    SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ResolvedManzanaId)
    WHERE Id = @ResolvedManzanaId;

    -- 7. Actualizar contadores del proyecto
    UPDATE dbo.Proyectos
    SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
        LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Disponible'),
        LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
        LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
    WHERE Id = @ProyectoId;
END;
GO
