-- =================================================================================
-- SCRIPT DE POBLADO DE DATOS DEMO REALISTAS CONSOLIDADOS
-- GEOVENTAS 2026 - SOME SQL SERVER
-- 5 PROYECTOS, 10 CLIENTES, 5 LOTES VENDIDOS, INGRESOS, EGRESOS, OTROS INGRESOS
-- =================================================================================
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;
BEGIN TRY

    -- 1. EMPRESA Y CONFIGURACIÓN
    DECLARE @EmpId INT = (SELECT TOP 1 Id FROM dbo.Empresa WHERE Activo = 1 ORDER BY Id ASC);
    IF @EmpId IS NULL
    BEGIN
        INSERT INTO dbo.Empresa (Nombre, Direccion, Telefono, ImagenUrl, Ruc, Email, FechaRegistro, Activo)
        VALUES ('GeoVentas Inmobiliaria S.A.C.', 'Av. Javier Prado Este 4571, Surco, Lima', '987654321', 'https://geoventas.com/logo.png', '20608974512', 'contacto@geoventas.com', GETDATE(), 1);
        SET @EmpId = SCOPE_IDENTITY();
    END;

    DECLARE @EmpNom NVARCHAR(150) = (SELECT Nombre FROM dbo.Empresa WHERE Id = @EmpId);

    IF NOT EXISTS (SELECT 1 FROM dbo.ConfiguracionSistema WHERE EmpresaId = @EmpId)
    BEGIN
        INSERT INTO dbo.ConfiguracionSistema (NumeroCuotas, PorcentajeInicial, TasaInteresAnual, DiaPagoMensual, DiasVigenciaSeparacion, FechaActualizacion, EmpresaId, Empresa)
        VALUES (36, 10.00, 12.50, 15, 7, GETDATE(), @EmpId, @EmpNom);
    END;

    -- 2. UBICACIÓN (DEPARTAMENTOS, PROVINCIAS, DISTRITOS, CIUDADES)
    IF NOT EXISTS (SELECT 1 FROM dbo.Departamentos WHERE Nombre = 'Lima')
    BEGIN
        INSERT INTO dbo.Departamentos (Nombre, Activo, FechaRegistro, EmpresaId, Empresa)
        VALUES ('Lima', 1, GETDATE(), @EmpId, @EmpNom);
    END;
    DECLARE @DepLimaId INT = (SELECT TOP 1 Id FROM dbo.Departamentos WHERE Nombre = 'Lima');

    IF NOT EXISTS (SELECT 1 FROM dbo.Provincias WHERE Codigo = '1501')
    BEGIN
        INSERT INTO dbo.Provincias (DepartamentoId, Codigo, Nombre, Departamento, Activo, FechaRegistro, EmpresaId, Empresa)
        VALUES (@DepLimaId, '1501', 'Lima', 'Lima', 1, GETDATE(), @EmpId, @EmpNom);
    END;
    DECLARE @ProvLimaId INT = (SELECT TOP 1 Id FROM dbo.Provincias WHERE Codigo = '1501');

    IF NOT EXISTS (SELECT 1 FROM dbo.Distritos WHERE Codigo = '150109')
    BEGIN
        INSERT INTO dbo.Distritos (ProvinciaId, Codigo, Nombre, Activo, FechaRegistro, EmpresaId, Empresa)
        VALUES (@ProvLimaId, '150109', 'Cieneguilla', 1, GETDATE(), @EmpId, @EmpNom);
    END;
    DECLARE @DistCieneId INT = (SELECT TOP 1 Id FROM dbo.Distritos WHERE Codigo = '150109');

    IF NOT EXISTS (SELECT 1 FROM dbo.Ciudades WHERE CodigoPostal = '15593')
    BEGIN
        INSERT INTO dbo.Ciudades (DistritoId, Nombre, CodigoPostal, Activo, FechaRegistro, EmpresaId, Empresa)
        VALUES (@DistCieneId, 'Valle Verde', '15593', 1, GETDATE(), @EmpId, @EmpNom);
    END;
    DECLARE @CiudadValleId INT = (SELECT TOP 1 Id FROM dbo.Ciudades WHERE CodigoPostal = '15593');

    -- 3. CAJA ABIERTA
    DECLARE @CajaId INT = (SELECT TOP 1 Id FROM dbo.Cajas WHERE Estado = 'Abierta' AND EmpresaId = @EmpId ORDER BY Id DESC);
    IF @CajaId IS NULL
    BEGIN
        INSERT INTO dbo.Cajas (FechaApertura, UsuarioApertura, SaldoApertura, ObservacionesApertura, Estado, FechaRegistro, Activo, EmpresaId, Empresa)
        VALUES (GETDATE(), 'Elvis del Aguila', 2500.00, 'Apertura de turno demo operativo', 'Abierta', GETDATE(), 1, @EmpId, @EmpNom);
        SET @CajaId = SCOPE_IDENTITY();
    END;

    -- 4. LOS 5 PROYECTOS SOLICITADOS
    DECLARE @P1_Id VARCHAR(50) = 'PRY-PALMERAS';
    DECLARE @P2_Id VARCHAR(50) = 'PRY-ALAMOS';
    DECLARE @P3_Id VARCHAR(50) = 'PRY-VALLE';
    DECLARE @P4_Id VARCHAR(50) = 'PRY-PRADERAS';
    DECLARE @P5_Id VARCHAR(50) = 'PRY-MIRADOR';

    IF NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @P1_Id)
    BEGIN
        INSERT INTO dbo.Proyectos (Id, Titulo, Ubicacion, Descripcion, TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo, EmpresaId, Empresa, ProvinciaId, DistritoId, CiudadId)
        VALUES (@P1_Id, 'Residencial Las Palmeras Country', 'Km 14.5 Antigua Panamericana Sur, Cieneguilla', 'Exclusivo desarrollo inmobiliario campestre con palmeras, pórtico monumental, áreas recreativas y seguridad integral.', 18, 2, 1, 15, 'S/ 45,600 - S/ 95,000', 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800', '36,000 m²', GETDATE(), 1, @EmpId, @EmpNom, @ProvLimaId, @DistCieneId, @CiudadValleId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @P2_Id)
    BEGIN
        INSERT INTO dbo.Proyectos (Id, Titulo, Ubicacion, Descripcion, TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo, EmpresaId, Empresa, ProvinciaId, DistritoId, CiudadId)
        VALUES (@P2_Id, 'Condominio Campestre Los Álamos', 'Av. Los Eucaliptos s/n, Sector Valle Hermoso, Pachacámac', 'Condominio campestre de lujo con sol todo el año, club house, ciclovía y amplios lotes ecológicos.', 18, 2, 1, 15, 'S/ 52,000 - S/ 115,000', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800', '42,000 m²', GETDATE(), 1, @EmpId, @EmpNom, @ProvLimaId, @DistCieneId, @CiudadValleId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @P3_Id)
    BEGIN
        INSERT INTO dbo.Proyectos (Id, Titulo, Ubicacion, Descripcion, TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo, EmpresaId, Empresa, ProvinciaId, DistritoId, CiudadId)
        VALUES (@P3_Id, 'Villa Real de Valle Hermoso', 'Carretera Central Km 28.5, Sector Chosica Country', 'Residencial privada campestre con clima templado, mirador paisajístico y servicios completos de agua y luz.', 18, 1, 1, 16, 'S/ 48,000 - S/ 102,000', 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=800', '38,000 m²', GETDATE(), 1, @EmpId, @EmpNom, @ProvLimaId, @DistCieneId, @CiudadValleId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @P4_Id)
    BEGIN
        INSERT INTO dbo.Proyectos (Id, Titulo, Ubicacion, Descripcion, TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo, EmpresaId, Empresa, ProvinciaId, DistritoId, CiudadId)
        VALUES (@P4_Id, 'EcoPraderas del Valle Verde', 'Av. El Mirador Km 8, Sector Rinconada Alta', 'Proyecto ecológico sostenible con huertos orgánicos, senderos peatonales y vistas espectaculares a la naturaleza.', 18, 0, 0, 18, 'S/ 42,000 - S/ 88,000', 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800', '35,000 m²', GETDATE(), 1, @EmpId, @EmpNom, @ProvLimaId, @DistCieneId, @CiudadValleId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Proyectos WHERE Id = @P5_Id)
    BEGIN
        INSERT INTO dbo.Proyectos (Id, Titulo, Ubicacion, Descripcion, TotalLotes, LotesVendidos, LotesReservados, LotesDisponibles, RangoPrecio, ImagenUrl, AreaTotal, FechaRegistro, Activo, EmpresaId, Empresa, ProvinciaId, DistritoId, CiudadId)
        VALUES (@P5_Id, 'Mirador Campestre Santa Anita', 'Fundo Santa Rosa s/n, Lote Rural 4, Lurín Country', 'Condominio boutique exclusivo con vista panorámica, canchas deportivas y pórtico de control automatizado.', 18, 0, 0, 18, 'S/ 55,000 - S/ 120,000', 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800', '40,000 m²', GETDATE(), 1, @EmpId, @EmpNom, @ProvLimaId, @DistCieneId, @CiudadValleId);
    END;

    -- 5. MANZANAS Y LOTES CONSECUTIVOS
    DECLARE @proys TABLE (pid VARCHAR(50));
    INSERT INTO @proys VALUES (@P1_Id), (@P2_Id), (@P3_Id), (@P4_Id), (@P5_Id);

    DECLARE @curPid VARCHAR(50);
    DECLARE curP CURSOR LOCAL FAST_FORWARD FOR SELECT pid FROM @proys;
    OPEN curP;
    FETCH NEXT FROM curP INTO @curPid;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM dbo.Manzanas WHERE Id = @curPid + '-MZA')
            INSERT INTO dbo.Manzanas (Id, ProyectoId, Nombre, TotalLotes, EmpresaId, Empresa)
            VALUES (@curPid + '-MZA', @curPid, 'Mz. A', 6, @EmpId, @EmpNom);

        IF NOT EXISTS (SELECT 1 FROM dbo.Manzanas WHERE Id = @curPid + '-MZB')
            INSERT INTO dbo.Manzanas (Id, ProyectoId, Nombre, TotalLotes, EmpresaId, Empresa)
            VALUES (@curPid + '-MZB', @curPid, 'Mz. B', 6, @EmpId, @EmpNom);

        IF NOT EXISTS (SELECT 1 FROM dbo.Manzanas WHERE Id = @curPid + '-MZC')
            INSERT INTO dbo.Manzanas (Id, ProyectoId, Nombre, TotalLotes, EmpresaId, Empresa)
            VALUES (@curPid + '-MZC', @curPid, 'Mz. C', 6, @EmpId, @EmpNom);

        DECLARE @mzas TABLE (mid VARCHAR(50), mnom VARCHAR(20));
        DELETE FROM @mzas;
        INSERT INTO @mzas VALUES (@curPid + '-MZA', 'Mz. A'), (@curPid + '-MZB', 'Mz. B'), (@curPid + '-MZC', 'Mz. C');

        DECLARE @curMid VARCHAR(50), @curMnom VARCHAR(20);
        DECLARE curM CURSOR LOCAL FAST_FORWARD FOR SELECT mid, mnom FROM @mzas;
        OPEN curM;
        FETCH NEXT FROM curM INTO @curMid, @curMnom;
        WHILE @@FETCH_STATUS = 0
        BEGIN
            DECLARE @i INT = 1;
            WHILE @i <= 6
            BEGIN
                DECLARE @loteId VARCHAR(50) = @curMid + '-LT' + CAST(@i AS VARCHAR(10));
                DECLARE @numLote NVARCHAR(20) = CAST(@i AS NVARCHAR(20));
                DECLARE @areaLot DECIMAL(18,2) = 120.00 + (@i * 15.00);
                DECLARE @precLot DECIMAL(18,2) = @areaLot * 380.00;
                DECLARE @estLot NVARCHAR(50) = 'Disponible';

                IF NOT EXISTS (SELECT 1 FROM dbo.Lotes WHERE Id = @loteId)
                BEGIN
                    INSERT INTO dbo.Lotes (Id, ProyectoId, ManzanaId, Numero, Area, Precio, Estado, CoordX, CoordY, Agua, Luz, Desague, Internet, FechaRegistro, EmpresaId, Empresa)
                    VALUES (@loteId, @curPid, @curMid, @numLote, @areaLot, @precLot, @estLot, 100 + (@i * 40), 100, 1, 1, 1, 1, GETDATE(), @EmpId, @EmpNom);
                END;

                SET @i = @i + 1;
            END;
            FETCH NEXT FROM curM INTO @curMid, @curMnom;
        END;
        CLOSE curM;
        DEALLOCATE curM;

        FETCH NEXT FROM curP INTO @curPid;
    END;
    CLOSE curP;
    DEALLOCATE curP;

    -- 6. ASESORES DE VENTA (4 Asesores)
    IF NOT EXISTS (SELECT 1 FROM dbo.Asesores WHERE Id = 'AS-01')
        INSERT INTO dbo.Asesores (Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl, Clave, Rol, FechaRegistro, EmpresaId, Empresa, Dni)
        VALUES ('AS-01', 'Carlos Mendoza Silva', '987112233', 'carlos.mendoza@geoventas.com', 15, 4.9, 1, 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100', '123', 'Asesor Principal', GETDATE(), @EmpId, @EmpNom, '41829102');

    IF NOT EXISTS (SELECT 1 FROM dbo.Asesores WHERE Id = 'AS-02')
        INSERT INTO dbo.Asesores (Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl, Clave, Rol, FechaRegistro, EmpresaId, Empresa, Dni)
        VALUES ('AS-02', 'Patricia Gómez Ramos', '988223344', 'patricia.gomez@geoventas.com', 12, 4.8, 1, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100', '123', 'Asesor de Ventas', GETDATE(), @EmpId, @EmpNom, '42938104');

    IF NOT EXISTS (SELECT 1 FROM dbo.Asesores WHERE Id = 'AS-03')
        INSERT INTO dbo.Asesores (Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl, Clave, Rol, FechaRegistro, EmpresaId, Empresa, Dni)
        VALUES ('AS-03', 'Fernando Quispe Aliaga', '977334455', 'fernando.quispe@geoventas.com', 8, 4.6, 1, 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100', '123', 'Asesor de Ventas', GETDATE(), @EmpId, @EmpNom, '45819203');

    IF NOT EXISTS (SELECT 1 FROM dbo.Asesores WHERE Id = 'AS-04')
        INSERT INTO dbo.Asesores (Id, Nombre, Telefono, Email, TotalVentas, Calificacion, Activo, AvatarUrl, Clave, Rol, FechaRegistro, EmpresaId, Empresa, Dni)
        VALUES ('AS-04', 'Elena Castro Morales', '966445566', 'elena.castro@geoventas.com', 10, 4.7, 1, 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=100', '123', 'Asesor de Ventas', GETDATE(), @EmpId, @EmpNom, '47192834');

    -- 7. LOS 10 CLIENTES
    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-01')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-01', 'Jorge Luis Pérez Quispe', '981234567', 'jorge.perez@gmail.com', @P1_Id, '1', 'Activo', GETDATE(), '41859201', 'Av. Las Gardenias 452, Urb. El Bosque', 'AS-01', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-02')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-02', 'Mariana Sofía Vargas Salas', '982345678', 'mariana.vargas@hotmail.com', @P1_Id, '2', 'Activo', GETDATE(), '72948102', 'Jr. Los Sauces 182, Urb. Valle Hermoso', 'AS-02', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-03')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-03', 'Roberto Carlos Flores Díaz', '983456789', 'roberto.flores@outlook.com', @P2_Id, '1', 'Activo', GETDATE(), '09384756', 'Calle Las Retamas 330, Chosica Country', 'AS-01', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-04')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-04', 'Lucía Elena Ramos Castro', '984567890', 'lucia.ramos@gmail.com', @P2_Id, '2', 'Activo', GETDATE(), '44819283', 'Av. Primavera 1120, Surco, Lima', 'AS-02', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-05')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-05', 'Víctor Manuel Soto Cruz', '985678901', 'victor.soto@gmail.com', @P3_Id, '1', 'Activo', GETDATE(), '46192837', 'Urb. Los Álamos Mz B Lote 4, Cieneguilla', 'AS-03', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-06')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-06', 'Gabriela Inés Huamán Rivera', '986789012', 'gabriela.huaman@yahoo.com', @P1_Id, '3', 'Interesado', GETDATE(), '71029384', 'Av. Circunvalación 880, Lurín', 'AS-02', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-07')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-07', 'Diego Alonso Paredes Vega', '987890123', 'diego.paredes@gmail.com', @P2_Id, '3', 'Interesado', GETDATE(), '47281920', 'Calle Alameda del Valle 234, Pachacámac', 'AS-01', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-08')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-08', 'Rosa María Tello Sánchez', '988901234', 'rosa.tello@hotmail.com', @P3_Id, '2', 'Nuevo', GETDATE(), '10293847', 'Av. El Sol 450, Chosica', 'AS-04', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-09')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-09', 'César Augusto Medina Rojas', '989012345', 'cesar.medina@gmail.com', @P4_Id, '1', 'Interesado', GETDATE(), '45892019', 'Jr. Cajaruro 123, Santa Anita', 'AS-03', @EmpId, @EmpNom);

    IF NOT EXISTS (SELECT 1 FROM dbo.Clientes WHERE Id = 'CLI-10')
        INSERT INTO dbo.Clientes (Id, Nombre, Telefono, Email, ProyectoInteresadoId, LoteInteresado, Estado, FechaRegistro, Dni, Direccion, AsesorId, EmpresaId, Empresa)
        VALUES ('CLI-10', 'Ana Patricia Villanueva Ruiz', '990123456', 'ana.villanueva@outlook.com', @P5_Id, '1', 'Por Firmar', GETDATE(), '70192834', 'Av. Angamos Este 1500, Surquillo', 'AS-02', @EmpId, @EmpNom);

    -- 8. LOS EXACTAMENTE 5 LOTES VENDIDOS
    DECLARE @LoteV1 VARCHAR(50) = @P1_Id + '-MZA-LT1';
    DECLARE @LoteV2 VARCHAR(50) = @P1_Id + '-MZA-LT2';
    DECLARE @LoteV3 VARCHAR(50) = @P2_Id + '-MZA-LT1';
    DECLARE @LoteV4 VARCHAR(50) = @P2_Id + '-MZA-LT2';
    DECLARE @LoteV5 VARCHAR(50) = @P3_Id + '-MZA-LT1';

    UPDATE dbo.Lotes SET Estado = 'Vendido', Precio = 51300.00, Area = 135.00 WHERE Id = @LoteV1;
    UPDATE dbo.Lotes SET Estado = 'Vendido', Precio = 57000.00, Area = 150.00 WHERE Id = @LoteV2;
    UPDATE dbo.Lotes SET Estado = 'Vendido', Precio = 51300.00, Area = 135.00 WHERE Id = @LoteV3;
    UPDATE dbo.Lotes SET Estado = 'Vendido', Precio = 57000.00, Area = 150.00 WHERE Id = @LoteV4;
    UPDATE dbo.Lotes SET Estado = 'Vendido', Precio = 51300.00, Area = 135.00 WHERE Id = @LoteV5;

    -- 9. INGRESOS (PAGOS Y PAGOCLIENTES)
    IF NOT EXISTS (SELECT 1 FROM dbo.Pagos WHERE Id = 'PAG-DEMO-01')
    BEGIN
        INSERT INTO dbo.Pagos (Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion, ClientesIds, ClientesNombres, AsesorId, AsesorNombre, ProyectoId, ProyectoNombre, ManzanaNombre, EmpresaId, Empresa, CajaId, Activo, NumeroRecibo, EsHistorico)
        VALUES ('PAG-DEMO-01', 'CLI-01', '1', 15000.00, DATEADD(DAY, -18, GETDATE()), 'Transferencia', 'Cuota Inicial Lote 1 Mz. A (Palmeras)', 'OP-774812', 'CLI-01', 'Jorge Luis Pérez Quispe', 'AS-01', 'Carlos Mendoza Silva', @P1_Id, 'Residencial Las Palmeras Country', 'Mz. A', @EmpId, @EmpNom, @CajaId, 1, 1001, 0);

        INSERT INTO dbo.PagoClientes (PagoId, ClienteId, EsPrincipal, FechaRegistro, EmpresaId, Empresa)
        VALUES ('PAG-DEMO-01', 'CLI-01', 1, GETDATE(), @EmpId, @EmpNom);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Pagos WHERE Id = 'PAG-DEMO-02')
    BEGIN
        INSERT INTO dbo.Pagos (Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion, ClientesIds, ClientesNombres, AsesorId, AsesorNombre, ProyectoId, ProyectoNombre, ManzanaNombre, EmpresaId, Empresa, CajaId, Activo, NumeroRecibo, EsHistorico)
        VALUES ('PAG-DEMO-02', 'CLI-02', '2', 20000.00, DATEADD(DAY, -15, GETDATE()), 'Transferencia', 'Cuota Inicial Lote 2 Mz. A (Palmeras)', 'OP-991204', 'CLI-02', 'Mariana Sofía Vargas Salas', 'AS-02', 'Patricia Gómez Ramos', @P1_Id, 'Residencial Las Palmeras Country', 'Mz. A', @EmpId, @EmpNom, @CajaId, 1, 1002, 0);

        INSERT INTO dbo.PagoClientes (PagoId, ClienteId, EsPrincipal, FechaRegistro, EmpresaId, Empresa)
        VALUES ('PAG-DEMO-02', 'CLI-02', 1, GETDATE(), @EmpId, @EmpNom);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Pagos WHERE Id = 'PAG-DEMO-03')
    BEGIN
        INSERT INTO dbo.Pagos (Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion, ClientesIds, ClientesNombres, AsesorId, AsesorNombre, ProyectoId, ProyectoNombre, ManzanaNombre, EmpresaId, Empresa, CajaId, Activo, NumeroRecibo, EsHistorico)
        VALUES ('PAG-DEMO-03', 'CLI-03', '1', 12000.00, DATEADD(DAY, -12, GETDATE()), 'Depósito Bancario', 'Separación y Cuota Inicial Lote 1 Mz. A (Álamos)', 'OP-661928', 'CLI-03', 'Roberto Carlos Flores Díaz', 'AS-01', 'Carlos Mendoza Silva', @P2_Id, 'Condominio Campestre Los Álamos', 'Mz. A', @EmpId, @EmpNom, @CajaId, 1, 1003, 0);

        INSERT INTO dbo.PagoClientes (PagoId, ClienteId, EsPrincipal, FechaRegistro, EmpresaId, Empresa)
        VALUES ('PAG-DEMO-03', 'CLI-03', 1, GETDATE(), @EmpId, @EmpNom);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Pagos WHERE Id = 'PAG-DEMO-04')
    BEGIN
        INSERT INTO dbo.Pagos (Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion, ClientesIds, ClientesNombres, AsesorId, AsesorNombre, ProyectoId, ProyectoNombre, ManzanaNombre, EmpresaId, Empresa, CajaId, Activo, NumeroRecibo, EsHistorico)
        VALUES ('PAG-DEMO-04', 'CLI-04', '2', 18500.00, DATEADD(DAY, -10, GETDATE()), 'Transferencia', 'Cuota Inicial Lote 2 Mz. A (Álamos)', 'OP-552410', 'CLI-04', 'Lucía Elena Ramos Castro', 'AS-02', 'Patricia Gómez Ramos', @P2_Id, 'Condominio Campestre Los Álamos', 'Mz. A', @EmpId, @EmpNom, @CajaId, 1, 1004, 0);

        INSERT INTO dbo.PagoClientes (PagoId, ClienteId, EsPrincipal, FechaRegistro, EmpresaId, Empresa)
        VALUES ('PAG-DEMO-04', 'CLI-04', 1, GETDATE(), @EmpId, @EmpNom);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Pagos WHERE Id = 'PAG-DEMO-05')
    BEGIN
        INSERT INTO dbo.Pagos (Id, ClienteId, NumeroLote, Monto, FechaPago, MetodoPago, Concepto, NroOperacion, ClientesIds, ClientesNombres, AsesorId, AsesorNombre, ProyectoId, ProyectoNombre, ManzanaNombre, EmpresaId, Empresa, CajaId, Activo, NumeroRecibo, EsHistorico)
        VALUES ('PAG-DEMO-05', 'CLI-05', '1', 14000.00, DATEADD(DAY, -7, GETDATE()), 'Yape', 'Separación y Cuota Inicial Lote 1 Mz. A (Valle Hermoso)', 'OP-331902', 'CLI-05', 'Víctor Manuel Soto Cruz', 'AS-03', 'Fernando Quispe Aliaga', @P3_Id, 'Villa Real de Valle Hermoso', 'Mz. A', @EmpId, @EmpNom, @CajaId, 1, 1005, 0);

        INSERT INTO dbo.PagoClientes (PagoId, ClienteId, EsPrincipal, FechaRegistro, EmpresaId, Empresa)
        VALUES ('PAG-DEMO-05', 'CLI-05', 1, GETDATE(), @EmpId, @EmpNom);
    END;

    -- 10. EGRESOS
    IF NOT EXISTS (SELECT 1 FROM dbo.Egresos WHERE NumeroOperacion = 'OP-EG-01')
    BEGIN
        INSERT INTO dbo.Egresos (Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, FechaRegistro, Activo, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -14, GETDATE()), 4500.00, 'Pago de comisión comercial por colocación de lotes demo', 'Transferencia', 'OP-EG-01', 'Carlos Mendoza Silva', '41829102', '987112233', GETDATE(), 1, @EmpId, @EmpNom, @CajaId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Egresos WHERE NumeroOperacion = 'OP-EG-02')
    BEGIN
        INSERT INTO dbo.Egresos (Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, FechaRegistro, Activo, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -11, GETDATE()), 1850.00, 'Servicios notariales y trámite de escrituración pública', 'Transferencia', 'OP-EG-02', 'Notaría Rodríguez & Asociados', '20491827364', '999887766', GETDATE(), 1, @EmpId, @EmpNom, @CajaId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Egresos WHERE NumeroOperacion = 'OP-EG-03')
    BEGIN
        INSERT INTO dbo.Egresos (Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, FechaRegistro, Activo, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -8, GETDATE()), 2400.00, 'Publicidad digital en Facebook, Instagram y Google Ads', 'Transferencia', 'OP-EG-03', 'Agencia de Marketing Inmobiliario', '20601928374', '988334411', GETDATE(), 1, @EmpId, @EmpNom, @CajaId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Egresos WHERE NumeroOperacion = 'OP-EG-04')
    BEGIN
        INSERT INTO dbo.Egresos (Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, FechaRegistro, Activo, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -5, GETDATE()), 1600.00, 'Mantenimiento, desbroce y señalización de manzanas de obra', 'Efectivo', 'OP-EG-04', 'Constructora y Servicios Norte E.I.R.L.', '20584910293', '977221199', GETDATE(), 1, @EmpId, @EmpNom, @CajaId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Egresos WHERE NumeroOperacion = 'OP-EG-05')
    BEGIN
        INSERT INTO dbo.Egresos (Fecha, Monto, Descripcion, TipoPago, NumeroOperacion, NombreReceptor, DniReceptor, CelularReceptor, FechaRegistro, Activo, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -1, GETDATE()), 950.00, 'Servicios de vigilancia privada y caseta de control de acceso', 'Efectivo', 'OP-EG-05', 'Seguridad Integral del Valle S.A.C.', '20512345678', '966554433', GETDATE(), 1, @EmpId, @EmpNom, @CajaId);
    END;

    -- 11. OTROS INGRESOS (INGRESOS DIARIOS)
    IF NOT EXISTS (SELECT 1 FROM dbo.IngresosDiarios WHERE NumeroOperacion = 'OP-ING-01')
    BEGIN
        INSERT INTO dbo.IngresosDiarios (Fecha, Descripcion, Monto, MetodoPago, ProyectoId, ManzanaId, LoteId, ClienteId, NumeroOperacion, UsuarioRegistro, FechaCreacion, EsEliminado, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -10, GETDATE()), 'Cobro por emisión de constancia de posesión y trámite administrativo', 450.00, 'Efectivo', @P1_Id, @P1_Id + '-MZA', @LoteV1, 'CLI-01', 'OP-ING-01', 'Elvis del Aguila', GETDATE(), 0, @EmpId, @EmpNom, @CajaId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.IngresosDiarios WHERE NumeroOperacion = 'OP-ING-02')
    BEGIN
        INSERT INTO dbo.IngresosDiarios (Fecha, Descripcion, Monto, MetodoPago, ProyectoId, ManzanaId, LoteId, ClienteId, NumeroOperacion, UsuarioRegistro, FechaCreacion, EsEliminado, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -7, GETDATE()), 'Servicio de levantamiento topográfico y replanteo de linderos', 850.00, 'Transferencia', @P2_Id, @P2_Id + '-MZA', @LoteV3, 'CLI-03', 'OP-ING-02', 'Elvis del Aguila', GETDATE(), 0, @EmpId, @EmpNom, @CajaId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.IngresosDiarios WHERE NumeroOperacion = 'OP-ING-03')
    BEGIN
        INSERT INTO dbo.IngresosDiarios (Fecha, Descripcion, Monto, MetodoPago, ProyectoId, ManzanaId, LoteId, ClienteId, NumeroOperacion, UsuarioRegistro, FechaCreacion, EsEliminado, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -4, GETDATE()), 'Alquiler temporal de módulo publicitario y caseta para exhibición', 1200.00, 'Transferencia', @P1_Id, NULL, NULL, NULL, 'OP-ING-03', 'Elvis del Aguila', GETDATE(), 0, @EmpId, @EmpNom, @CajaId);
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.IngresosDiarios WHERE NumeroOperacion = 'OP-ING-04')
    BEGIN
        INSERT INTO dbo.IngresosDiarios (Fecha, Descripcion, Monto, MetodoPago, ProyectoId, ManzanaId, LoteId, ClienteId, NumeroOperacion, UsuarioRegistro, FechaCreacion, EsEliminado, EmpresaId, Empresa, CajaId)
        VALUES (DATEADD(DAY, -1, GETDATE()), 'Cobro de penalidad administrativa por mora e intereses', 380.00, 'Yape', @P2_Id, @P2_Id + '-MZA', @LoteV4, 'CLI-04', 'OP-ING-04', 'Elvis del Aguila', GETDATE(), 0, @EmpId, @EmpNom, @CajaId);
    END;

    COMMIT TRANSACTION;
    SELECT 'Poblado completado' AS Resultado;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
