-- script maestro de esquema e historico comercial 2025-2026 para Equipos Inoxidables Luxman

DROP TABLE IF EXISTS actas_entrega;
DROP TABLE IF EXISTS proyectos_venta;
DROP TABLE IF EXISTS calculos_tanques;
DROP TABLE IF EXISTS solicitudes_contacto;
DROP TABLE IF EXISTS cotizaciones;
DROP TABLE IF EXISTS clientes;

-- 1. tabla de clientes con sector industrial y persona de contacto
CREATE TABLE clientes (
    id_cliente      SERIAL PRIMARY KEY,
    nombre_cliente  VARCHAR(150) NOT NULL,
    nombre_contacto VARCHAR(200) DEFAULT 'Por definir',
    sector          VARCHAR(60) NOT NULL DEFAULT 'Otro',
    rfc_cliente     VARCHAR(20),
    telefono        VARCHAR(30),
    correo          VARCHAR(150),
    tiene_descuento BOOLEAN NOT NULL DEFAULT FALSE,
    eliminado       BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_alta      TIMESTAMP DEFAULT NOW()
);

-- 2. tabla de cotizaciones rapidas heredadas
CREATE TABLE cotizaciones (
    id_cotizacion       SERIAL PRIMARY KEY,
    numero_folio        INTEGER NOT NULL DEFAULT 1,
    id_cliente          INTEGER REFERENCES clientes(id_cliente) ON DELETE SET NULL,
    radio_m             NUMERIC(10,4) DEFAULT 0,
    longitud_m          NUMERIC(10,4) DEFAULT 0,
    tipo_fondo          VARCHAR(30) DEFAULT 'Plano',
    diametro_m          NUMERIC(10,4) DEFAULT 0,
    volumen_m3          NUMERIC(12,4) DEFAULT 0,
    litros_tanque       NUMERIC(14,2) NOT NULL CHECK (litros_tanque > 0),
    perimetro_m         NUMERIC(10,4) DEFAULT 0,
    area_lamina_m2      NUMERIC(12,4) DEFAULT 0,
    tipo_acero          VARCHAR(5) NOT NULL CHECK (tipo_acero IN ('304', '316')),
    tiene_agitacion     BOOLEAN DEFAULT FALSE,
    precio_base         NUMERIC(14,2),
    precio_final        NUMERIC(14,2),
    cotizacion_aprobada BOOLEAN DEFAULT FALSE,
    eliminado           BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_creacion      TIMESTAMP DEFAULT NOW()
);

-- 3. tabla de la calculadora tecnica interna del Ing. Raul
CREATE TABLE calculos_tanques (
    id_calculo             SERIAL PRIMARY KEY,
    numero_folio           INTEGER NOT NULL DEFAULT 1,
    id_cliente             INTEGER REFERENCES clientes(id_cliente) ON DELETE SET NULL,
    nombre_referencia      VARCHAR(150),
    modo_calculo           VARCHAR(30) NOT NULL DEFAULT 'por_medidas',
    litros_deseados        NUMERIC(14,2) NOT NULL DEFAULT 0,
    radio_m                NUMERIC(10,4) NOT NULL CHECK (radio_m > 0),
    longitud_m             NUMERIC(10,4) NOT NULL CHECK (longitud_m > 0),
    tipo_fondo             VARCHAR(30) NOT NULL CHECK (tipo_fondo IN ('Plano', 'Cónico', 'Toriesférico')),
    diametro_m             NUMERIC(10,4) NOT NULL,
    volumen_cilindro_m3    NUMERIC(12,4) NOT NULL DEFAULT 0,
    volumen_fondo_m3       NUMERIC(12,4) NOT NULL DEFAULT 0,
    volumen_total_m3       NUMERIC(12,4) NOT NULL DEFAULT 0,
    volumen_m3             NUMERIC(12,4) NOT NULL DEFAULT 0,
    litros_tanque          NUMERIC(14,2) NOT NULL,
    perimetro_m            NUMERIC(10,4) NOT NULL,
    area_lamina_m2         NUMERIC(12,4) NOT NULL,
    medida_hoja            VARCHAR(20) NOT NULL CHECK (medida_hoja IN ('1.22x2.44', '1.22x3.05', '1.52x3.05')),
    cantidad_hojas         INTEGER NOT NULL CHECK (cantidad_hojas > 0),
    precio_hoja            NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (precio_hoja >= 0),
    costo_total_lamina     NUMERIC(14,2) NOT NULL DEFAULT 0,
    materiales_json        JSONB NOT NULL DEFAULT '[]'::jsonb,
    costo_total_materiales NUMERIC(14,2) NOT NULL DEFAULT 0,
    notas                  TEXT,
    eliminado              BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_creacion         TIMESTAMP DEFAULT NOW()
);

