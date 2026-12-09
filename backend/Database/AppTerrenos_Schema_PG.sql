-- =================================================================================
-- SCRIPT DE BASE DE DATOS: appterrenosdb
-- Compatible con: PostgreSQL 14 / 15 / 16 / 17
-- Equivalente al AppTerrenos_Schema_SP.sql de SQL Server
-- Usa FUNCIONES PL/pgSQL en lugar de Stored Procedures
-- Convenciones: sin esquema dbo, parámetros con prefijo p_
-- =================================================================================

-- =================================================================================
-- 1. TABLAS PRINCIPALES
-- =================================================================================

-- Tabla: proyectos
CREATE TABLE IF NOT EXISTS proyectos (
    id          VARCHAR(20)     NOT NULL PRIMARY KEY,
    titulo      VARCHAR(150)    NOT NULL,
    ubicacion   VARCHAR(200)    NOT NULL,
    descripcion TEXT            NULL,
    total_lotes         INT     NOT NULL DEFAULT 0,
    lotes_vendidos      INT     NOT NULL DEFAULT 0,
    lotes_reservados    INT     NOT NULL DEFAULT 0,
    lotes_disponibles   INT     NOT NULL DEFAULT 0,
    rango_precio    VARCHAR(50)     NULL,
    imagen_url      VARCHAR(500)    NULL,
    area_total      VARCHAR(50)     NULL,
    fecha_registro  TIMESTAMP       NOT NULL DEFAULT NOW(),
    activo          BOOLEAN         NOT NULL DEFAULT TRUE
);

-- Tabla: manzanas
CREATE TABLE IF NOT EXISTS manzanas (
    id           VARCHAR(20)  NOT NULL PRIMARY KEY,
    proyecto_id  VARCHAR(20)  NOT NULL,
    nombre       VARCHAR(100) NOT NULL,
    total_lotes  INT          NOT NULL DEFAULT 0,
    CONSTRAINT fk_manzanas_proyectos FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE
);

-- Tabla: lotes
CREATE TABLE IF NOT EXISTS lotes (
    id           VARCHAR(20)    NOT NULL PRIMARY KEY,
    proyecto_id  VARCHAR(20)    NOT NULL,
    manzana_id   VARCHAR(20)    NOT NULL,
    numero       VARCHAR(20)    NOT NULL,
    area         NUMERIC(10,2)  NOT NULL,
    precio       NUMERIC(12,2)  NOT NULL,
    estado       VARCHAR(30)    NOT NULL DEFAULT 'Disponible',
    coord_x      INT            NOT NULL DEFAULT 0,
    coord_y      INT            NOT NULL DEFAULT 0,
    agua         BOOLEAN        NOT NULL DEFAULT TRUE,
    luz          BOOLEAN        NOT NULL DEFAULT TRUE,
    desague      BOOLEAN        NOT NULL DEFAULT TRUE,
    internet     BOOLEAN        NOT NULL DEFAULT TRUE,
    fecha_registro TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_lotes_proyectos FOREIGN KEY (proyecto_id) REFERENCES proyectos(id),
    CONSTRAINT fk_lotes_manzanas  FOREIGN KEY (manzana_id)  REFERENCES manzanas(id)
);

-- Tabla: clientes
CREATE TABLE IF NOT EXISTS clientes (
    id                      VARCHAR(20)  NOT NULL PRIMARY KEY,
    nombre                  VARCHAR(150) NOT NULL,
    telefono                VARCHAR(30)  NULL,
    email                   VARCHAR(150) NULL,
    proyecto_interesado_id  VARCHAR(20)  NULL,
    lote_interesado         VARCHAR(50)  NULL,
    estado                  VARCHAR(50)  NOT NULL DEFAULT 'Nuevo',
    fecha_registro          TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_clientes_proyectos FOREIGN KEY (proyecto_interesado_id) REFERENCES proyectos(id) ON DELETE SET NULL
);

-- Tabla: asesores
CREATE TABLE IF NOT EXISTS asesores (
    id             VARCHAR(20)    NOT NULL PRIMARY KEY,
    nombre         VARCHAR(150)   NOT NULL,
    telefono       VARCHAR(30)    NULL,
    email          VARCHAR(150)   NULL,
    total_ventas   INT            NOT NULL DEFAULT 0,
    calificacion   NUMERIC(3,1)   NOT NULL DEFAULT 5.0,
    activo         BOOLEAN        NOT NULL DEFAULT TRUE,
    avatar_url     VARCHAR(500)   NULL,
    clave          VARCHAR(100)   NOT NULL DEFAULT '123',
    rol            VARCHAR(50)    NOT NULL DEFAULT 'Asesor de Ventas',
    fecha_registro TIMESTAMP      NOT NULL DEFAULT NOW()
);

