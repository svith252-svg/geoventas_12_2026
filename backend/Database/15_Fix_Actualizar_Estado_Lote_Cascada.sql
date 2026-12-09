-- ====================================================================
-- Script 15: Actualización en cascada del estado de un lote (Vendido, Reservado, Libre/Disponible)
-- Actualiza Lotes, Proyectos, Manzanas, GeometriasLotesPlano y Clientes vinculados
-- ====================================================================

CREATE OR ALTER PROCEDURE dbo.sp_Lote_ActualizarEstado
    @Id VARCHAR(20),
    @NuevoEstado NVARCHAR(30)
AS
BEGIN
    SET NOCOUNT ON;
    
    DECLARE @ProyectoId VARCHAR(20);
    DECLARE @ManzanaId VARCHAR(20);
    DECLARE @NumeroLote NVARCHAR(20);
    DECLARE @EstadoNormalizado NVARCHAR(30);

    -- 1. Normalizar estado: 'Libre' -> 'Disponible', mayúsculas/minúsculas
    SET @EstadoNormalizado = CASE 
        WHEN LOWER(LTRIM(RTRIM(@NuevoEstado))) IN (N'libre', N'disponible') THEN N'Disponible'
        WHEN LOWER(LTRIM(RTRIM(@NuevoEstado))) = N'reservado' THEN N'Reservado'
        WHEN LOWER(LTRIM(RTRIM(@NuevoEstado))) IN (N'vendido', N'comprado') THEN N'Vendido'
        ELSE LTRIM(RTRIM(@NuevoEstado))
    END;

    -- 2. Obtener datos del lote
    SELECT 
        @ProyectoId = ProyectoId,
        @ManzanaId = ManzanaId,
        @NumeroLote = Numero
    FROM dbo.Lotes 
    WHERE Id = @Id;

    IF @ProyectoId IS NOT NULL
    BEGIN
        -- 3. Actualizar estado del lote
        UPDATE dbo.Lotes
        SET Estado = @EstadoNormalizado
        WHERE Id = @Id;

        -- 4. Actualizar estado dentro del JSON de la geometría CAD (para visor y planos)
        IF EXISTS (SELECT 1 FROM dbo.GeometriasLotesPlano WHERE LoteId = @Id)
        BEGIN
            UPDATE dbo.GeometriasLotesPlano
            SET Datos = JSON_MODIFY(
                            JSON_MODIFY(Datos, '$.Estado', @EstadoNormalizado),
                            '$.estado', @EstadoNormalizado
                        )
            WHERE LoteId = @Id;
        END

        -- 5. Actualizar contadores del proyecto
        UPDATE dbo.Proyectos
        SET 
            TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId),
            LotesDisponibles = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND (Estado = 'Disponible' OR Estado = 'Libre')),
            LotesReservados = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Reservado'),
            LotesVendidos = (SELECT COUNT(1) FROM dbo.Lotes WHERE ProyectoId = @ProyectoId AND Estado = 'Vendido')
        WHERE Id = @ProyectoId;

        -- 6. Actualizar contadores de la manzana si existe
        IF @ManzanaId IS NOT NULL
        BEGIN
            UPDATE dbo.Manzanas
            SET TotalLotes = (SELECT COUNT(1) FROM dbo.Lotes WHERE ManzanaId = @ManzanaId)
            WHERE Id = @ManzanaId;
        END
    END

    SELECT @@ROWCOUNT;
END;
GO