-- 4. tabla de prospectos recibidos desde la landing page
CREATE TABLE solicitudes_contacto (
    id_solicitud              SERIAL PRIMARY KEY,
    folio                     VARCHAR(30),
    nombre                    VARCHAR(150) NOT NULL,
    empresa                   VARCHAR(150),
    correo                    VARCHAR(150) NOT NULL,
    telefono                  VARCHAR(30) NOT NULL,
    sector                    VARCHAR(60),
    tipo_equipo               VARCHAR(100),
    mensaje                   TEXT,
    estado_solicitud          VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado_solicitud IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
    correo_cotizacion_enviado BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_correo_cotizacion   TIMESTAMPTZ,
    id_pdf_cotizacion         VARCHAR(64),
    atendida                  BOOLEAN DEFAULT FALSE,
    eliminada                 BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_eliminacion         TIMESTAMPTZ,
    fecha_creacion            TIMESTAMP DEFAULT NOW()
);

-- 5. tabla central de ventas, cierre comercial, facturacion y seguimiento de fabricacion
CREATE TABLE proyectos_venta (
    id_proyecto               SERIAL PRIMARY KEY,
    numero_folio              INTEGER NOT NULL DEFAULT 1,
    folio                     VARCHAR(30),
    id_cliente                INTEGER REFERENCES clientes(id_cliente) ON DELETE SET NULL,
    id_solicitud              INTEGER REFERENCES solicitudes_contacto(id_solicitud) ON DELETE SET NULL,
    id_calculo                INTEGER REFERENCES calculos_tanques(id_calculo) ON DELETE SET NULL,
    nombre_proyecto           VARCHAR(200) NOT NULL,
    sector                    VARCHAR(60) NOT NULL DEFAULT 'Otro',
    monto_cotizado            NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (monto_cotizado >= 0),
    porcentaje_anticipo       NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (porcentaje_anticipo >= 0 AND porcentaje_anticipo <= 100),
    monto_anticipo            NUMERIC(14,2) NOT NULL DEFAULT 0,
    rfc_facturacion           VARCHAR(20),
    razon_social_facturacion  VARCHAR(200),
    uso_cfdi                  VARCHAR(120),
    regimen_fiscal            VARCHAR(140),
    metodo_pago               VARCHAR(80),
    forma_pago                VARCHAR(100),
    subtotal_factura          NUMERIC(14,2) NOT NULL DEFAULT 0,
    iva_factura               NUMERIC(14,2) NOT NULL DEFAULT 0,
    total_factura             NUMERIC(14,2) NOT NULL DEFAULT 0,
    estado_facturacion        VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado_facturacion IN ('PENDIENTE', 'ANTICIPO_FACTURADO', 'FACTURADO_TOTAL')),
    folio_factura             VARCHAR(30),
    fecha_facturacion         TIMESTAMP,
    estado_venta              VARCHAR(20) NOT NULL DEFAULT 'COTIZADO' CHECK (estado_venta IN ('COTIZADO', 'APROBADO', 'RECHAZADO')),
    etapa_fabricacion         VARCHAR(80) NOT NULL DEFAULT 'Cotizado',
    acta_entrega_generada     BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_acta_entrega        TIMESTAMPTZ,
    nombre_receptor_acta      VARCHAR(150),
    fecha_compromiso_entrega  DATE,
    fecha_creacion            TIMESTAMP DEFAULT NOW(),
    fecha_cierre              TIMESTAMP,
    eliminado                 BOOLEAN NOT NULL DEFAULT FALSE
);