-- Tabla: pagos
CREATE TABLE IF NOT EXISTS pagos (
    id            VARCHAR(20)    NOT NULL PRIMARY KEY,
    cliente_id    VARCHAR(20)    NOT NULL,
    numero_lote   VARCHAR(50)    NOT NULL,
    monto         NUMERIC(12,2)  NOT NULL,
    fecha_pago    TIMESTAMP      NOT NULL DEFAULT NOW(),
    metodo_pago   VARCHAR(50)    NOT NULL,
    concepto      VARCHAR(100)   NOT NULL,
    nro_operacion VARCHAR(50)    NULL,
    CONSTRAINT fk_pagos_clientes FOREIGN KEY (cliente_id) REFERENCES clientes(id)
);

-- Tabla: archivos_planos (Historial y trazabilidad de planos subidos)
CREATE TABLE IF NOT EXISTS archivos_planos (
    id              VARCHAR(50)  NOT NULL PRIMARY KEY,
    proyecto_id     VARCHAR(20)  NULL,
    nombre_original VARCHAR(255) NOT NULL,
    nombre_interno  VARCHAR(255) NOT NULL,
    extension       VARCHAR(20)  NOT NULL,
    tamanio_bytes   BIGINT       NOT NULL,
    hash_sha256     VARCHAR(64)  NOT NULL,
    usuario_subio   VARCHAR(150) NULL,
    fecha_subida    TIMESTAMP    NOT NULL DEFAULT NOW(),
    estado          VARCHAR(50)  NOT NULL,
    mensaje_error   TEXT         NULL,
    CONSTRAINT fk_archivos_planos_proyectos FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE SET NULL
);

-- =================================================================================
-- 2. FUNCIONES PL/pgSQL (equivalentes a los Stored Procedures de SQL Server)
-- =================================================================================

-- ---------------------------------------------------------------------------------
-- AUTENTICACIÓN
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_usuario_login(p_email VARCHAR, p_password VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "Nombre" VARCHAR, "Telefono" VARCHAR, "Email" VARCHAR,
    "TotalVentas" INT, "Calificacion" NUMERIC, "Activo" BOOLEAN,
    "AvatarUrl" VARCHAR, "Rol" VARCHAR
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, nombre, telefono, email, total_ventas, calificacion, activo, avatar_url, rol
    FROM asesores
    WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_email))
      AND TRIM(clave) = TRIM(p_password)
      AND activo = TRUE;
END;
$$;


