import React, { useState, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Mail,
  Phone,
  MapPin,
  SendHorizontal,
  Clock,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  RotateCcw,
  ZoomIn,
} from 'lucide-react';
import './LandingPage.css';
import { URL_BASE } from '../api';

const URL_SOLICITUDES = `${URL_BASE}/api/solicitudes`;
const URL_SEGUIMIENTO = `${URL_BASE}/api/proyectos_venta/seguimiento`;

const DATOS_CONTACTO = {
  correo: 'luxmaninoxidables@gmail.com',
  telefono: '+52 1 55 3027 9919',
  whatsapp_numero: '5215530279919',
  ubicacion:
    'Av. Guadiana 203, Valle de Aragón 3ra Sección, Ecatepec, Estado de México',
};

const URL_MAPA =
  'https://www.google.com/maps?q=Av.+Guadiana+203,+Valle+de+Arag%C3%B3n+3a+Secc,+55280+Ecatepec+de+Morelos,+M%C3%A9x.&output=embed';

// Clasificación exacta verificada en Git de las 20 fotografías reales en las 6 categorías originales
const CATEGORIAS_CARRUSEL = [
  {
    titulo: 'Marmitas Industriales',
    aleacion: 'AISI 304 / 316',
    equipo_chatbot: 'Marmita',
    descripcion:
      'Sistemas diseñados para cocción uniforme, mezclado dinámico y calentamiento controlado en la industria agroalimentaria y química.',
    imagenes: ['/img/equipos/1.jpg', '/img/equipos/11.jpg', '/img/equipos/16.jpg'],
  },
  {
    titulo: 'Reactores Químicos',
    aleacion: 'AISI 316L',
    equipo_chatbot: 'Reactor/Biorreactor',
    descripcion:
      'Construcción de alta resistencia para trabajar con presión y temperatura extremas, bajo estrictos estándares de seguridad.',
    imagenes: ['/img/equipos/12.jpg', '/img/equipos/18.jpg', '/img/equipos/19.jpg'],
  },
  {
    titulo: 'Mezcladoras de Doble Listón',
    aleacion: 'AISI 304',
    equipo_chatbot: 'Mezcladora de Doble Listón',
    descripcion:
      'Homogeneización rápida y continua para mezclas sólidas y polvos secos, minimizando tiempos de producción.',
    imagenes: [
      '/img/equipos/7.jpg',
      '/img/equipos/13.jpg',
      '/img/equipos/14.jpg',
      '/img/equipos/15.jpg',
      '/img/equipos/17.jpg',
    ],
  },
  {
    titulo: 'Tanques de Proceso y Almacén',
    aleacion: 'AISI 304 / 316',
    equipo_chatbot: 'Tanque de almacenamiento',
    descripcion:
      'Acabados sanitarios pulidos espejo que previenen la acumulación bacteriana y facilitan protocolos de limpieza CIP.',
    imagenes: [
      '/img/equipos/3.jpg',
      '/img/equipos/4.jpg',
      '/img/equipos/5.jpg',
      '/img/equipos/6.jpg',
    ],
  },
  {
    titulo: 'Tanques Enchaquetados',
    aleacion: 'AISI 304 / 316',
    equipo_chatbot: 'Tanque enchaquetado con agitación',
    descripcion:
      'Aislamiento térmico y chaqueta externa para recirculación de vapor o salmuera, ideal para fermentación y enfriamiento.',
    imagenes: ['/img/equipos/20.jpg'],
  },
  {
    titulo: 'Agitadores Industriales',
    aleacion: 'AISI 316',
    equipo_chatbot: 'Agitadores Industriales',
    descripcion:
      'Impulsores tipo turbina, áncora o hélice marina, calibrados según la viscosidad y reología de tu formulación.',
    imagenes: [
      '/img/equipos/2.jpg',
      '/img/equipos/8.jpg',
      '/img/equipos/9.jpg',
      '/img/equipos/10.jpg',
    ],
  },
];

const EQUIPOS_PRINCIPALES = [
  {
    numero: '01',
    nombre: 'Mezcladoras industriales',
    detalle: 'Incluyendo mezcladoras de doble listón para homogeneización de sólidos y polvos',
    equipo_chatbot: 'Mezcladora de Doble Listón',
  },
  {
    numero: '02',
    nombre: 'Reactores químicos',
    detalle: 'Recipientes en acero inoxidable AISI 316L con control térmico y agitación',
    equipo_chatbot: 'Reactor/Biorreactor',
  },
  {
    numero: '03',
    nombre: 'Marmitas fijas',
    detalle: 'Unidades de cocción y calentamiento por chaqueta de vapor o aceite térmico',
    equipo_chatbot: 'Marmita',
  },
  {
    numero: '04',
    nombre: 'Agitadores industriales',
    detalle: 'Impulsores tipo turbina, áncora y hélice calibrados según viscosidad de proceso',
    equipo_chatbot: 'Agitadores Industriales',
  },
  {
    numero: '05',
    nombre: 'Tanques de proceso',
    detalle: 'Almacenamiento y formulación sanitaria con fondos planos, cónicos o toriesféricos',
    equipo_chatbot: 'Tanque de almacenamiento',
  },
];

const SECTORES_INDUSTRIALES = [
  {
    numero: '01',
    sector: 'Agroalimentaria',
    norma_acabado:
      'NOM-251-SSA1 / Criterios 3-A Sanitary. Pulido sanitario interior Ra ≤ 0.8 µm con soldadura TIG pasivada compatible con limpieza CIP.',
    aleacion: 'AISI 304 / AISI 316L',
    equipos_tipicos: [
      'Tanques pasteurizadores enchaquetados con fondo cónico',
      'Marmitas fijas de cocción sanitaria',
      'Mezcladoras horizontales de doble listón para polvos alimentarios',
      'Tanques de almacenamiento, recepción láctea y preparación de jarabes',
    ],
  },
  {
    numero: '02',
    sector: 'Farmacéutica',
    norma_acabado:
      'NOM-059-SSA1 (BPF) / ASME BPE. Acabado espejo interior Ra ≤ 0.4 – 0.6 µm libre de zonas muertas, conexiones Clamp sanitarias y trazabilidad de material.',
    aleacion: 'AISI 316L Certificado',
    equipos_tipicos: [
      'Reactores y biorreactores sanitarios con fondo toriesférico',
      'Tanques de preparación de soluciones estériles con agitación',
      'Tanques móviles de transferencia sanitaria',
      'Recipientes de almacenamiento para agua grado farmacéutico',
    ],
  },
  {
    numero: '03',
    sector: 'Cosmética',
    norma_acabado:
      'ISO 22716 (GMP Cosmética). Superficie interior espejo sanitario Ra ≤ 0.8 µm y sistemas de raspado perimetral para emulsiones de media y alta viscosidad.',
    aleacion: 'AISI 304 / AISI 316L',
    equipos_tipicos: [
      'Tanques emulsionadores enchaquetados con agitación tipo áncora',
      'Marmitas fijas fundidoras de ceras y fases oleosas',
      'Tanques mezcladores de geles, cremas y shampoos con bola CIP',
      'Tanques de almacenamiento de materias primas e hidrolatos',
    ],
  },
  {
    numero: '04',
    sector: 'Química',
    norma_acabado:
      'Soldadura TIG de penetración completa y diseño estructural para resistencia frente a agentes corrosivos, solventes y ciclos térmicos exigentes.',
    aleacion: 'AISI 316 / AISI 316L',
    equipos_tipicos: [
      'Reactores químicos enchaquetados para resinas y polímeros',
      'Tanques de neutralización y dosificación de reactivos',
      'Agitadores industriales de turbina axial y radial',
      'Tanques pulmón y recipientes de proceso químico',
    ],
  },
];

const OPCIONES_SECTOR_CHAT = [
  'Agroalimentaria',
  'Farmacéutica',
  'Cosmética',
  'Química',
  'Otros',
];

const SUBSECTORES_OTROS_CHAT = [
  'Petroquímica',
  'Tratamiento de aguas',
  'Minería',
  'Energía',
  'Construcción Industrial',
];

const OPCIONES_EQUIPO_CHAT = [
  'Tanque de almacenamiento',
  'Tanque enchaquetado con agitación',
  'Reactor/Biorreactor',
  'Marmita',
  'Mezcladora de Doble Listón',
  'Agitadores Industriales',
  'Otro',
];

const CAPACIDADES_RAPIDAS = ['500 L', '1,000 L', '2,000 L', '5,000 L', '10,000 L'];
const FONDOS_SUGERIDOS = ['Plano', 'Cónico', 'Toriesférico', 'Por definir'];