-- 6. tabla de actas de entrega logistica con firma digital en base64
CREATE TABLE actas_entrega (
    id_acta           SERIAL PRIMARY KEY,
    numero_folio      INTEGER NOT NULL DEFAULT 1,
    id_proyecto       INTEGER REFERENCES proyectos_venta(id_proyecto) ON DELETE SET NULL,
    nombre_receptor   VARCHAR(150) NOT NULL,
    puesto_receptor   VARCHAR(120),
    observaciones     TEXT,
    firma_base64      TEXT NOT NULL,
    fecha_entrega     TIMESTAMP DEFAULT NOW(),
    eliminado         BOOLEAN NOT NULL DEFAULT FALSE,
    eliminada         BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_eliminacion TIMESTAMPTZ
);

CREATE INDEX idx_cotizaciones_cliente ON cotizaciones(id_cliente);
CREATE INDEX idx_calculos_tanques_fecha ON calculos_tanques(fecha_creacion DESC);
CREATE INDEX idx_calculos_tanques_cliente ON calculos_tanques(id_cliente);
CREATE INDEX idx_calculos_tanques_eliminado ON calculos_tanques(eliminado, numero_folio);
CREATE INDEX idx_proyectos_venta_activo ON proyectos_venta(eliminado, numero_folio);
CREATE INDEX idx_proyectos_venta_cliente ON proyectos_venta(id_cliente);
CREATE INDEX idx_actas_entrega_proyecto ON actas_entrega(id_proyecto);

-- =====================================================================
-- CATALOGO INICIAL DE 10 CLIENTES MEXICANOS REALISTAS (ALTA 2025)
-- =====================================================================
INSERT INTO clientes (nombre_cliente, nombre_contacto, sector, rfc_cliente, telefono, correo, tiene_descuento, fecha_alta) VALUES
    ('Cosméticos Naturales Ideal SA de CV', 'Ing. Minerva Hernández', 'Cosmética', 'CNI1405228H4', '55 5389 4120', 'compras@cosmeticosideal.com.mx', FALSE, '2025-01-06 09:00:00'),
    ('Farbe SA de CV', 'Por definir', 'Química', 'FAR081113K92', '55 5714 8830', 'ingenieria@farbemexico.com', FALSE, '2025-01-06 09:05:00'),
    ('Lácteos del Norte SA de CV', 'Por definir', 'Agroalimentaria', 'LNO010101ABC', '81 1234 5678', 'compras@lacteosdelnorte.com', TRUE, '2025-01-06 09:10:00'),
    ('Laboratorios BioFarma del Bajío SA de CV', 'Por definir', 'Farmacéutica', 'LBB160309M41', '477 718 9045', 'planta@biofarmabajio.mx', FALSE, '2025-01-08 10:00:00'),
    ('Alimentos y Derivados La Huasteca SA de CV', 'Por definir', 'Agroalimentaria', 'ADL120817P76', '444 824 6310', 'proyectos@lahuastecaalimentos.com', FALSE, '2025-01-12 11:00:00'),
    ('Dermocosmética Botánica de Occidente SA de CV', 'Por definir', 'Cosmética', 'DBO190225T18', '33 3615 7420', 'adquisiciones@dermobotanica.mx', FALSE, '2025-01-15 10:30:00'),
    ('Especialidades Químicas Ecatepec SA de CV', 'Por definir', 'Química', 'EQE110704R53', '55 5836 2291', 'gerencia.planta@equimecatepec.com.mx', FALSE, '2025-01-18 12:00:00'),
    ('Ingeniería en Aguas Industriales del Centro SA de CV', 'Por definir', 'Tratamiento de Aguas', 'IAI150930V69', '442 215 4870', 'operaciones@aguasdelcentro.mx', FALSE, '2025-01-22 09:30:00'),
    ('Farmacéutica Sanitaria Metropolitana SA de CV', 'Por definir', 'Farmacéutica', 'FSM130412J85', '55 5547 9302', 'mantenimiento@farmametropolitana.com', FALSE, '2025-02-03 14:00:00'),
    ('Procesadora Agroindustrial de Puebla SA de CV', 'Por definir', 'Agroalimentaria', 'PAP171019L34', '222 248 5190', 'compras@agropuebla.com.mx', FALSE, '2025-02-10 10:15:00');