-- ---------------------------------------------------------------------------------
-- CRUD: PROYECTOS
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_proyecto_listar()
RETURNS TABLE (
    "Id" VARCHAR, "Titulo" VARCHAR, "Ubicacion" VARCHAR, "Descripcion" TEXT,
    "TotalLotes" INT, "LotesVendidos" INT, "LotesReservados" INT, "LotesDisponibles" INT,
    "RangoPrecio" VARCHAR, "ImagenUrl" VARCHAR, "AreaTotal" VARCHAR,
    "FechaRegistro" TIMESTAMP, "Activo" BOOLEAN
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, titulo, ubicacion, descripcion,
           total_lotes, lotes_vendidos, lotes_reservados, lotes_disponibles,
           rango_precio, imagen_url, area_total, fecha_registro, activo
    FROM proyectos
    WHERE activo = TRUE
    ORDER BY fecha_registro DESC;
END;
$$;

CREATE OR REPLACE FUNCTION sp_proyecto_obtenerporiid(p_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "Titulo" VARCHAR, "Ubicacion" VARCHAR, "Descripcion" TEXT,
    "TotalLotes" INT, "LotesVendidos" INT, "LotesReservados" INT, "LotesDisponibles" INT,
    "RangoPrecio" VARCHAR, "ImagenUrl" VARCHAR, "AreaTotal" VARCHAR,
    "FechaRegistro" TIMESTAMP, "Activo" BOOLEAN
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, titulo, ubicacion, descripcion,
           total_lotes, lotes_vendidos, lotes_reservados, lotes_disponibles,
           rango_precio, imagen_url, area_total, fecha_registro, activo
    FROM proyectos
    WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_proyecto_insertar(
    p_id VARCHAR, p_titulo VARCHAR, p_ubicacion VARCHAR, p_descripcion TEXT,
    p_total_lotes INT, p_rango_precio VARCHAR, p_imagen_url VARCHAR, p_area_total VARCHAR
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO proyectos (
        id, titulo, ubicacion, descripcion,
        total_lotes, lotes_vendidos, lotes_reservados, lotes_disponibles,
        rango_precio, imagen_url, area_total, activo
    )
    VALUES (
        p_id, p_titulo, p_ubicacion, p_descripcion,
        p_total_lotes, 0, 0, p_total_lotes,
        p_rango_precio, p_imagen_url, p_area_total, TRUE
    );
END;
$$;

CREATE OR REPLACE FUNCTION sp_proyecto_actualizar(
    p_id VARCHAR, p_titulo VARCHAR, p_ubicacion VARCHAR, p_descripcion TEXT,
    p_rango_precio VARCHAR, p_imagen_url VARCHAR, p_area_total VARCHAR
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE proyectos
    SET titulo       = p_titulo,
        ubicacion    = p_ubicacion,
        descripcion  = p_descripcion,
        rango_precio = p_rango_precio,
        imagen_url   = p_imagen_url,
        area_total   = p_area_total
    WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_proyecto_eliminar(p_id VARCHAR)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE proyectos SET activo = FALSE WHERE id = p_id;
END;
$$;

-- ---------------------------------------------------------------------------------
-- CRUD: MANZANAS
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_manzana_listarporproyecto(p_proyecto_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "ProyectoId" VARCHAR, "Nombre" VARCHAR, "TotalLotes" INT
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, proyecto_id, nombre, total_lotes
    FROM manzanas
    WHERE proyecto_id = p_proyecto_id
    ORDER BY nombre;
END;
$$;

CREATE OR REPLACE FUNCTION sp_manzana_insertar(
    p_id VARCHAR, p_proyecto_id VARCHAR, p_nombre VARCHAR, p_total_lotes INT
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO manzanas (id, proyecto_id, nombre, total_lotes)
    VALUES (p_id, p_proyecto_id, p_nombre, p_total_lotes);
END;
$$;

CREATE OR REPLACE FUNCTION sp_manzana_actualizar(p_id VARCHAR, p_nombre VARCHAR, p_total_lotes INT)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE manzanas
    SET nombre = p_nombre, total_lotes = p_total_lotes
    WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_manzana_eliminar(p_id VARCHAR)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM manzanas WHERE id = p_id;
END;
$$;

-- ---------------------------------------------------------------------------------
-- CRUD: LOTES
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_lote_listarporproyecto(p_proyecto_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "ProyectoId" VARCHAR, "ManzanaId" VARCHAR, "NombreManzana" VARCHAR,
    "Numero" VARCHAR, "Area" NUMERIC, "Precio" NUMERIC, "Estado" VARCHAR,
    "CoordX" INT, "CoordY" INT,
    "Agua" BOOLEAN, "Luz" BOOLEAN, "Desague" BOOLEAN, "Internet" BOOLEAN,
    "FechaRegistro" TIMESTAMP
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT l.id, l.proyecto_id, l.manzana_id, m.nombre,
           l.numero, l.area, l.precio, l.estado,
           l.coord_x, l.coord_y,
           l.agua, l.luz, l.desague, l.internet,
           l.fecha_registro
    FROM lotes l
    INNER JOIN manzanas m ON l.manzana_id = m.id
    WHERE l.proyecto_id = p_proyecto_id
    ORDER BY m.nombre, l.numero;
END;
$$;

CREATE OR REPLACE FUNCTION sp_lote_obtenerporiid(p_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "ProyectoId" VARCHAR, "ManzanaId" VARCHAR, "NombreManzana" VARCHAR,
    "Numero" VARCHAR, "Area" NUMERIC, "Precio" NUMERIC, "Estado" VARCHAR,
    "CoordX" INT, "CoordY" INT,
    "Agua" BOOLEAN, "Luz" BOOLEAN, "Desague" BOOLEAN, "Internet" BOOLEAN,
    "FechaRegistro" TIMESTAMP
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT l.id, l.proyecto_id, l.manzana_id, m.nombre,
           l.numero, l.area, l.precio, l.estado,
           l.coord_x, l.coord_y,
           l.agua, l.luz, l.desague, l.internet,
           l.fecha_registro
    FROM lotes l
    INNER JOIN manzanas m ON l.manzana_id = m.id
    WHERE l.id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_lote_insertar(
    p_id VARCHAR, p_proyecto_id VARCHAR, p_manzana_id VARCHAR,
    p_numero VARCHAR, p_area NUMERIC, p_precio NUMERIC,
    p_estado VARCHAR DEFAULT 'Disponible',
    p_coord_x INT DEFAULT 0, p_coord_y INT DEFAULT 0,
    p_agua BOOLEAN DEFAULT TRUE, p_luz BOOLEAN DEFAULT TRUE,
    p_desague BOOLEAN DEFAULT TRUE, p_internet BOOLEAN DEFAULT TRUE
)
RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE
    v_manzana_id VARCHAR(20) := NULL;
BEGIN
    -- Resolver o crear la Manzana automáticamente
    SELECT id INTO v_manzana_id FROM manzanas
    WHERE proyecto_id = p_proyecto_id AND id = p_manzana_id
    LIMIT 1;

    IF v_manzana_id IS NULL THEN
        SELECT id INTO v_manzana_id FROM manzanas
        WHERE proyecto_id = p_proyecto_id
          AND (nombre = p_manzana_id OR nombre = 'Manzana ' || p_manzana_id)
        LIMIT 1;
    END IF;

    IF v_manzana_id IS NULL THEN
        v_manzana_id := 'm-' || LEFT(p_proyecto_id, 4) || '-' || FLOOR(RANDOM() * 10000)::VARCHAR;
        INSERT INTO manzanas (id, proyecto_id, nombre, total_lotes)
        VALUES (v_manzana_id, p_proyecto_id, p_manzana_id, 0);
    END IF;

    IF p_id IS NULL OR TRIM(p_id) = '' THEN
        p_id := 'l-' || FLOOR(RANDOM() * 1000000)::VARCHAR;
    END IF;

    INSERT INTO lotes (
        id, proyecto_id, manzana_id, numero, area, precio, estado,
        coord_x, coord_y, agua, luz, desague, internet, fecha_registro
    )
    VALUES (
        p_id, p_proyecto_id, v_manzana_id, p_numero, p_area, p_precio, p_estado,
        p_coord_x, p_coord_y, p_agua, p_luz, p_desague, p_internet, NOW()
    );

    -- Actualizar contadores de manzana
    UPDATE manzanas
    SET total_lotes = (SELECT COUNT(1) FROM lotes WHERE manzana_id = v_manzana_id)
    WHERE id = v_manzana_id;

    -- Actualizar contadores del proyecto
    UPDATE proyectos
    SET total_lotes      = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = p_proyecto_id),
        lotes_disponibles = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = p_proyecto_id AND estado = 'Disponible'),
        lotes_reservados  = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = p_proyecto_id AND estado = 'Reservado'),
        lotes_vendidos    = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = p_proyecto_id AND estado = 'Vendido')
    WHERE id = p_proyecto_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_lote_actualizar(
    p_id VARCHAR, p_numero VARCHAR, p_area NUMERIC, p_precio NUMERIC,
    p_agua BOOLEAN, p_luz BOOLEAN, p_desague BOOLEAN, p_internet BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE lotes
    SET numero  = p_numero,
        area    = p_area,
        precio  = p_precio,
        agua    = p_agua,
        luz     = p_luz,
        desague = p_desague,
        internet = p_internet
    WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_lote_actualizarestado(p_id VARCHAR, p_nuevo_estado VARCHAR)
RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE
    v_proyecto_id VARCHAR(20);
BEGIN
    SELECT proyecto_id INTO v_proyecto_id FROM lotes WHERE id = p_id;

    IF v_proyecto_id IS NOT NULL THEN
        UPDATE lotes SET estado = p_nuevo_estado WHERE id = p_id;

        UPDATE proyectos
        SET lotes_disponibles = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = v_proyecto_id AND estado = 'Disponible'),
            lotes_reservados  = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = v_proyecto_id AND estado = 'Reservado'),
            lotes_vendidos    = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = v_proyecto_id AND estado = 'Vendido')
        WHERE id = v_proyecto_id;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION sp_lote_eliminar(p_id VARCHAR)
RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE
    v_proyecto_id VARCHAR(20);
BEGIN
    SELECT proyecto_id INTO v_proyecto_id FROM lotes WHERE id = p_id;
    DELETE FROM lotes WHERE id = p_id;

    IF v_proyecto_id IS NOT NULL THEN
        UPDATE proyectos
        SET total_lotes       = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = v_proyecto_id),
            lotes_disponibles = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = v_proyecto_id AND estado = 'Disponible'),
            lotes_reservados  = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = v_proyecto_id AND estado = 'Reservado'),
            lotes_vendidos    = (SELECT COUNT(1) FROM lotes WHERE proyecto_id = v_proyecto_id AND estado = 'Vendido')
        WHERE id = v_proyecto_id;
    END IF;