// Catálogo de sugerencias rápidas por sector para el Paso 3 del cotizador
const SUGERENCIAS_PASO3_POR_SECTOR = {
  Agroalimentaria: {
    productos: [
      'Lácteos, yogur y cremas',
      'Salsas, aderezos y purés',
      'Jarabes, mieles y bebidas',
      'Polvos, harinas y especias',
    ],
    termicas: [
      'Temperatura ambiente (15–25 °C)',
      'Pasteurización / Cocción (65–95 °C)',
      'Enfriamiento con agua helada / glicol (2–8 °C)',
      'Chaqueta de vapor saturado',
    ],
  },
  Farmacéutica: {
    productos: [
      'Agua purificada (PW / WFI)',
      'Jarabes y suspensiones orales',
      'Soluciones inyectables / estériles',
      'Polvos y granulados farmacéuticos',
    ],
    termicas: [
      'Temperatura ambiente controlada (20–25 °C)',
      'Calentamiento controlado (40–80 °C)',
      'Esterilización en sitio (SIP 121 °C)',
      'Chaqueta de enfriamiento y calentamiento',
    ],
  },
  Cosmética: {
    productos: [
      'Cremas, lociones y emulsiones',
      'Shampoo, geles y jabones líquidos',
      'Aceites esenciales y sueros',
      'Ceras y bálsamos',
    ],
    termicas: [
      'Temperatura ambiente (20–25 °C)',
      'Fusión de ceras / fases oleosas (70–85 °C)',
      'Calentamiento por agua caliente o aceite térmico',
      'Enfriamiento rápido post-emulsión',
    ],
  },
  Química: {
    productos: [
      'Solventes y resinas',
      'Detergentes y limpiadores industriales',
      'Ácidos, bases y aditivos',
      'Pinturas, recubrimientos y polímeros',
    ],
    termicas: [
      'Temperatura ambiente',
      'Reacción exotérmica (requiere enfriamiento)',
      'Calentamiento con aceite térmico (100–180 °C)',
      'Operación con vacío o presión positiva',
    ],
  },
  Otro: {
    productos: [
      'Líquidos de proceso industrial',
      'Emulsiones y mezclas viscosas',
      'Soluciones y aditivos industriales',
      'Polvos, granulados y sólidos secos',
    ],
    termicas: [
      'Temperatura ambiente',
      'Chaqueta de vapor o agua caliente',
      'Enfriamiento con agua helada / glicol',
      'Calentamiento con aceite térmico',
    ],
  },
};

function obtenerSugerenciasProductos(sector, tipoEquipo) {
  const catalogo = SUGERENCIAS_PASO3_POR_SECTOR[sector] || SUGERENCIAS_PASO3_POR_SECTOR.Otro;
  const lista = [...catalogo.productos];
  const esMezcladoraPolvos = /mezcladora|list[oó]n/i.test(tipoEquipo || '');

  if (!esMezcladoraPolvos) return lista;

  const patronPolvos = /polvo|harina|especia|granulado|s[oó]lido|sal/i;
  const prioritarios = lista.filter((item) => patronPolvos.test(item));
  const restantes = lista.filter((item) => !patronPolvos.test(item));

  if (prioritarios.length > 0) {
    return [...prioritarios, ...restantes];
  }

  const extraSolidosPorSector = {
    Cosmética: 'Polvos cosméticos, talcos y sales',
    Química: 'Polvos químicos, pigmentos y sólidos secos',
  };
  const sugerenciaSolidos =
    extraSolidosPorSector[sector] || 'Polvos, granulados y sólidos secos';

  return [sugerenciaSolidos, ...lista];
}

function obtenerSugerenciasTermicas(sector, tipoEquipo) {
  const catalogo = SUGERENCIAS_PASO3_POR_SECTOR[sector] || SUGERENCIAS_PASO3_POR_SECTOR.Otro;
  const lista = [...catalogo.termicas];
  const priorizarChaqueta = /marmita|enchaquetado/i.test(tipoEquipo || '');

  if (!priorizarChaqueta) return lista;

  const patronChaqueta = /chaqueta|vapor|agua caliente|agua helada|aceite t[eé]rmico/i;
  const patronAmbiente = /^temperatura ambiente/i;

  const chaquetas = lista.filter((item) => patronChaqueta.test(item));
  const otrosTermicos = lista.filter(
    (item) => !patronChaqueta.test(item) && !patronAmbiente.test(item)
  );
  const ambiente = lista.filter((item) => patronAmbiente.test(item));

  if (chaquetas.length === 0) {
    return ['Chaqueta de vapor, agua o aceite térmico', ...otrosTermicos, ...ambiente];
  }

  return [...chaquetas, ...otrosTermicos, ...ambiente];
}

function construirResumenGuiadoPaso3(datos) {
  const partes = [];
  if (datos.producto_procesar && datos.producto_procesar.trim()) {
    partes.push(`Producto: ${datos.producto_procesar.trim()}`);
  }
  if (datos.condiciones_termicas && datos.condiciones_termicas.trim()) {
    partes.push(`Condiciones térmicas: ${datos.condiciones_termicas.trim()}`);
  }
  return partes.join(' | ');
}

const ETAPAS_RASTREO = [
  'Aprobado / Anticipo Recibido',
  'En Fabricación (Corte y Rolado)',
  'Soldadura y Pulido Sanitario',
  'Listo para Entrega',
  'Entregado',
];

function formatearFechaLargaMx(fechaIso) {
  if (!fechaIso) return 'Por confirmar';
  if (/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    const [anio, mes, dia] = fechaIso.split('-').map(Number);
    const meses = [
      'enero',
      'febrero',
      'marzo',
      'abril',
      'mayo',
      'junio',
      'julio',
      'agosto',
      'septiembre',
      'octubre',
      'noviembre',
      'diciembre',
    ];
    return `${String(dia).padStart(2, '0')} de ${meses[mes - 1]} de ${anio}`;
  }
  return fechaIso;
}

function construirDetalleEspecificaciones(tipoFondo, especificaciones) {
  const base = `Fondo: ${tipoFondo || 'Por definir'}`;
  return especificaciones && especificaciones.trim()
    ? `${base} | ${especificaciones.trim()}`
    : base;
}

// Formatea hasta 10 dígitos numéricos al estándar mexicano XX XXXX XXXX (ej. 55 6207 9709)
function formatearTelefonoMx(valorCrudo) {
  let texto = String(valorCrudo || '').trim();
  if (/^\+52[\s-]*/.test(texto)) {
    texto = texto.replace(/^\+52[\s-]*/, '');
  }
  const digitos = texto.replace(/\D/g, '').slice(0, 10);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 6) return `${digitos.slice(0, 2)} ${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)} ${digitos.slice(2, 6)} ${digitos.slice(6, 10)}`;
}