-- =====================================================================
-- HISTORICO COMERCIAL 2025-2026 (40 PROYECTOS: 17 APROBADOS [42.5%], 19 RECHAZADOS, 4 COTIZADOS)
-- RANGO ESTRICTO DE MONTOS: $80,000 A $160,000 MXN (< $200,000 MXN)
-- =====================================================================
INSERT INTO proyectos_venta (
    numero_folio, id_cliente, nombre_proyecto, sector,
    monto_cotizado, porcentaje_anticipo, monto_anticipo,
    rfc_facturacion, razon_social_facturacion,
    uso_cfdi, regimen_fiscal, metodo_pago, forma_pago,
    subtotal_factura, iva_factura, total_factura,
    estado_facturacion, folio_factura, fecha_facturacion,
    estado_venta, etapa_fabricacion,
    fecha_compromiso_entrega, fecha_creacion, fecha_cierre, eliminado
) VALUES
    -- ===== 2025 (22 proyectos: 10 APROBADO en Entregado + 12 RECHAZADO) =====
    (1, 3, 'Tanque de Recepción Sanitario 1,500 L Fondo Cónico', 'Agroalimentaria', 124000.00, 50.00, 62000.00, 'LNO010101ABC', 'Lácteos del Norte SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 124000.00, 19840.00, 143840.00, 'FACTURADO_TOTAL', 'FAC-2025-001', '2025-02-14 14:10:00', 'APROBADO', 'Entregado', '2025-02-14', '2025-01-10 10:15:00', '2025-01-15 16:30:00', FALSE),
    (2, 6, 'Marmita Fundidora de Ceras 300 L AISI 304', 'Cosmética', 96000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-01-22 11:20:00', '2025-02-04 13:00:00', FALSE),
    (3, 1, 'Marmita Enchaquetada con Agitación 500 L', 'Cosmética', 142000.00, 50.00, 71000.00, 'CNI1405228H4', 'Cosméticos Naturales Ideal SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 142000.00, 22720.00, 164720.00, 'FACTURADO_TOTAL', 'FAC-2025-002', '2025-03-18 14:15:00', 'APROBADO', 'Entregado', '2025-03-18', '2025-02-05 09:45:00', '2025-02-11 17:10:00', FALSE),
    (4, 7, 'Tanque Dosificador de Reactivos 800 L AISI 316', 'Química', 118000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-02-18 12:00:00', '2025-03-03 10:30:00', FALSE),
    (5, 4, 'Tanque de Preparación Estéril 600 L Fondo Toriesférico', 'Farmacéutica', 156000.00, 50.00, 78000.00, 'LBB160309M41', 'Laboratorios BioFarma del Bajío SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 156000.00, 24960.00, 180960.00, 'FACTURADO_TOTAL', 'FAC-2025-003', '2025-04-15 14:00:00', 'APROBADO', 'Entregado', '2025-04-15', '2025-03-04 11:30:00', '2025-03-10 15:20:00', FALSE),
    (6, 5, 'Tina Quesera Sanitaria 600 L Fondo Plano', 'Agroalimentaria', 84000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-03-19 15:40:00', '2025-04-02 11:15:00', FALSE),
    (7, 8, 'Tanque Pulmón de Agua Osmotizada 2,000 L', 'Tratamiento de Aguas', 132000.00, 50.00, 66000.00, 'IAI150930V69', 'Ingeniería en Aguas Industriales del Centro SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 132000.00, 21120.00, 153120.00, 'FACTURADO_TOTAL', 'FAC-2025-004', '2025-05-16 14:30:00', 'APROBADO', 'Entregado', '2025-05-16', '2025-04-03 09:30:00', '2025-04-09 18:00:00', FALSE),
    (8, 9, 'Tanque Colector Sanitario 1,000 L AISI 316L', 'Farmacéutica', 158000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-04-17 16:15:00', '2025-05-02 11:40:00', FALSE),
    (9, 2, 'Tanque Mezclador Químico 1,200 L AISI 316', 'Química', 148000.00, 60.00, 88800.00, 'FAR081113K92', 'Farbe SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 148000.00, 23680.00, 171680.00, 'FACTURADO_TOTAL', 'FAC-2025-005', '2025-06-19 14:20:00', 'APROBADO', 'Entregado', '2025-06-19', '2025-05-06 10:30:00', '2025-05-12 16:45:00', FALSE),
    (10, 10, 'Tanque Mezclador de Jarabes 1,000 L', 'Agroalimentaria', 112000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-05-21 13:10:00', '2025-06-04 12:30:00', FALSE),
    (11, 5, 'Mezcladora Horizontal Inoxidable 500 L', 'Agroalimentaria', 138000.00, 50.00, 69000.00, 'ADL120817P76', 'Alimentos y Derivados La Huasteca SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 138000.00, 22080.00, 160080.00, 'FACTURADO_TOTAL', 'FAC-2025-006', '2025-07-22 14:00:00', 'APROBADO', 'Entregado', '2025-07-22', '2025-06-09 11:00:00', '2025-06-16 15:45:00', FALSE),
    (12, 1, 'Tanque Almacenamiento Glicerina 1,500 L', 'Cosmética', 108000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-06-25 10:50:00', '2025-07-09 13:25:00', FALSE),
    (13, 9, 'Tanque Móvil Sanitario 400 L Acabado Espejo', 'Farmacéutica', 115000.00, 50.00, 57500.00, 'FSM130412J85', 'Farmacéutica Sanitaria Metropolitana SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 115000.00, 18400.00, 133400.00, 'FACTURADO_TOTAL', 'FAC-2025-007', '2025-08-25 14:10:00', 'APROBADO', 'Entregado', '2025-08-25', '2025-07-11 10:20:00', '2025-07-17 16:00:00', FALSE),
    (14, 2, 'Sistema de Agitación Turbina Inoxidable 1,500 L', 'Química', 82000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-07-28 12:40:00', '2025-08-11 10:00:00', FALSE),
    (15, 10, 'Marmita de Volteo Sanitaria 400 L AISI 304', 'Agroalimentaria', 119000.00, 50.00, 59500.00, 'PAP171019L34', 'Procesadora Agroindustrial de Puebla SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 119000.00, 19040.00, 138040.00, 'FACTURADO_TOTAL', 'FAC-2025-008', '2025-09-24 14:30:00', 'APROBADO', 'Entregado', '2025-09-24', '2025-08-12 09:40:00', '2025-08-18 17:00:00', FALSE),
    (16, 8, 'Filtro Multimedia en Acero Inoxidable 304 de 1,500 L', 'Tratamiento de Aguas', 129000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-08-27 14:20:00', '2025-09-10 16:10:00', FALSE),
    (17, 6, 'Tanque Emulsionador Cosmético 500 L', 'Cosmética', 136000.00, 50.00, 68000.00, 'DBO190225T18', 'Dermocosmética Botánica de Occidente SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 136000.00, 21760.00, 157760.00, 'FACTURADO_TOTAL', 'FAC-2025-009', '2025-10-27 14:15:00', 'APROBADO', 'Entregado', '2025-10-27', '2025-09-11 10:15:00', '2025-09-17 16:20:00', FALSE),
    (18, 3, 'Tanque Isotérmico de Crema 1,200 L', 'Agroalimentaria', 145000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-09-29 11:05:00', '2025-10-13 12:15:00', FALSE),
    (19, 7, 'Tanque de Neutralización 1,500 L AISI 316', 'Química', 152000.00, 50.00, 76000.00, 'EQE110704R53', 'Especialidades Químicas Ecatepec SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 152000.00, 24320.00, 176320.00, 'FACTURADO_TOTAL', 'FAC-2025-010', '2025-11-28 14:20:00', 'APROBADO', 'Entregado', '2025-11-28', '2025-10-15 10:25:00', '2025-10-21 17:05:00', FALSE),
    (20, 4, 'Recipiente Presurizado Sanitario 250 L AISI 316L', 'Farmacéutica', 134000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-10-30 15:10:00', '2025-11-14 11:30:00', FALSE),
    (21, 5, 'Tolva Cónica Dosificadora Inoxidable 800 L', 'Agroalimentaria', 88000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-11-18 10:30:00', '2025-12-02 14:00:00', FALSE),
    (22, 6, 'Tanque Pulmón de Hidrolatos 1,000 L', 'Cosmética', 98000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2025-12-04 12:15:00', '2025-12-18 16:30:00', FALSE),

    -- ===== 2026 (18 proyectos: 6 Entregado + 1 activo en taller + 7 RECHAZADO + 4 COTIZADO) =====
    (23, 3, 'Tanque Pasteurizador Lácteo 1,000 L Fondo Cónico', 'Agroalimentaria', 146000.00, 50.00, 73000.00, 'LNO010101ABC', 'Lácteos del Norte SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 146000.00, 23360.00, 169360.00, 'FACTURADO_TOTAL', 'FAC-2026-001', '2026-02-27 14:15:00', 'APROBADO', 'Entregado', '2026-02-27', '2026-01-14 10:15:00', '2026-01-20 15:40:00', FALSE),
    (24, 10, 'Tanque de Salmuera Inoxidable 1,200 L AISI 316', 'Agroalimentaria', 114000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2026-02-04 10:15:00', '2026-02-18 12:00:00', FALSE),
    (25, 8, 'Tanque de Agua Purificada 2,500 L AISI 304', 'Tratamiento de Aguas', 139000.00, 50.00, 69500.00, 'IAI150930V69', 'Ingeniería en Aguas Industriales del Centro SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 139000.00, 22240.00, 161240.00, 'FACTURADO_TOTAL', 'FAC-2026-002', '2026-04-17 14:20:00', 'APROBADO', 'Entregado', '2026-04-17', '2026-03-03 09:40:00', '2026-03-09 16:20:00', FALSE),
    (26, 1, 'Marmita Mezcladora de Cremas 300 L', 'Cosmética', 105000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2026-03-25 13:30:00', '2026-04-08 11:10:00', FALSE),
    (27, 4, 'Tanque de Soluciones Estériles 500 L AISI 316L', 'Farmacéutica', 154000.00, 50.00, 77000.00, 'LBB160309M41', 'Laboratorios BioFarma del Bajío SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 154000.00, 24640.00, 178640.00, 'FACTURADO_TOTAL', 'FAC-2026-003', '2026-06-08 14:10:00', 'APROBADO', 'Entregado', '2026-06-08', '2026-04-21 10:25:00', '2026-04-28 17:05:00', FALSE),
    (28, 7, 'Tanque Buffer para Solventes 1,000 L AISI 316', 'Química', 126000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2026-05-19 11:40:00', '2026-06-02 14:20:00', FALSE),
    (29, 9, 'Tanque Móvil de Transferencia Sanitaria 250 L', 'Farmacéutica', 86000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2026-06-23 15:00:00', '2026-07-07 10:30:00', FALSE),
    (30, 8, 'Tanque Dosificador de Hipoclorito 1,500 L AISI 316', 'Tratamiento de Aguas', 135000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2026-07-29 12:10:00', '2026-08-12 16:45:00', FALSE),
    (31, 5, 'Tanque Cocedor de Salsas 600 L Fondo Cónico', 'Agroalimentaria', 122000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2026-08-26 10:05:00', '2026-09-09 13:15:00', FALSE),
    (32, 2, 'Tanque Pulmón de Emulsiones 1,200 L AISI 304', 'Química', 109000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'RECHAZADO', 'Cotizado', NULL, '2026-09-22 14:30:00', '2026-10-06 11:50:00', FALSE),
    (33, 10, 'Tanque Enchaquetado Pasteurizador 1,200 L Fondo Cónico', 'Agroalimentaria', 149000.00, 50.00, 74500.00, 'PAP171019L34', 'Procesadora Agroindustrial de Puebla SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 149000.00, 23840.00, 172840.00, 'FACTURADO_TOTAL', 'FAC-2026-004', '2026-08-21 14:15:00', 'APROBADO', 'Entregado', '2026-08-21', '2026-07-08 10:00:00', '2026-07-14 14:30:00', FALSE),
    (34, 9, 'Reactor Sanitario 500 L Fondo Toriesférico AISI 316L', 'Farmacéutica', 160000.00, 60.00, 96000.00, 'FSM130412J85', 'Farmacéutica Sanitaria Metropolitana SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 160000.00, 25600.00, 185600.00, 'FACTURADO_TOTAL', 'FAC-2026-005', '2026-10-02 14:20:00', 'APROBADO', 'Entregado', '2026-10-02', '2026-08-19 11:45:00', '2026-08-25 16:00:00', FALSE),
    (35, 2, 'Reactor de Resinas 1,500 L Acero Inoxidable 316L', 'Química', 158000.00, 50.00, 79000.00, 'FAR081113K92', 'Farbe SA de CV', 'I08 - Otra maquinaria y equipo', '601 - General de Ley Personas Morales', 'PUE', '03 - Transferencia electrónica', 158000.00, 25280.00, 183280.00, 'FACTURADO_TOTAL', 'FAC-2026-006', '2026-11-13 14:10:00', 'APROBADO', 'Entregado', '2026-11-13', '2026-09-30 12:10:00', '2026-10-05 17:30:00', FALSE),

    -- UNICO proyecto APROBADO activo actualmente en taller (entrega 28/12/2026)
    (36, 1, 'Tanque de Formulaciones Cosméticas 1,000 L con Agitación', 'Cosmética', 138000.00, 50.00, 69000.00, 'CNI1405228H4', 'Cosméticos Naturales Ideal SA de CV', NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'APROBADO', 'Soldadura y Pulido Sanitario', '2026-12-28', '2026-11-12 09:50:00', '2026-11-17 13:15:00', FALSE),

    -- 4 proyectos COTIZADO pendientes de cierre (noviembre 2026)
    (37, 3, 'Tanque de Crema Maduradora 800 L Fondo Cónico', 'Agroalimentaria', 128000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'COTIZADO', 'Cotizado', NULL, '2026-11-19 10:20:00', NULL, FALSE),
    (38, 4, 'Tanque Móvil Estéril 200 L AISI 316L', 'Farmacéutica', 80000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'COTIZADO', 'Cotizado', NULL, '2026-11-21 15:10:00', NULL, FALSE),
    (39, 8, 'Tanque de Contacto Cloración 2,000 L AISI 316', 'Tratamiento de Aguas', 144000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'COTIZADO', 'Cotizado', NULL, '2026-11-24 11:05:00', NULL, FALSE),
    (40, 6, 'Marmita Mezcladora de Geles 600 L con Bola CIP', 'Cosmética', 151000.00, 0.00, 0.00, NULL, NULL, NULL, NULL, NULL, NULL, 0.00, 0.00, 0.00, 'PENDIENTE', NULL, NULL, 'COTIZADO', 'Cotizado', NULL, '2026-11-26 16:40:00', NULL, FALSE);

-- =====================================================================
-- ACTAS DE ENTREGA FIRMADAS DE LOS 16 PROYECTOS ENTREGADOS (10 EN 2025 + 6 EN 2026)
-- =====================================================================
INSERT INTO actas_entrega (
    numero_folio, id_proyecto, nombre_receptor, puesto_receptor,
    observaciones, firma_base64, fecha_entrega, eliminado
) VALUES
    (1, 1, 'Ing. Gerardo Villarreal', 'Jefe de Planta Láctea', 'Tanque sanitario AISI 304 recibido con pruebas hidrostáticas aprobadas.', '', '2025-02-14 13:30:00', FALSE),
    (2, 3, 'Ing. Claudia Mondragón', 'Gerente de Producción Cosmética', 'Marmita recibida con chaqueta térmica y acabado espejo interior.', '', '2025-03-18 13:30:00', FALSE),
    (3, 5, 'QFB Mariana Solís', 'Aseguramiento de Calidad', 'Equipo validado en sitio con rugosidad sanitaria conforme a especificación.', '', '2025-04-15 13:30:00', FALSE),
    (4, 7, 'Ing. Héctor Domínguez', 'Coordinador de Operaciones', 'Tanque vertical de 2,000 L instalado y conectado a red de agua purificada.', '', '2025-05-16 13:30:00', FALSE),
    (5, 9, 'Ing. Arturo Peñaloza', 'Superintendente de Ingeniería', 'Entrega conforme con dossier de soldadura TIG y certificado de material 316.', '', '2025-06-19 13:30:00', FALSE),
    (6, 11, 'Ing. Rubén Castellanos', 'Jefe de Mantenimiento', 'Mezcladora horizontal entregada con motorreductor trifásico y guarda de seguridad.', '', '2025-07-22 13:30:00', FALSE),
    (7, 13, 'Ing. Gabriela Morales', 'Jefa de Validación Sanitaria', 'Tanque móvil sanitario recibido con rodajas grado farmacéutico y tapa hermética.', '', '2025-08-25 13:30:00', FALSE),
    (8, 15, 'Ing. Mauricio Téllez', 'Gerente de Planta', 'Marmita de volteo entregada de conformidad y probada en línea de cocción.', '', '2025-09-24 13:30:00', FALSE),
    (9, 17, 'Lic. Valeria Ochoa', 'Directora de Operaciones', 'Equipo recibido con registro sanitario y férulas Clamp completas.', '', '2025-10-27 13:30:00', FALSE),
    (10, 19, 'Ing. Fernando Alcántara', 'Gerente de Planta', 'Tanque de neutralización entregado y recibido de conformidad en planta Ecatepec.', '', '2025-11-28 13:30:00', FALSE),
    (11, 23, 'Ing. Gerardo Villarreal', 'Jefe de Planta Láctea', 'Tanque pasteurizador recibido con chaqueta térmica y válvulas sanitarias.', '', '2026-02-27 13:30:00', FALSE),
    (12, 25, 'Ing. Héctor Domínguez', 'Coordinador de Operaciones', 'Tanque de agua purificada 2,500 L entregado y validado en sitio.', '', '2026-04-17 13:30:00', FALSE),
    (13, 27, 'QFB Mariana Solís', 'Aseguramiento de Calidad', 'Tanque estéril AISI 316L recibido con certificado de calidad y acabado sanitario.', '', '2026-06-08 13:30:00', FALSE),
    (14, 33, 'Ing. Mauricio Téllez', 'Gerente de Planta', 'Tanque enchaquetado pasteurizador entregado con pruebas de presión en chaqueta aprobadas.', '', '2026-08-21 13:30:00', FALSE),
    (15, 34, 'Ing. Gabriela Morales', 'Jefa de Validación Sanitaria', 'Reactor sanitario AISI 316L entregado con dossier de pulido sanitario y certificados de colada.', '', '2026-10-02 13:30:00', FALSE),
    (16, 35, 'Ing. Arturo Peñaloza', 'Superintendente de Ingeniería', 'Reactor de resinas 316L entregado en planta y recibido de entera conformidad.', '', '2026-11-13 13:30:00', FALSE);

UPDATE proyectos_venta pv
SET acta_entrega_generada = TRUE,
    fecha_acta_entrega = ae.fecha_entrega,
    nombre_receptor_acta = ae.nombre_receptor
FROM actas_entrega ae
WHERE ae.id_proyecto = pv.id_proyecto;

UPDATE proyectos_venta
SET acta_entrega_generada = TRUE
WHERE etapa_fabricacion = 'Entregado' AND NOT acta_entrega_generada;

-- =====================================================================
-- 7. TABLAS ADMINISTRATIVAS (/admin — EQUIPO LINUXEROS)
-- =====================================================================

-- Configuracion persistente del sistema (PIN de 5 digitos del Director y banderas internas)
CREATE TABLE IF NOT EXISTS configuracion_sistema (
    clave               VARCHAR(80) PRIMARY KEY,
    valor               TEXT NOT NULL,
    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO configuracion_sistema (clave, valor)
VALUES ('pin_director', '12345')
ON CONFLICT (clave) DO NOTHING;

-- Bitacora de auditoria de eventos criticos (solo lectura en /admin)
CREATE TABLE IF NOT EXISTS bitacora_auditoria (
    id         SERIAL PRIMARY KEY,
    fecha_hora TIMESTAMP NOT NULL DEFAULT NOW(),
    rol        VARCHAR(40) NOT NULL,
    accion     VARCHAR(60) NOT NULL,
    detalle    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bitacora_auditoria_fecha ON bitacora_auditoria(fecha_hora DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_bitacora_auditoria_accion ON bitacora_auditoria(accion);

-- Catalogo visual de imagenes de equipos agrupadas por los 4 sectores oficiales
CREATE TABLE IF NOT EXISTS catalogo_imagenes (
    id_imagen           SERIAL PRIMARY KEY,
    sector              VARCHAR(60) NOT NULL CHECK (sector IN ('Agroalimentaria', 'Farmacéutica', 'Cosmética', 'Química')),
    categoria_equipo    VARCHAR(100) NOT NULL,
    archivo_fisico      VARCHAR(200) NOT NULL,
    mime_type           VARCHAR(60) NOT NULL DEFAULT 'image/jpeg',
    orden               INTEGER NOT NULL DEFAULT 1,
    fecha_creacion      TIMESTAMP NOT NULL DEFAULT NOW(),
    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_catalogo_imagenes_sector ON catalogo_imagenes(sector, orden, id_imagen);