END;
$$;

-- ---------------------------------------------------------------------------------
-- CRUD: CLIENTES
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_cliente_listar()
RETURNS TABLE (
    "Id" VARCHAR, "Nombre" VARCHAR, "Telefono" VARCHAR, "Email" VARCHAR,
    "ProyectoInteresadoId" VARCHAR, "ProyectoInteresadoTitulo" VARCHAR,
    "LoteInteresado" VARCHAR, "Estado" VARCHAR, "FechaRegistro" TIMESTAMP
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT c.id, c.nombre, c.telefono, c.email,
           c.proyecto_interesado_id, p.titulo,
           c.lote_interesado, c.estado, c.fecha_registro
    FROM clientes c
    LEFT JOIN proyectos p ON c.proyecto_interesado_id = p.id
    ORDER BY c.fecha_registro DESC;
END;
$$;

CREATE OR REPLACE FUNCTION sp_cliente_obtenerporiid(p_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "Nombre" VARCHAR, "Telefono" VARCHAR, "Email" VARCHAR,
    "ProyectoInteresadoId" VARCHAR, "ProyectoInteresadoTitulo" VARCHAR,
    "LoteInteresado" VARCHAR, "Estado" VARCHAR, "FechaRegistro" TIMESTAMP
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT c.id, c.nombre, c.telefono, c.email,
           c.proyecto_interesado_id, p.titulo,
           c.lote_interesado, c.estado, c.fecha_registro
    FROM clientes c
    LEFT JOIN proyectos p ON c.proyecto_interesado_id = p.id
    WHERE c.id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_cliente_insertar(
    p_id VARCHAR, p_nombre VARCHAR, p_telefono VARCHAR, p_email VARCHAR,
    p_proyecto_interesado_id VARCHAR, p_lote_interesado VARCHAR, p_estado VARCHAR
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO clientes (id, nombre, telefono, email, proyecto_interesado_id, lote_interesado, estado)
    VALUES (p_id, p_nombre, p_telefono, p_email,
            NULLIF(p_proyecto_interesado_id, ''), p_lote_interesado, p_estado);
END;
$$;

CREATE OR REPLACE FUNCTION sp_cliente_actualizar(
    p_id VARCHAR, p_nombre VARCHAR, p_telefono VARCHAR, p_email VARCHAR,
    p_proyecto_interesado_id VARCHAR, p_lote_interesado VARCHAR, p_estado VARCHAR
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE clientes
    SET nombre                 = p_nombre,
        telefono               = p_telefono,
        email                  = p_email,
        proyecto_interesado_id = NULLIF(p_proyecto_interesado_id, ''),
        lote_interesado        = p_lote_interesado,
        estado                 = p_estado
    WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_cliente_eliminar(p_id VARCHAR)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM clientes WHERE id = p_id;
END;
$$;

-- ---------------------------------------------------------------------------------
-- CRUD: ASESORES
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_asesor_listar()
RETURNS TABLE (
    "Id" VARCHAR, "Nombre" VARCHAR, "Telefono" VARCHAR, "Email" VARCHAR,
    "TotalVentas" INT, "Calificacion" NUMERIC, "Activo" BOOLEAN,
    "AvatarUrl" VARCHAR, "FechaRegistro" TIMESTAMP
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, nombre, telefono, email, total_ventas, calificacion, activo, avatar_url, fecha_registro
    FROM asesores
    ORDER BY nombre;
END;
$$;

CREATE OR REPLACE FUNCTION sp_asesor_obtenerporiid(p_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "Nombre" VARCHAR, "Telefono" VARCHAR, "Email" VARCHAR,
    "TotalVentas" INT, "Calificacion" NUMERIC, "Activo" BOOLEAN,
    "AvatarUrl" VARCHAR, "FechaRegistro" TIMESTAMP
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, nombre, telefono, email, total_ventas, calificacion, activo, avatar_url, fecha_registro
    FROM asesores
    WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_asesor_insertar(
    p_id VARCHAR, p_nombre VARCHAR, p_telefono VARCHAR, p_email VARCHAR,
    p_avatar_url VARCHAR DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO asesores (id, nombre, telefono, email, total_ventas, calificacion, activo, avatar_url)
    VALUES (p_id, p_nombre, p_telefono, p_email, 0, 5.0, TRUE, p_avatar_url);
END;
$$;

CREATE OR REPLACE FUNCTION sp_asesor_cambiarestado(p_id VARCHAR, p_activo BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE asesores SET activo = p_activo WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_asesor_eliminar(p_id VARCHAR)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM asesores WHERE id = p_id;
END;
$$;

-- ---------------------------------------------------------------------------------
-- CRUD: PAGOS
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_pago_listar()
RETURNS TABLE (
    "Id" VARCHAR, "ClienteId" VARCHAR, "ClienteNombre" VARCHAR,
    "NumeroLote" VARCHAR, "Monto" NUMERIC, "FechaPago" TIMESTAMP,
    "MetodoPago" VARCHAR, "Concepto" VARCHAR, "NroOperacion" VARCHAR
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT p.id, p.cliente_id, c.nombre,
           p.numero_lote, p.monto, p.fecha_pago,
           p.metodo_pago, p.concepto, p.nro_operacion
    FROM pagos p
    INNER JOIN clientes c ON p.cliente_id = c.id
    ORDER BY p.fecha_pago DESC;
END;
$$;

CREATE OR REPLACE FUNCTION sp_pago_registrar(
    p_id VARCHAR, p_cliente_id VARCHAR, p_numero_lote VARCHAR,
    p_monto NUMERIC, p_metodo_pago VARCHAR, p_concepto VARCHAR,
    p_nro_operacion VARCHAR DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO pagos (id, cliente_id, numero_lote, monto, fecha_pago, metodo_pago, concepto, nro_operacion)
    VALUES (p_id, p_cliente_id, p_numero_lote, p_monto, NOW(), p_metodo_pago, p_concepto, p_nro_operacion);
END;
$$;

CREATE OR REPLACE FUNCTION sp_pago_eliminar(p_id VARCHAR)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM pagos WHERE id = p_id;
END;
$$;

-- ---------------------------------------------------------------------------------
-- DASHBOARD
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_dashboard_resumen()
RETURNS TABLE (
    "TotalProyectos" BIGINT, "TotalLotes" BIGINT, "LotesDisponibles" BIGINT,
    "LotesReservados" BIGINT, "LotesVendidos" BIGINT,
    "TotalClientes" BIGINT, "TotalRecaudado" NUMERIC
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT
        (SELECT COUNT(1) FROM proyectos WHERE activo = TRUE),
        (SELECT COUNT(1) FROM lotes),
        (SELECT COUNT(1) FROM lotes WHERE estado = 'Disponible'),
        (SELECT COUNT(1) FROM lotes WHERE estado = 'Reservado'),
        (SELECT COUNT(1) FROM lotes WHERE estado = 'Vendido'),
        (SELECT COUNT(1) FROM clientes),
        (SELECT COALESCE(SUM(monto), 0) FROM pagos);
END;
$$;

-- ---------------------------------------------------------------------------------
-- GESTIÓN DE PLANOS Y ARCHIVOS CAD
-- ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION sp_archivoplano_insertar(
    p_id VARCHAR,
    p_proyecto_id VARCHAR,
    p_nombre_original VARCHAR,
    p_nombre_interno VARCHAR,
    p_extension VARCHAR,
    p_tamanio_bytes BIGINT,
    p_hash_sha256 VARCHAR,
    p_usuario_subio VARCHAR,
    p_estado VARCHAR,
    p_mensaje_error TEXT
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO archivos_planos (
        id, proyecto_id, nombre_original, nombre_interno, extension,
        tamanio_bytes, hash_sha256, usuario_subio, fecha_subida, estado, mensaje_error
    )
    VALUES (
        p_id, p_proyecto_id, p_nombre_original, p_nombre_interno, p_extension,
        p_tamanio_bytes, p_hash_sha256, p_usuario_subio, NOW(), p_estado, p_mensaje_error
    );
END;
$$;

CREATE OR REPLACE FUNCTION sp_archivoplano_actualizarestado(
    p_id VARCHAR,
    p_estado VARCHAR,
    p_mensaje_error TEXT
)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE archivos_planos
    SET estado = p_estado,
        mensaje_error = p_mensaje_error
    WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_archivoplano_obtenerporid(p_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "ProyectoId" VARCHAR, "NombreOriginal" VARCHAR, "NombreInterno" VARCHAR, "Extension" VARCHAR,
    "TamanioBytes" BIGINT, "HashSha256" VARCHAR, "UsuarioSubio" VARCHAR, "FechaSubida" TIMESTAMP, "Estado" VARCHAR, "MensajeError" TEXT
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, proyecto_id, nombre_original, nombre_interno, extension,
           tamanio_bytes, hash_sha256, usuario_subio, fecha_subida, estado, mensaje_error
    FROM archivos_planos
    WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION sp_archivoplano_buscarporhashproyecto(p_hash_sha256 VARCHAR, p_proyecto_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "ProyectoId" VARCHAR, "NombreOriginal" VARCHAR, "NombreInterno" VARCHAR, "Extension" VARCHAR,
    "TamanioBytes" BIGINT, "HashSha256" VARCHAR, "UsuarioSubio" VARCHAR, "FechaSubida" TIMESTAMP, "Estado" VARCHAR, "MensajeError" TEXT
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, proyecto_id, nombre_original, nombre_interno, extension,
           tamanio_bytes, hash_sha256, usuario_subio, fecha_subida, estado, mensaje_error
    FROM archivos_planos
    WHERE hash_sha256 = p_hash_sha256
      AND (p_proyecto_id IS NULL OR proyecto_id = p_proyecto_id)
    LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION sp_archivoplano_listarporproyecto(p_proyecto_id VARCHAR)
RETURNS TABLE (
    "Id" VARCHAR, "ProyectoId" VARCHAR, "NombreOriginal" VARCHAR, "NombreInterno" VARCHAR, "Extension" VARCHAR,
    "TamanioBytes" BIGINT, "HashSha256" VARCHAR, "UsuarioSubio" VARCHAR, "FechaSubida" TIMESTAMP, "Estado" VARCHAR, "MensajeError" TEXT
)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT id, proyecto_id, nombre_original, nombre_interno, extension,
           tamanio_bytes, hash_sha256, usuario_subio, fecha_subida, estado, mensaje_error
    FROM archivos_planos
    WHERE proyecto_id = p_proyecto_id
    ORDER BY fecha_subida DESC;
END;
$$;

-- =================================================================================
-- 3. DATOS INICIALES (SEED DATA)
-- =================================================================================

-- Proyectos
INSERT INTO proyectos (id, titulo, ubicacion, descripcion, total_lotes, lotes_vendidos, lotes_reservados, lotes_disponibles, rango_precio, imagen_url, area_total)
VALUES
('p1', 'Portal del Sol', 'Cieneguilla, Lima', 'Exclusivo condominio campestre con sol todo el año, seguridad 24/7 y áreas comunes premium.', 120, 85, 15, 20, '$35,000 - $68,000', 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80', '45,000 m²'),
('p2', 'Praderas del Viento', 'Chaclacayo, Lima', 'Lotes residenciales listos para construir, rodeados de naturaleza con vista panorámica al valle.', 80, 42, 8, 30, '$28,000 - $52,000', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=80', '28,000 m²'),
('p3', 'Bosques Verdes', 'Oxapampa, Pasco', 'Lotes ecológicos en la selva central, ideales para cabañas de campo con servicios eco-amigables.', 50, 15, 5, 30, '$20,000 - $40,000', 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=600&q=80', '35,000 m²')
ON CONFLICT (id) DO NOTHING;

-- Manzanas
INSERT INTO manzanas (id, proyecto_id, nombre, total_lotes)
VALUES
('m-A',    'p1', 'Manzana A', 40),
('m-B',    'p1', 'Manzana B', 40),
('m-C',    'p1', 'Manzana C', 40),
('m-p2-A', 'p2', 'Manzana A', 40),
('m-p2-B', 'p2', 'Manzana B', 40)
ON CONFLICT (id) DO NOTHING;

-- Lotes
INSERT INTO lotes (id, proyecto_id, manzana_id, numero, area, precio, estado, coord_x, coord_y, agua, luz, desague, internet)
VALUES
('l1',  'p1', 'm-A',    '101', 120.00, 36000.00, 'Disponible', 50,  80,  TRUE, TRUE, TRUE, TRUE),
('l2',  'p1', 'm-A',    '102', 120.00, 36000.00, 'Vendido',    120, 80,  TRUE, TRUE, TRUE, FALSE),
('l3',  'p1', 'm-A',    '103', 150.00, 45000.00, 'Reservado',  190, 80,  TRUE, TRUE, TRUE, TRUE),
('l4',  'p1', 'm-A',    '104', 150.00, 45000.00, 'Disponible', 260, 80,  TRUE, TRUE, TRUE, TRUE),
('l5',  'p1', 'm-A',    '105', 200.00, 60000.00, 'Disponible', 330, 80,  TRUE, TRUE, TRUE, TRUE),
('l6',  'p1', 'm-B',    '201', 120.00, 38000.00, 'Vendido',    50,  160, TRUE, TRUE, TRUE, FALSE),
('l7',  'p1', 'm-B',    '202', 120.00, 38000.00, 'Disponible', 120, 160, TRUE, TRUE, TRUE, TRUE),
('l8',  'p1', 'm-B',    '203', 130.00, 41000.00, 'Reservado',  190, 160, TRUE, TRUE, TRUE, TRUE),
('l9',  'p1', 'm-B',    '204', 130.00, 41000.00, 'Disponible', 260, 160, TRUE, TRUE, TRUE, TRUE),
('l10', 'p2', 'm-p2-A', '101', 160.00, 32000.00, 'Disponible', 50,  100, TRUE, TRUE, FALSE, FALSE),
('l11', 'p2', 'm-p2-A', '102', 180.00, 36000.00, 'Vendido',    130, 100, TRUE, TRUE, TRUE, FALSE),
('l12', 'p2', 'm-p2-A', '103', 200.00, 40000.00, 'Disponible', 210, 100, TRUE, TRUE, TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Clientes
INSERT INTO clientes (id, nombre, telefono, email, proyecto_interesado_id, lote_interesado, estado)
VALUES
('c1', 'Carlos Mendoza',    '+51 987 654 321', 'carlos.m@gmail.com',       'p1', '103', 'Interesado'),
('c2', 'Ana Sofía Torres',  '+51 912 345 678', 'ana.torres@hotmail.com',   'p1', '102', 'Activo'),
('c3', 'Ricardo Guerrero',  '+51 955 888 777', 'rguerrero@outlook.com',    'p2', '102', 'Por Firmar'),
('c4', 'María Elena Prado', '+51 944 123 456', 'maria.prado@gmail.com',    'p3', 'N/A', 'Nuevo')
ON CONFLICT (id) DO NOTHING;

-- Asesores
INSERT INTO asesores (id, nombre, telefono, email, total_ventas, calificacion, activo, avatar_url, clave, rol)
VALUES
('a1', 'Elvis del Aguila',  '+51 999 111 222', 'elvis.advisor@appterrenos.com', 18, 4.9, TRUE,  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80', '123', 'Asesor Principal'),
('a2', 'Lucía Fernández',   '+51 988 222 333', 'lucia.f@appterrenos.com',       12, 4.7, TRUE,  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80', '123', 'Asesor de Ventas'),
('a3', 'Roberto Valdivia',  '+51 977 333 444', 'roberto.v@appterrenos.com',      8, 4.5, FALSE, 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=80&q=80', '123', 'Asesor de Ventas')
ON CONFLICT (id) DO NOTHING;

-- Pagos
INSERT INTO pagos (id, cliente_id, numero_lote, monto, fecha_pago, metodo_pago, concepto, nro_operacion)
VALUES
('pay1', 'c2', '102',       15000.00, '2026-08-10', 'Transferencia',       'Cuota Inicial', 'OP-774812'),
('pay2', 'c2', '102',        1200.00, '2026-08-20', 'Tarjeta de Crédito',  'Cuota 01',      'OP-882319'),
('pay3', 'c3', '102 (P2)',   8000.00, '2026-08-15', 'Depósito Bancario',   'Reserva',       'OP-991204')
ON CONFLICT (id) DO NOTHING;

-- =================================================================================
-- Tabla: ingresos_diarios (Tesorería)
-- =================================================================================
CREATE TABLE IF NOT EXISTS ingresos_diarios (
    id SERIAL PRIMARY KEY,
    fecha TIMESTAMPTZ NOT NULL,
    descripcion VARCHAR(250) NOT NULL,
    monto NUMERIC(18,2) NOT NULL,
    metodo_pago VARCHAR(50) NOT NULL DEFAULT 'Efectivo',
    proyecto_id VARCHAR(20) NULL REFERENCES proyectos(id) ON DELETE SET NULL,
    manzana_id VARCHAR(20) NULL REFERENCES manzanas(id) ON DELETE NO ACTION,
    lote_id VARCHAR(20) NULL REFERENCES lotes(id) ON DELETE SET NULL,
    cliente_id VARCHAR(20) NULL REFERENCES clientes(id) ON DELETE SET NULL,
    numero_operacion VARCHAR(50) NULL,
    usuario_registro VARCHAR(100) NOT NULL DEFAULT 'Sistema',
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    es_eliminado BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_eliminacion TIMESTAMPTZ NULL,
    usuario_eliminacion VARCHAR(100) NULL,
    motivo_eliminacion VARCHAR(250) NULL,
    CONSTRAINT ck_ingresos_monto CHECK (monto > 0)
);

CREATE INDEX IF NOT EXISTS ix_ingresos_fecha ON ingresos_diarios(fecha DESC) WHERE es_eliminado = FALSE;
CREATE INDEX IF NOT EXISTS ix_ingresos_proyecto ON ingresos_diarios(proyecto_id) WHERE es_eliminado = FALSE;
CREATE INDEX IF NOT EXISTS ix_ingresos_cliente ON ingresos_diarios(cliente_id) WHERE es_eliminado = FALSE;
CREATE INDEX IF NOT EXISTS ix_ingresos_operacion ON ingresos_diarios(metodo_pago, numero_operacion, fecha) WHERE es_eliminado = FALSE AND numero_operacion IS NOT NULL;