// Ventana conversacional con barra superior de pestañas tipo navegador y altura fija sin scroll interno
function VentanaAsistenteBlanca({
  paso,
  setPaso,
  datosChat,
  setDatosChat,
  estadoEnvio,
  errorEnvio,
  idSolicitudCreada,
  folioCreado,
  alEnviarSolicitud,
  alReiniciar,
  compacto = false,
}) {
  const [avisoPaso3, setAvisoPaso3] = useState('');
  const [mostrarSubsectoresOtros, setMostrarSubsectoresOtros] = useState(false);
  const inputPersonalizadoRef = useRef(null);

  useEffect(() => {
    if (!datosChat.sector) {
      setMostrarSubsectoresOtros(false);
    }
  }, [datosChat.sector]);

  const otrosDesplegado =
    mostrarSubsectoresOtros || SUBSECTORES_OTROS_CHAT.includes(datosChat.sector);

  const sugerenciasProducto = obtenerSugerenciasProductos(
    datosChat.sector,
    datosChat.tipo_equipo
  );
  const sugerenciasTermicas = obtenerSugerenciasTermicas(
    datosChat.sector,
    datosChat.tipo_equipo
  );
  const resumenGuiadoPaso3 = construirResumenGuiadoPaso3(datosChat);

  const seleccionarCapacidadRapida = (cap) => {
    setAvisoPaso3('');
    setDatosChat((prev) => ({
      ...prev,
      es_capacidad_personalizada: false,
      litros_personalizados: '',
      capacidad_litros: cap,
    }));
  };

  const activarCapacidadPersonalizada = () => {
    setAvisoPaso3('');
    setDatosChat((prev) => {
      const formateado = prev.litros_personalizados
        ? `${prev.litros_personalizados.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} L`
        : '';
      return {
        ...prev,
        es_capacidad_personalizada: true,
        capacidad_litros: formateado,
      };
    });
    setTimeout(() => inputPersonalizadoRef.current?.focus(), 30);
  };

  const manejarCambioLitrosPersonalizados = (e) => {
    const soloDigitos = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
    const formateado = soloDigitos
      ? `${soloDigitos.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} L`
      : '';
    setAvisoPaso3('');
    setDatosChat((prev) => ({
      ...prev,
      es_capacidad_personalizada: true,
      litros_personalizados: soloDigitos,
      capacidad_litros: formateado,
    }));
  };

  const avanzarPaso3 = (e) => {
    e.preventDefault();
    if (!datosChat.capacidad_litros.trim()) {
      setAvisoPaso3(
        datosChat.es_capacidad_personalizada
          ? 'Ingresa los litros exactos (solo números) para continuar.'
          : 'Selecciona una capacidad rápida o el botón Personalizado.'
      );
      if (datosChat.es_capacidad_personalizada && inputPersonalizadoRef.current) {
        inputPersonalizadoRef.current.focus();
      }
      return;
    }
    setAvisoPaso3('');
    setPaso(4);
  };

  const etiquetaReferencia = folioCreado || (idSolicitudCreada ? `#${idSolicitudCreada}` : '');
  const lineasWhatsapp = [
    `Hola Ing. Raúl, registré la solicitud ${etiquetaReferencia} en Equipos Inoxidables Luxman:`,
    `- Sector: ${datosChat.sector}`,
    `- Equipo: ${datosChat.tipo_equipo}`,
    `- Capacidad: ${datosChat.capacidad_litros}`,
    `- Fondo: ${datosChat.tipo_fondo}`,
  ];
  if (datosChat.producto_procesar.trim()) {
    lineasWhatsapp.push(`- Producto: ${datosChat.producto_procesar.trim()}`);
  }
  if (datosChat.condiciones_termicas.trim()) {
    lineasWhatsapp.push(`- Condiciones térmicas: ${datosChat.condiciones_termicas.trim()}`);
  }
  lineasWhatsapp.push(`- Empresa: ${datosChat.empresa || datosChat.nombre}`);
  const textoWhatsapp = encodeURIComponent(lineasWhatsapp.join('\n'));

  // Estados de las 4 pestañas secuenciales superiores (1. Sector, 2. Equipo, 3. Especificaciones, 4. Contacto)
  const paso1Completado = Boolean(datosChat.sector);
  const paso2Completado = paso1Completado && Boolean(datosChat.tipo_equipo);
  const paso3Completado =
    paso2Completado && Boolean(datosChat.capacidad_litros && datosChat.capacidad_litros.trim());
  const datosContactoValidos = Boolean(
    datosChat.nombre.trim() &&
      datosChat.telefono.replace(/\D/g, '').length === 10 &&
      /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(datosChat.correo.trim())
  );
  const paso4Completado =
    paso3Completado && (estadoEnvio === 'exito' || datosContactoValidos);

  const resumenContacto = (datosChat.empresa || '').trim() || datosChat.nombre.trim();

  const pestanasProgreso = [
    {
      numero: 1,
      etiquetaBase: '1. Sector',
      completada: paso1Completado && (paso !== 1 || estadoEnvio === 'exito'),
      activa: estadoEnvio !== 'exito' && paso === 1,
      desbloqueada: paso1Completado,
      mostrarPalomitaActiva: false,
      valorResumen: datosChat.sector,
    },
    {
      numero: 2,
      etiquetaBase: '2. Equipo',
      completada: paso2Completado && (paso !== 2 || estadoEnvio === 'exito'),
      activa: estadoEnvio !== 'exito' && paso === 2,
      desbloqueada: paso1Completado,
      mostrarPalomitaActiva: false,
      valorResumen: datosChat.tipo_equipo,
    },
    {
      numero: 3,
      etiquetaBase: '3. Especificaciones',
      completada: paso3Completado && (paso !== 3 || estadoEnvio === 'exito'),
      activa: estadoEnvio !== 'exito' && paso === 3,
      desbloqueada: paso2Completado,
      mostrarPalomitaActiva: false,
      valorResumen: datosChat.capacidad_litros
        ? `${datosChat.capacidad_litros} · ${datosChat.tipo_fondo}`
        : '',
    },
    {
      numero: 4,
      etiquetaBase: '4. Contacto',
      completada: paso4Completado && (paso !== 4 || estadoEnvio === 'exito'),
      activa: estadoEnvio !== 'exito' && paso === 4,
      desbloqueada: paso3Completado,
      mostrarPalomitaActiva: paso === 4 && datosContactoValidos,
      valorResumen: resumenContacto || '4. Contacto',
    },
  ];

  const mostrarBotonRegresar = estadoEnvio !== 'exito' && paso >= 2;

  return (
    <div className={`lx-chat-shell ${compacto ? 'lx-chat-shell-compact' : ''}`}>
      {/* Barra superior de pestañas tipo navegador pegada al borde superior del contenedor blanco */}
      <div className="lx-chat-tabs-bar" role="tablist" aria-label="Progreso de cotización">
        <div className="lx-chat-tabs-left">
          {pestanasProgreso.map((tab) => {
            const puedeIrAPaso =
              estadoEnvio !== 'exito' && !tab.activa && (tab.completada || tab.desbloqueada);
            const claseEstadoTab = tab.activa
              ? 'activa'
              : tab.completada
              ? 'completada'
              : tab.desbloqueada
              ? 'disponible'
              : 'bloqueada';

            return (
              <button
                key={tab.numero}
                type="button"
                role="tab"
                aria-selected={tab.activa}
                disabled={!puedeIrAPaso && !tab.activa}
                onClick={() => {
                  if (puedeIrAPaso) {
                    setAvisoPaso3('');
                    setPaso(tab.numero);
                  }
                }}
                className={`lx-browser-tab ${claseEstadoTab}`}
                title={
                  tab.completada
                    ? `${tab.etiquetaBase}: ${tab.valorResumen} (clic para cambiar)`
                    : tab.etiquetaBase
                }
              >
                {tab.completada ? (
                  <>
                    <span className="lx-tab-check" aria-hidden="true">
                      ✓
                    </span>
                    <span className="lx-tab-value">{tab.valorResumen}</span>
                  </>
                ) : (
                  <>
                    {tab.mostrarPalomitaActiva && (
                      <span className="lx-tab-check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                    <span className="lx-tab-label">
                      {tab.mostrarPalomitaActiva && resumenContacto
                        ? resumenContacto
                        : tab.etiquetaBase}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {mostrarBotonRegresar && (
          <button
            type="button"
            onClick={() => {
              setAvisoPaso3('');
              setPaso((prev) => Math.max(1, prev - 1));
            }}
            className="lx-browser-tab lx-browser-tab-back"
          >
            <ArrowLeft size={14} />
            <span>Regresar</span>
          </button>
        )}
      </div>

      <div
        className={`lx-chat-window ${compacto ? 'lx-chat-window-compact' : ''} ${
          mostrarBotonRegresar ? 'con-tab-derecha' : ''
        }`}
      >
        <div className="lx-chat-topbar">
          <span className="lx-chat-topbar-title">Asistente de Ingeniería Luxman</span>
          {estadoEnvio !== 'exito' && (
            <span className="lx-chat-step-indicator">Paso 0{paso} / 04</span>
          )}
        </div>

        <div className="lx-chat-body">
          <div className="lx-chat-prompt">
            Indica las especificaciones generales de tu equipo para preparar tu propuesta técnica.
          </div>

          {estadoEnvio === 'exito' ? (
            <div className="lx-chat-success-wrap">
              <div className="lx-chat-success">
                <div className="lx-chat-success-head">
                  <div className="lx-chat-success-title">
                    <CheckCircle2 size={20} className="lx-chat-success-icon" />
                    <span>Solicitud registrada correctamente</span>
                  </div>
                  {etiquetaReferencia && (
                    <span className="lx-chat-folio-badge">{etiquetaReferencia}</span>
                  )}
                </div>

                <div className="lx-chat-success-table">
                  {folioCreado && (
                    <div>
                      <span>Folio de seguimiento</span>
                      <strong className="lx-chat-folio-inline">{folioCreado}</strong>
                    </div>
                  )}
                  <div>
                    <span>Contacto</span>
                    <strong>
                      {datosChat.nombre}
                      {datosChat.empresa ? ` — ${datosChat.empresa}` : ''}
                    </strong>
                  </div>
                  <div>
                    <span>Requerimiento</span>
                    <strong>
                      {datosChat.sector} · {datosChat.tipo_equipo} ({datosChat.capacidad_litros})
                    </strong>
                  </div>
                  <div>
                    <span>Fondo / Proceso</span>
                    <strong>
                      Fondo {datosChat.tipo_fondo}
                      {resumenGuiadoPaso3 ? ` · ${resumenGuiadoPaso3}` : ''}
                    </strong>
                  </div>
                  <div>
                    <span>Datos de respuesta</span>
                    <strong>
                      +52 {datosChat.telefono} · {datosChat.correo}
                    </strong>
                  </div>
                </div>

                <div className="lx-chat-actions-end">
                  <a
                    href={`https://wa.me/${DATOS_CONTACTO.whatsapp_numero.replace(/\D/g, '')}?text=${textoWhatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lx-btn-whatsapp"
                  >
                    <Phone size={15} />
                    <span>Abrir WhatsApp directo</span>
                  </a>
                  <button
                    type="button"
                    onClick={alReiniciar}
                    className="lx-btn-outline-lightmode"
                  >
                    <RotateCcw size={14} />
                    <span>Nueva solicitud</span>
                  </button>
                </div>
              </div>

              <p className="lx-chat-success-bottom-note">
                Gracias por enviar tu solicitud, nuestro equipo se pondrá en contacto contigo vía
                correo electrónico o, si lo deseas, puedes ponerte en contacto vía WhatsApp.
              </p>
            </div>
          ) : (
            <>
              {paso === 1 && (
                <div className="lx-chat-stage">
                  <div className="lx-chat-question">1. Selecciona el sector industrial</div>
                  <div className="lx-chat-grid lx-chat-grid-spacious">
                    {OPCIONES_SECTOR_CHAT.map((sec) => {
                      const esOpcionOtros = sec === 'Otros';
                      const estaActivo = esOpcionOtros
                        ? otrosDesplegado
                        : datosChat.sector === sec && !mostrarSubsectoresOtros;

                      return (
                        <button
                          key={sec}
                          type="button"
                          className={`lx-chat-choice ${estaActivo ? 'activo' : ''}`}
                          onClick={() => {
                            if (esOpcionOtros) {
                              setMostrarSubsectoresOtros(true);
                              if (!SUBSECTORES_OTROS_CHAT.includes(datosChat.sector)) {
                                setDatosChat((prev) => ({ ...prev, sector: '' }));
                              }
                              return;
                            }
                            setMostrarSubsectoresOtros(false);
                            setDatosChat((prev) => ({ ...prev, sector: sec }));
                            setPaso(2);
                          }}
                        >
                          <span>{sec}</span>
                          <ChevronRight size={15} />
                        </button>
                      );
                    })}
                  </div>

                  {otrosDesplegado && (
                    <div className="lx-subsector-box">
                      <div className="lx-subsector-label">
                        Selecciona el sector específico:
                      </div>
                      <div className="lx-subsector-chips">
                        {SUBSECTORES_OTROS_CHAT.map((subsec) => (
                          <button
                            key={subsec}
                            type="button"
                            className={`lx-subsector-chip ${
                              datosChat.sector === subsec ? 'activo' : ''
                            }`}
                            onClick={() => {
                              setMostrarSubsectoresOtros(true);
                              setDatosChat((prev) => ({ ...prev, sector: subsec }));
                              setPaso(2);
                            }}
                          >
                            <span>{subsec}</span>
                            <ChevronRight size={14} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {paso === 2 && (
                <div className="lx-chat-stage">
                  <div className="lx-chat-question">2. Selecciona el tipo de equipo requerido</div>
                  <div className="lx-chat-grid lx-chat-grid-spacious">
                    {OPCIONES_EQUIPO_CHAT.map((eq) => (
                      <button
                        key={eq}
                        type="button"
                        className={`lx-chat-choice ${datosChat.tipo_equipo === eq ? 'activo' : ''}`}
                        onClick={() => {
                          setDatosChat((prev) => ({ ...prev, tipo_equipo: eq }));
                          setPaso(3);
                        }}
                      >
                        <span>{eq}</span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {paso === 3 && (
                <form onSubmit={avanzarPaso3} className="lx-chat-stage">
                  <div className="lx-chat-question">
                    3. Capacidad aproximada en litros y detalles del proceso
                  </div>

                  <div className="lx-cap-presets">
                    {CAPACIDADES_RAPIDAS.map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => seleccionarCapacidadRapida(cap)}
                        className={`lx-cap-btn ${
                          !datosChat.es_capacidad_personalizada &&
                          datosChat.capacidad_litros === cap
                            ? 'activo'
                            : ''
                        }`}
                      >
                        {cap}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={activarCapacidadPersonalizada}
                      className={`lx-cap-btn lx-cap-btn-custom ${
                        datosChat.es_capacidad_personalizada ? 'activo' : ''
                      }`}
                    >
                      Personalizado
                    </button>

                    {datosChat.es_capacidad_personalizada && (
                      <div className="lx-custom-cap-inline">
                        <input
                          ref={inputPersonalizadoRef}
                          type="text"
                          inputMode="numeric"
                          maxLength={7}
                          placeholder="Litros (ej. 3500)"
                          className="form-control lx-field-input lx-custom-cap-input"
                          value={datosChat.litros_personalizados}
                          onChange={manejarCambioLitrosPersonalizados}
                        />
                        <span className="lx-custom-cap-suffix">L</span>
                      </div>
                    )}
                  </div>

                  <div className="row g-3 mb-3">
                    <div className="col-sm-6">
                      <label className="lx-field-label">Capacidad requerida *</label>
                      <input
                        type="text"
                        readOnly
                        tabIndex={-1}
                        placeholder="Selecciona una opción arriba"
                        className="form-control lx-field-input lx-field-readonly"
                        value={datosChat.capacidad_litros}
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="lx-field-label">Tipo de fondo</label>
                      <select
                        className="form-select lx-field-input"
                        value={datosChat.tipo_fondo}
                        onChange={(e) =>
                          setDatosChat((prev) => ({ ...prev, tipo_fondo: e.target.value }))
                        }
                      >
                        {FONDOS_SUGERIDOS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 1. Producto a procesar con sugerencias dinámicas según sector / equipo */}
                  <div className="lx-guided-field mb-3">
                    <label className="lx-field-label">Producto a procesar</label>
                    <div className="lx-suggest-chips">
                      {sugerenciasProducto.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() =>
                            setDatosChat((prev) => ({ ...prev, producto_procesar: sug }))
                          }
                          className={`lx-suggest-chip ${
                            datosChat.producto_procesar === sug ? 'activo' : ''
                          }`}
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      maxLength={250}
                      placeholder="Selecciona una sugerencia o escribe el producto"
                      className="form-control lx-field-input"
                      value={datosChat.producto_procesar}
                      onChange={(e) =>
                        setDatosChat((prev) => ({
                          ...prev,
                          producto_procesar: e.target.value,
                        }))
                      }
                    />
                  </div>

                  {/* 2. Condiciones térmicas con sugerencias dinámicas según sector y equipo */}
                  <div className="lx-guided-field mb-2">
                    <label className="lx-field-label">Condiciones térmicas</label>
                    <div className="lx-suggest-chips">
                      {sugerenciasTermicas.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() =>
                            setDatosChat((prev) => ({ ...prev, condiciones_termicas: term }))
                          }
                          className={`lx-suggest-chip ${
                            datosChat.condiciones_termicas === term ? 'activo' : ''
                          }`}
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      maxLength={250}
                      placeholder="Selecciona una condición térmica o escríbela"
                      className="form-control lx-field-input"
                      value={datosChat.condiciones_termicas}
                      onChange={(e) =>
                        setDatosChat((prev) => ({
                          ...prev,
                          condiciones_termicas: e.target.value,
                        }))
                      }
                    />
                  </div>

                  {avisoPaso3 && (
                    <div className="lx-error-inline mb-2">
                      <AlertTriangle size={16} className="flex-shrink-0 mt-1" />
                      <span>{avisoPaso3}</span>
                    </div>
                  )}

                  <div className="lx-chat-stage-footer">
                    <button type="submit" className="lx-btn-navy">
                      <span>Continuar</span>
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </form>
              )}

              {paso === 4 && (
                <form onSubmit={alEnviarSolicitud} className="lx-chat-stage">
                  <div className="lx-chat-question">4. Datos de contacto empresarial</div>

                  <div className="row g-3 mb-3">
                    <div className="col-sm-6">
                      <label className="lx-field-label">Nombre *</label>
                      <input
                        type="text"
                        required
                        maxLength={150}
                        placeholder="Nombre y apellido"
                        className="form-control lx-field-input"
                        value={datosChat.nombre}
                        onChange={(e) =>
                          setDatosChat((prev) => ({ ...prev, nombre: e.target.value }))
                        }
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="lx-field-label">Empresa</label>
                      <input
                        type="text"
                        maxLength={150}
                        placeholder="Razón social o empresa"
                        className="form-control lx-field-input"
                        value={datosChat.empresa}
                        onChange={(e) =>
                          setDatosChat((prev) => ({ ...prev, empresa: e.target.value }))
                        }
                      />
                    </div>
                    <div className="col-sm-6">
                      <label className="lx-field-label">Teléfono *</label>
                      <div className="input-group lx-phone-group">
                        <span className="input-group-text lx-phone-prefix">🇲🇽 +52</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]{2} [0-9]{4} [0-9]{4}"
                          required
                          minLength={12}
                          maxLength={12}
                          placeholder="55 1234 5678"
                          className="form-control lx-field-input"
                          value={datosChat.telefono}
                          onChange={(e) => {
                            const formateado = formatearTelefonoMx(e.target.value);
                            setDatosChat((prev) => ({ ...prev, telefono: formateado }));
                          }}
                          onPaste={(e) => {
                            const pegado = e.clipboardData?.getData('text');
                            if (pegado) {
                              e.preventDefault();
                              setDatosChat((prev) => ({
                                ...prev,
                                telefono: formatearTelefonoMx(pegado),
                              }));
                            }
                          }}
                        />
                      </div>
                    </div>
                    <div className="col-sm-6">
                      <label className="lx-field-label">Correo electrónico *</label>
                      <input
                        type="email"
                        required
                        maxLength={150}
                        placeholder="correo@empresa.com"
                        className="form-control lx-field-input"
                        value={datosChat.correo}
                        onChange={(e) =>
                          setDatosChat((prev) => ({ ...prev, correo: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  {errorEnvio && (
                    <div className="lx-error-inline mb-3">
                      <AlertTriangle size={16} className="flex-shrink-0 mt-1" />
                      <span>{errorEnvio}</span>
                    </div>
                  )}

                  <div className="lx-chat-stage-footer">
                    <button
                      type="submit"
                      disabled={estadoEnvio === 'enviando'}
                      className="lx-btn-navy"
                    >
                      {estadoEnvio === 'enviando' ? (
                        <>
                          <Loader2 size={15} className="spin" />
                          <span>Enviando...</span>
                        </>
                      ) : (
                        <>
                          <SendHorizontal size={15} />
                          <span>Enviar solicitud</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function LandingPage() {
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);

  // Estado del Showcase Multi-Tarjeta y Lightbox del Catálogo (sincronizado dinámicamente desde el backend)
  const [categoriasCatalogo, setCategoriasCatalogo] = useState(CATEGORIAS_CARRUSEL);
  const [indiceCategoriaActiva, setIndiceCategoriaActiva] = useState(0);
  const [indiceLightbox, setIndiceLightbox] = useState(null);

  useEffect(() => {
    let cancelado = false;
    const cargarCatalogoDinamico = async () => {
      try {
        const respuesta = await fetch(`${URL_BASE}/api/catalogo`, { cache: 'no-store' });
        if (!respuesta.ok) return;
        const datos = await respuesta.json();
        if (cancelado || !Array.isArray(datos)) return;

        const actualizadas = CATEGORIAS_CARRUSEL.map((catBase) => {
          const rutasDinamicas = datos
            .filter((item) => item.categoria_equipo === catBase.titulo && item.url_imagen)
            .map((item) => `${URL_BASE}${item.url_imagen}`);
          return {
            ...catBase,
            imagenes: rutasDinamicas,
          };
        }).filter((cat) => cat.imagenes.length > 0);

        if (actualizadas.length > 0) {
          setCategoriasCatalogo(actualizadas);
        }
      } catch {
        // Conserva el catálogo base local si el servidor aún no está disponible
      }
    };

    cargarCatalogoDinamico();
    return () => {
      cancelado = true;
    };
  }, []);

  // Estado de Especialización Sectorial
  const [indiceSectorActivo, setIndiceSectorActivo] = useState(0);

  // Estado del Asistente Conversacional
  const [widgetFlotanteAbierto, setWidgetFlotanteAbierto] = useState(false);
  const [pasoChat, setPasoChat] = useState(1);
  const [datosChat, setDatosChat] = useState({
    sector: '',
    tipo_equipo: '',
    capacidad_litros: '',
    es_capacidad_personalizada: false,
    litros_personalizados: '',
    tipo_fondo: 'Cónico',
    producto_procesar: '',
    condiciones_termicas: '',
    nombre: '',
    empresa: '',
    telefono: '',
    correo: '',
  });
  const [estadoEnvioChat, setEstadoEnvioChat] = useState('inicial');
  const [errorEnvioChat, setErrorEnvioChat] = useState('');
  const [idSolicitudCreada, setIdSolicitudCreada] = useState(null);
  const [folioCreado, setFolioCreado] = useState('');

  // Estado del Seguimiento por Folio
  const [folioBusqueda, setFolioBusqueda] = useState('');
  const [buscandoFolio, setBuscandoFolio] = useState(false);
  const [resultadoRastreo, setResultadoRastreo] = useState(null);
  const [errorRastreo, setErrorRastreo] = useState('');

  const pistaShowcaseRef = useRef(null);
  const seccionCotizarRef = useRef(null);
  const inputFolioRef = useRef(null);

  const indiceCategoriaSegura =
    indiceCategoriaActiva < categoriasCatalogo.length ? indiceCategoriaActiva : 0;
  const categoriaActiva =
    categoriasCatalogo[indiceCategoriaSegura] || categoriasCatalogo[0];
  const imagenesCategoria = categoriaActiva.imagenes;

  const sectorActualObj = SECTORES_INDUSTRIALES[indiceSectorActivo] || SECTORES_INDUSTRIALES[0];

  const seleccionarCategoriaCatalogo = (nuevoIndice) => {
    setIndiceCategoriaActiva(nuevoIndice);
    setIndiceLightbox(null);
    if (pistaShowcaseRef.current) {
      pistaShowcaseRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  const deslizarShowcaseHorizontal = (direccion) => {
    if (!pistaShowcaseRef.current) return;
    const desplazamiento = Math.max(300, Math.round(pistaShowcaseRef.current.clientWidth * 0.72));
    pistaShowcaseRef.current.scrollBy({
      left: direccion * desplazamiento,
      behavior: 'smooth',
    });
  };

  const irLightboxAnterior = () => {
    setIndiceLightbox((prev) =>
      prev === null ? null : prev <= 0 ? imagenesCategoria.length - 1 : prev - 1
    );
  };

  const irLightboxSiguiente = () => {
    setIndiceLightbox((prev) =>
      prev === null ? null : prev >= imagenesCategoria.length - 1 ? 0 : prev + 1
    );
  };

  // Soporte de teclado para el visor Lightbox (Escape, flecha izquierda y derecha)
  useEffect(() => {
    if (indiceLightbox === null) return undefined;
    const manejarTeclado = (e) => {
      if (e.key === 'Escape') setIndiceLightbox(null);
      if (e.key === 'ArrowLeft' && imagenesCategoria.length > 1) {
        setIndiceLightbox((prev) => (prev <= 0 ? imagenesCategoria.length - 1 : prev - 1));
      }
      if (e.key === 'ArrowRight' && imagenesCategoria.length > 1) {
        setIndiceLightbox((prev) => (prev >= imagenesCategoria.length - 1 ? 0 : prev + 1));
      }
    };
    window.addEventListener('keydown', manejarTeclado);
    return () => window.removeEventListener('keydown', manejarTeclado);
  }, [indiceLightbox, imagenesCategoria.length]);

  const desplazarASeccion = (idElemento) => {
    setMenuMovilAbierto(false);
    const nodo = document.getElementById(idElemento);
    if (nodo) {
      nodo.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const iniciarCotizacionConContexto = ({ sector, equipo } = {}) => {
    setMenuMovilAbierto(false);
    setWidgetFlotanteAbierto(false);
    setIndiceLightbox(null);

    if (estadoEnvioChat === 'exito') {
      setEstadoEnvioChat('inicial');
      setIdSolicitudCreada(null);
      setFolioCreado('');
    }

    setDatosChat((prev) => ({
      ...prev,
      sector: sector || prev.sector,
      tipo_equipo: equipo || prev.tipo_equipo,
    }));

    if (sector && equipo) {
      setPasoChat(3);
    } else if (sector) {
      setPasoChat(2);
    } else if (equipo && datosChat.sector) {
      setPasoChat(3);
    } else if (!datosChat.sector) {
      setPasoChat(1);
    }

    if (seccionCotizarRef.current) {
      seccionCotizarRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const reiniciarChatbot = () => {
    setPasoChat(1);
    setEstadoEnvioChat('inicial');
    setErrorEnvioChat('');
    setIdSolicitudCreada(null);
    setFolioCreado('');
    setDatosChat({
      sector: '',
      tipo_equipo: '',
      capacidad_litros: '',
      es_capacidad_personalizada: false,
      litros_personalizados: '',
      tipo_fondo: 'Cónico',
      producto_procesar: '',
      condiciones_termicas: '',
      nombre: '',
      empresa: '',
      telefono: '',
      correo: '',
    });
  };

  const enviarSolicitudChatbot = async (evento) => {
    evento.preventDefault();
    const digitosTelefono = datosChat.telefono.replace(/\D/g, '');
    if (digitosTelefono.length !== 10) {
      setErrorEnvioChat('Ingresa los 10 dígitos de tu número telefónico.');
      return;
    }

    setEstadoEnvioChat('enviando');
    setErrorEnvioChat('');

    const resumenEquipo = `${datosChat.tipo_equipo || 'Equipo inoxidable'}${
      datosChat.capacidad_litros ? ` (${datosChat.capacidad_litros.trim()})` : ''
    }`.slice(0, 100);

    const detallesConcatenados = construirResumenGuiadoPaso3(datosChat);

    const lineasMensaje = [
      `Sector: ${datosChat.sector || 'Otro'}`,
      `Capacidad aprox.: ${datosChat.capacidad_litros || 'Por definir'}`,
      `Tipo de fondo: ${datosChat.tipo_fondo || 'Por definir'}`,
    ];
    if (datosChat.producto_procesar.trim()) {
      lineasMensaje.push(`Producto a procesar: ${datosChat.producto_procesar.trim()}`);
    }
    if (datosChat.condiciones_termicas.trim()) {
      lineasMensaje.push(`Condiciones térmicas: ${datosChat.condiciones_termicas.trim()}`);
    }

    const payload = {
      nombre: datosChat.nombre.trim(),
      empresa: datosChat.empresa.trim() || null,
      correo: datosChat.correo.trim(),
      telefono: `+52 ${digitosTelefono}`,
      sector: datosChat.sector || 'Otro',
      tipo_equipo: resumenEquipo,
      capacidad_litros: datosChat.capacidad_litros.trim(),
      especificaciones: construirDetalleEspecificaciones(
        datosChat.tipo_fondo,
        detallesConcatenados
      ),
      mensaje: lineasMensaje.join('\n').slice(0, 1950),
    };

    try {
      const respuesta = await fetch(URL_SOLICITUDES, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!respuesta.ok) {
        const msg = await respuesta.text();
        throw new Error(msg || 'No se pudo registrar la solicitud.');
      }

      const data = await respuesta.json();
      setIdSolicitudCreada(data.id_solicitud);
      setFolioCreado(data.folio || '');
      setEstadoEnvioChat('exito');
    } catch (err) {
      setErrorEnvioChat(
        err instanceof TypeError
          ? 'Error de conexión con el servidor. Intenta nuevamente o contáctanos por teléfono.'
          : err.message
      );
      setEstadoEnvioChat('error');
    }
  };

  const consultarFolioRastreo = async (evento) => {
    evento.preventDefault();
    const limpio = folioBusqueda.trim();
    if (!limpio) {
      setErrorRastreo('Ingresa el código de folio asignado a tu pedido.');
      setResultadoRastreo(null);
      return;
    }

    setBuscandoFolio(true);
    setErrorRastreo('');
    try {
      const respuesta = await fetch(`${URL_SEGUIMIENTO}/${encodeURIComponent(limpio)}`);
      if (respuesta.status === 404) {
        setResultadoRastreo(null);
        setErrorRastreo('No se encontró ninguna solicitud ni pedido registrado con ese folio.');
        return;
      }
      if (!respuesta.ok) {
        throw new Error('No se pudo consultar el seguimiento del pedido.');
      }

      const datos = await respuesta.json();
      setResultadoRastreo(datos);
    } catch (err) {
      setResultadoRastreo(null);
      setErrorRastreo(err.message || 'Error al consultar el folio.');
    } finally {
      setBuscandoFolio(false);
    }
  };

  const estadoRastreo = resultadoRastreo
    ? (resultadoRastreo.estado_seguimiento || resultadoRastreo.etapa_fabricacion || '')
        .trim()
        .toUpperCase()
    : '';
  const esRastreoPendiente = estadoRastreo === 'PENDIENTE';
  const esRastreoRechazado = estadoRastreo === 'RECHAZADA' || estadoRastreo === 'RECHAZADO';
  const indiceEtapaRastreo = resultadoRastreo
    ? Math.max(0, ETAPAS_RASTREO.indexOf(resultadoRastreo.etapa_fabricacion))
    : 0;

  const claseCantidadShowcase =
    imagenesCategoria.length === 1
      ? 'lx-count-1'
      : imagenesCategoria.length <= 3
      ? 'lx-count-3'
      : imagenesCategoria.length === 4
      ? 'lx-count-4'
      : 'lx-count-many';

  return (
    <div className="lx-landing">
      {/* ===== 1. NAVBAR SUPERIOR (#0A1628: STICKY EN PC/TABLETA, ESTÁTICO EN CELULAR) ===== */}
      <header className="lx-navbar">
        <div className="container lx-navbar-inner">
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="lx-brand"
          >
            LUXMAN
          </a>

          <nav className="lx-nav-links d-none d-lg-flex">
            <button
              type="button"
              onClick={() => desplazarASeccion('galeria-equipos')}
              className="lx-nav-link"
            >
              Equipos
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('quienes-somos')}
              className="lx-nav-link"
            >
              Quiénes Somos
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('sectores')}
              className="lx-nav-link"
            >
              Sectores
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('cotizar')}
              className="lx-nav-link"
            >
              Cotizar
            </button>
            <button
              type="button"
              onClick={() => {
                desplazarASeccion('rastreo');
                setTimeout(() => inputFolioRef.current?.focus(), 400);
              }}
              className="lx-nav-link"
            >
              Rastrear Pedido
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('ubicacion')}
              className="lx-nav-link"
            >
              Ubicación
            </button>
          </nav>

          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              onClick={() => iniciarCotizacionConContexto()}
              className="lx-btn-cta-header d-none d-sm-inline-flex"
            >
              Cotizar equipo
            </button>

            <button
              type="button"
              className="lx-mobile-toggle d-lg-none"
              onClick={() => setMenuMovilAbierto((v) => !v)}
              aria-label="Menú de navegación"
              aria-expanded={menuMovilAbierto}
            >
              {menuMovilAbierto ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {menuMovilAbierto && (
          <div className="lx-mobile-drawer d-lg-none">
            <div className="container py-3 d-flex flex-column gap-1">
              <button
                type="button"
                onClick={() => desplazarASeccion('galeria-equipos')}
                className="lx-mobile-link"
              >
                Equipos
              </button>
              <button
                type="button"
                onClick={() => desplazarASeccion('quienes-somos')}
                className="lx-mobile-link"
              >
                Quiénes Somos
              </button>
              <button
                type="button"
                onClick={() => desplazarASeccion('sectores')}
                className="lx-mobile-link"
              >
                Sectores
              </button>
              <button
                type="button"
                onClick={() => desplazarASeccion('cotizar')}
                className="lx-mobile-link"
              >
                Cotizar
              </button>
              <button
                type="button"
                onClick={() => desplazarASeccion('rastreo')}
                className="lx-mobile-link"
              >
                Rastrear Pedido
              </button>
              <button
                type="button"
                onClick={() => desplazarASeccion('ubicacion')}
                className="lx-mobile-link"
              >
                Ubicación
              </button>
              <button
                type="button"
                onClick={() => iniciarCotizacionConContexto()}
                className="lx-btn-cta-header w-100 justify-content-center mt-2"
              >
                Cotizar equipo
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ===== 2. MÓDULO 1 — HERO EDITORIAL LIMPIO (FONDO AZUL MARINO #0A1628) ===== */}
      <section id="inicio" className="lx-hero-navy">
        <div className="container">
          <div className="lx-hero-editorial">
            <h1 className="lx-hero-heading">
              Diseño y Fabricación de Equipos de Proceso en Acero Inoxidable
            </h1>
            <p className="lx-hero-copy">
              Manufactura industrial especializada de tanques, reactores, marmitas y sistemas de
              mezclado para plantas productivas en México.
            </p>
            <div className="lx-hero-actions">
              <button
                type="button"
                onClick={() => iniciarCotizacionConContexto()}
                className="lx-btn-hero-primary"
              >
                Cotizar equipo
              </button>
              <button
                type="button"
                onClick={() => {
                  desplazarASeccion('rastreo');
                  setTimeout(() => inputFolioRef.current?.focus(), 400);
                }}
                className="lx-btn-hero-secondary"
              >
                Rastrear pedido
              </button>
            </div>
          </div>

          <div className="lx-hero-specs-strip">
            <div className="lx-hero-spec-item">
              <span className="lx-hero-spec-title">AISI 304 / 316L</span>
              <span className="lx-hero-spec-sub">Acero inoxidable grado sanitario y químico</span>
            </div>
            <div className="lx-hero-spec-item">
              <span className="lx-hero-spec-title">Acabado Sanitario</span>
              <span className="lx-hero-spec-sub">Soldadura TIG pasivada y pulido interior</span>
            </div>
            <div className="lx-hero-spec-item">
              <span className="lx-hero-spec-title">Fabricación a la Medida</span>
              <span className="lx-hero-spec-sub">Dimensionamiento según plano y proceso</span>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 3. CATÁLOGO DE EQUIPOS FABRICADOS — SHOWCASE MULTI-TARJETA (#FFFFFF) ===== */}
      <section id="galeria-equipos" className="lx-band-white">
        <div className="container">
          <div className="lx-showcase-header text-center">
            <h2 className="lx-title-dark mb-3">Catálogo de Equipos Fabricados</h2>

            {/* Barra limpia centrada estilo Bootstrap nav-underline sin scroll vertical */}
            <div className="lx-showcase-nav-wrap">
              <nav
                className="nav nav-underline lx-showcase-nav"
                role="tablist"
                aria-label="Categorías de equipos fabricados"
              >
                {categoriasCatalogo.map((cat, idx) => {
                  const activa = idx === indiceCategoriaSegura;
                  return (
                    <button
                      key={cat.titulo}
                      type="button"
                      role="tab"
                      aria-selected={activa}
                      onClick={() => seleccionarCategoriaCatalogo(idx)}
                      className={`nav-link lx-showcase-tab ${activa ? 'active' : ''}`}
                    >
                      {cat.titulo}
                    </button>
                  );
                })}
              </nav>
            </div>

            <p className="lx-showcase-lead mx-auto mb-0">{categoriaActiva.descripcion}</p>
          </div>

          {/* Galería Multi-Tarjeta Redondeada con Desfase Editorial y Controles Flotantes */}
          <div className="lx-showcase-outer">
            {imagenesCategoria.length > 3 && (
              <button
                type="button"
                onClick={() => deslizarShowcaseHorizontal(-1)}
                className="lx-showcase-float-btn lx-float-left"
                aria-label="Deslizar equipos hacia la izquierda"
              >
                <ChevronLeft size={20} strokeWidth={2.2} />
              </button>
            )}

            <div
              ref={pistaShowcaseRef}
              key={categoriaActiva.titulo}
              className={`lx-showcase-track ${claseCantidadShowcase}`}
            >
              {imagenesCategoria.map((rutaImg, idx) => (
                <article
                  key={rutaImg}
                  className="lx-showcase-card"
                  onClick={() => setIndiceLightbox(idx)}
                >
                  <img
                    src={rutaImg}
                    alt={`${categoriaActiva.titulo} ${idx + 1}`}
                    className="lx-showcase-img"
                    loading="lazy"
                  />

                  <span className="lx-showcase-zoom" aria-hidden="true">
                    <ZoomIn size={16} />
                  </span>

                  <div className="lx-showcase-gradient">
                    <span className="lx-showcase-alloy">{categoriaActiva.aleacion}</span>
                    <h3 className="lx-showcase-card-title">{categoriaActiva.titulo}</h3>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        iniciarCotizacionConContexto({
                          equipo: categoriaActiva.equipo_chatbot,
                        });
                      }}
                      className="lx-showcase-cta"
                    >
                      Cotizar este equipo →
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {imagenesCategoria.length > 3 && (
              <button
                type="button"
                onClick={() => deslizarShowcaseHorizontal(1)}
                className="lx-showcase-float-btn lx-float-right"
                aria-label="Deslizar equipos hacia la derecha"
              >
                <ChevronRight size={20} strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ===== 4. ¿QUIÉNES SOMOS? Y FABRICAMOS (FONDO GRIS ACERO #F4F6F9 CON TEXTURA TÉCNICA) ===== */}
      <section id="quienes-somos" className="lx-band-gray lx-about-industrial">
        <div className="container">
          <div className="lx-about-grid">
            <div className="lx-about-col-left">
              <h2 className="lx-title-dark">¿Quiénes somos?</h2>
              <p className="lx-body-dark mb-0">
                Somos un fabricante especializado en el diseño y manufactura de equipos de proceso
                en acero inoxidable grado sanitario e industrial (AISI 304 y 316L). Desarrollamos
                soluciones a la medida para los sectores agroalimentario, farmacéutico, cosmético y
                químico, cumpliendo con los estándares de soldadura, acabado y resistencia que exige
                cada planta productiva.
              </p>

              <div className="lx-about-location-card">
                <span className="lx-about-location-icon" aria-hidden="true">
                  <MapPin size={18} strokeWidth={2} />
                </span>
                <div className="lx-about-location-body">
                  <strong className="lx-about-location-title">
                    Planta y Taller — Valle de México
                  </strong>
                  <span className="lx-about-location-address">
                    Av. Guadiana 203, Valle de Aragón 3ra Sección, Ecatepec, Estado de México
                  </span>
                  <a
                    href="#ubicacion"
                    onClick={(e) => {
                      e.preventDefault();
                      desplazarASeccion('ubicacion');
                    }}
                    className="lx-about-map-link"
                  >
                    Ver ubicación en el mapa ↓
                  </a>
                </div>
              </div>
            </div>

            <div className="lx-about-divider" aria-hidden="true" />

            <div className="lx-about-col-right">
              <h2 className="lx-title-dark lx-fabricamos-heading">Fabricamos</h2>
              <div className="list-group list-group-flush lx-equipment-list">
                {EQUIPOS_PRINCIPALES.map((item) => (
                  <div key={item.numero} className="list-group-item lx-equipment-row">
                    <span className="lx-equipment-num">{item.numero}</span>
                    <div className="lx-equipment-info">
                      <h3 className="lx-equipment-name">{item.nombre}</h3>
                      <p className="lx-equipment-desc mb-0">{item.detalle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => iniciarCotizacionConContexto({ equipo: item.equipo_chatbot })}
                      className="lx-equipment-link"
                    >
                      Cotizar este equipo →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 5. ESPECIALIZACIÓN SECTORIAL (FONDO BLANCO PURO #FFFFFF) ===== */}
      <section id="sectores" className="lx-band-white">
        <div className="container">
          <h2 className="lx-title-dark mb-4">Especialización Sectorial</h2>

          <div className="row g-4 align-items-stretch">
            <div className="col-lg-4">
              <div className="lx-sector-list" role="tablist" aria-label="Sectores atendidos">
                {SECTORES_INDUSTRIALES.map((item, idx) => {
                  const activo = idx === indiceSectorActivo;
                  return (
                    <button
                      key={item.numero}
                      type="button"
                      role="tab"
                      aria-selected={activo}
                      onClick={() => setIndiceSectorActivo(idx)}
                      className={`lx-sector-item ${activo ? 'activo' : ''}`}
                    >
                      <span className="lx-sector-item-num">{item.numero}</span>
                      <span className="lx-sector-item-name">{item.sector}</span>
                      <ChevronRight size={16} className="lx-sector-item-chevron" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="col-lg-8">
              <div className="lx-sector-sheet h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="lx-sector-sheet-header">
                    <h3 className="lx-sector-sheet-title mb-0">{sectorActualObj.sector}</h3>
                    <span className="lx-sector-alloy">{sectorActualObj.aleacion}</span>
                  </div>

                  <div className="lx-sector-meta-block">
                    <div className="lx-meta-heading">Norma y acabado sanitario aplicable</div>
                    <p className="lx-meta-text mb-0">{sectorActualObj.norma_acabado}</p>
                  </div>

                  <div className="lx-sector-meta-block border-bottom-0 pb-0">
                    <div className="lx-meta-heading">Equipos típicos fabricados</div>
                    <ul className="lx-sector-equip-ul mb-0">
                      {sectorActualObj.equipos_tipicos.map((eq, idx) => (
                        <li key={idx}>{eq}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="lx-sector-sheet-footer">
                  <button
                    type="button"
                    onClick={() => iniciarCotizacionConContexto({ sector: sectorActualObj.sector })}
                    className="lx-link-action-navy"
                  >
                    Solicitar cotización para este sector →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 6. ASISTENTE DE INGENIERÍA / CHATBOT (FONDO AZUL MARINO #0A1628) ===== */}
      <section id="cotizar" ref={seccionCotizarRef} className="lx-band-navy">
        <div className="container">
          <div className="lx-chatbot-layout">
            <h2 className="lx-title-white mb-4">Cotiza tu equipo</h2>

            <VentanaAsistenteBlanca
              paso={pasoChat}
              setPaso={setPasoChat}
              datosChat={datosChat}
              setDatosChat={setDatosChat}
              estadoEnvio={estadoEnvioChat}
              errorEnvio={errorEnvioChat}
              idSolicitudCreada={idSolicitudCreada}
              folioCreado={folioCreado}
              alEnviarSolicitud={enviarSolicitudChatbot}
              alReiniciar={reiniciarChatbot}
            />
          </div>
        </div>
      </section>

      {/* ===== 7. SEGUIMIENTO POR FOLIO (FONDO BLANCO PURO #FFFFFF) ===== */}
      <section id="rastreo" className="lx-band-white">
        <div className="container">
          <div className="lx-tracking-wrap">
            <h2 className="lx-title-dark text-center mb-4">Seguimiento de Pedido</h2>

            <form onSubmit={consultarFolioRastreo} className="lx-tracking-bar">
              <input
                ref={inputFolioRef}
                type="text"
                maxLength={30}
                placeholder="Ingresa tu folio (ej. LUX-2026-036)"
                className="form-control lx-tracking-input"
                value={folioBusqueda}
                onChange={(e) => setFolioBusqueda(e.target.value.toUpperCase())}
              />
              <button
                type="submit"
                disabled={buscandoFolio}
                className="lx-btn-navy lx-tracking-submit"
              >
                {buscandoFolio ? (
                  <>
                    <Loader2 size={15} className="spin" />
                    <span>Consultando...</span>
                  </>
                ) : (
                  <span>Consultar folio</span>
                )}
              </button>
            </form>

            {errorRastreo && (
              <div className="lx-error-inline lx-tracking-error mt-3">
                <AlertTriangle size={16} className="flex-shrink-0 mt-1" />
                <span>{errorRastreo}</span>
              </div>
            )}

            {resultadoRastreo && (
              <div className="lx-tracking-card mt-4">
                <div className="lx-tracking-card-head">
                  <div>
                    <span className="lx-tracking-folio">{resultadoRastreo.folio}</span>
                    <h3 className="lx-tracking-project mb-0">{resultadoRastreo.nombre_proyecto}</h3>
                  </div>

                  {!esRastreoPendiente && !esRastreoRechazado && (
                    <div className="lx-tracking-date">
                      <span className="lx-meta-heading d-block">Fecha compromiso de entrega</span>
                      <strong className="d-inline-flex align-items-center gap-1">
                        <Calendar size={15} />
                        <span>
                          {formatearFechaLargaMx(resultadoRastreo.fecha_compromiso_entrega)}
                        </span>
                      </strong>
                    </div>
                  )}
                </div>

                {esRastreoPendiente ? (
                  <div className="lx-tracking-status-box pendiente">
                    <Clock size={18} className="flex-shrink-0" />
                    <span>
                      Solicitud pendiente — Por favor espere, nuestro equipo se pondrá en contacto
                      contigo.
                    </span>
                  </div>
                ) : esRastreoRechazado ? (
                  <div className="lx-tracking-status-box rechazada">
                    <XCircle size={18} className="flex-shrink-0" />
                    <span>Solicitud rechazada</span>
                  </div>
                ) : (
                  <div className="lx-horizontal-stepper">
                    {ETAPAS_RASTREO.map((etapaNombre, idx) => {
                      const completada = idx < indiceEtapaRastreo || indiceEtapaRastreo === 4;
                      const actual = idx === indiceEtapaRastreo && indiceEtapaRastreo < 4;
                      return (
                        <div
                          key={etapaNombre}
                          className={`lx-h-step ${
                            completada ? 'completada' : actual ? 'actual' : 'pendiente'
                          }`}
                        >
                          <div className="lx-h-step-track">
                            <div className="lx-h-step-node">
                              {completada ? <CheckCircle2 size={14} /> : idx + 1}
                            </div>
                            {idx < ETAPAS_RASTREO.length - 1 && (
                              <div className="lx-h-step-line" />
                            )}
                          </div>
                          <div className="lx-h-step-label">{etapaNombre}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ===== 8. UBICACIÓN Y CONTACTO (FONDO GRIS CLARO #F4F6F9) ===== */}
      <section id="ubicacion" className="lx-band-gray">
        <div className="container">
          <div className="row g-4 align-items-stretch">
            <div className="col-lg-5 d-flex flex-column justify-content-center">
              <h2 className="lx-title-dark mb-4">Ubicación y Contacto</h2>

              <div className="lx-contact-table">
                <div className="lx-contact-row">
                  <MapPin size={18} className="lx-contact-ico" />
                  <div>
                    <div className="lx-contact-label">Planta Industrial</div>
                    <div className="lx-contact-value">{DATOS_CONTACTO.ubicacion}</div>
                  </div>
                </div>

                <div className="lx-contact-row">
                  <Phone size={18} className="lx-contact-ico" />
                  <div>
                    <div className="lx-contact-label">Teléfono</div>
                    <a href="tel:+5215530279919" className="lx-contact-anchor">
                      {DATOS_CONTACTO.telefono}
                    </a>
                  </div>
                </div>

                <div className="lx-contact-row border-bottom-0">
                  <Mail size={18} className="lx-contact-ico" />
                  <div>
                    <div className="lx-contact-label">Correo electrónico</div>
                    <a
                      href={`mailto:${DATOS_CONTACTO.correo}`}
                      className="lx-contact-anchor text-break"
                    >
                      {DATOS_CONTACTO.correo}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-7">
              <div className="lx-map-frame">
                <iframe
                  title="Ubicación Equipos Inoxidables Luxman"
                  src={URL_MAPA}
                  className="lx-map-embed"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== FOOTER FORMAL (FONDO AZUL MARINO #0A1628, CERO ENLACES A /directivo) ===== */}
      <footer className="lx-footer-navy">
        <div className="container lx-footer-inner">
          <div className="lx-footer-brand">
            <strong>EQUIPOS INOXIDABLES LUXMAN</strong>
            <span>Ecatepec, Estado de México · {DATOS_CONTACTO.correo}</span>
          </div>

          <div className="lx-footer-nav">
            <button
              type="button"
              onClick={() => desplazarASeccion('galeria-equipos')}
              className="lx-footer-btn"
            >
              Equipos
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('quienes-somos')}
              className="lx-footer-btn"
            >
              Quiénes Somos
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('sectores')}
              className="lx-footer-btn"
            >
              Sectores
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('cotizar')}
              className="lx-footer-btn"
            >
              Cotizar
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('rastreo')}
              className="lx-footer-btn"
            >
              Rastrear Pedido
            </button>
            <button
              type="button"
              onClick={() => desplazarASeccion('ubicacion')}
              className="lx-footer-btn"
            >
              Ubicación
            </button>
          </div>

          <div className="lx-footer-copy">
            © 2026 Equipos Inoxidables Luxman. Todos los derechos reservados.
          </div>
        </div>
      </footer>

      {/* ===== VISOR LIGHTBOX / VISTA AMPLIADA DEL CATÁLOGO ===== */}
      {indiceLightbox !== null && imagenesCategoria[indiceLightbox] && (
        <div
          className="lx-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Vista ampliada de ${categoriaActiva.titulo}`}
          onClick={() => setIndiceLightbox(null)}
        >
          <div
            className="lx-lightbox-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIndiceLightbox(null)}
              className="lx-lightbox-close"
              aria-label="Cerrar vista ampliada"
            >
              ✕
            </button>

            <div className="lx-lightbox-stage">
              {imagenesCategoria.length > 1 && (
                <button
                  type="button"
                  onClick={irLightboxAnterior}
                  className="lx-lightbox-arrow lx-lb-prev"
                  aria-label="Imagen anterior"
                >
                  <ChevronLeft size={24} />
                </button>
              )}

              <img
                src={imagenesCategoria[indiceLightbox]}
                alt={`${categoriaActiva.titulo} — Vista ampliada ${indiceLightbox + 1}`}
                className="lx-lightbox-img"
              />

              {imagenesCategoria.length > 1 && (
                <button
                  type="button"
                  onClick={irLightboxSiguiente}
                  className="lx-lightbox-arrow lx-lb-next"
                  aria-label="Imagen siguiente"
                >
                  <ChevronRight size={24} />
                </button>
              )}
            </div>

            <div className="lx-lightbox-bar">
              <div>
                <span className="lx-lightbox-alloy">{categoriaActiva.aleacion}</span>
                <h4 className="lx-lightbox-title mb-0">
                  {categoriaActiva.titulo}
                  {imagenesCategoria.length > 1 && (
                    <span className="lx-lightbox-count">
                      ({indiceLightbox + 1} / {imagenesCategoria.length})
                    </span>
                  )}
                </h4>
              </div>

              <button
                type="button"
                onClick={() =>
                  iniciarCotizacionConContexto({
                    equipo: categoriaActiva.equipo_chatbot,
                  })
                }
                className="lx-lightbox-cta"
              >
                Cotizar este equipo →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== BOTÓN FLOTANTE DE COTIZACIÓN ===== */}
      <div className="lx-fab-container">
        {widgetFlotanteAbierto && (
          <div className="lx-fab-panel">
            <div className="d-flex justify-content-end mb-1">
              <button
                type="button"
                onClick={() => setWidgetFlotanteAbierto(false)}
                className="lx-fab-close"
              >
                ✕ Cerrar
              </button>
            </div>
            <VentanaAsistenteBlanca
              paso={pasoChat}
              setPaso={setPasoChat}
              datosChat={datosChat}
              setDatosChat={setDatosChat}
              estadoEnvio={estadoEnvioChat}
              errorEnvio={errorEnvioChat}
              idSolicitudCreada={idSolicitudCreada}
              folioCreado={folioCreado}
              alEnviarSolicitud={enviarSolicitudChatbot}
              alReiniciar={reiniciarChatbot}
              compacto
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => setWidgetFlotanteAbierto((v) => !v)}
          className="lx-fab-trigger"
        >
          <span>{widgetFlotanteAbierto ? 'Cerrar asistente' : 'Cotizar equipo'}</span>
        </button>
      </div>
    </div>
  );
}

export default LandingPage;
