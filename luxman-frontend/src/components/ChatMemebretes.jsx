import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  ZoomIn,
  ZoomOut,
  Download,
  SendHorizontal,
  History,
  Sparkles,
  Calendar,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  CheckCircle2,
  FileCheck2,
  Trash2,
  RotateCcw,
  AlertTriangle,
  UserPlus,
  X,
} from 'lucide-react';
import './ChatMemebretes.css';
import { URL_BASE } from '../api';

const OPCION_NUEVO_CLIENTE = '__NUEVO_CLIENTE__';
const SECTORES_DIRECTORIO = [
  'Agroalimentaria',
  'Farmacéutica',
  'Cosmética',
  'Química',
  'Petroquímica',
  'Tratamiento de aguas',
  'Minería',
  'Energía',
  'Construcción Industrial',
  'Otro',
];
const REGEX_INSTRUCCION_CORRECCION =
  /^\s*(?:por favor[,\s]+)?(?:corrig[eé]|corregir|cambia|modifica|actualiza)\s+/i;

const ZOOM_MINIMO = 0.5;
const ZOOM_MAXIMO = 2.5;
const PASO_ZOOM = 0.25;
const ALTO_VISOR = 620;

const MENSAJE_BIENVENIDA = {
  id: 'ia-inicial',
  rol: 'ia',
  tipo: 'texto',
  texto: 'Por favor inserta tu texto completo aquí',
};

async function obtenerUrlPdf(id_documento) {
  const respuesta = await fetch(`${URL_BASE}/api/memebretes/${id_documento}/pdf`);
  if (!respuesta.ok) throw new Error('No se pudo cargar el PDF.');
  return URL.createObjectURL(await respuesta.blob());
}

async function extraerMensajeError(respuesta) {
  const texto = await respuesta.text();
  try {
    const datosJson = JSON.parse(texto);
    return typeof datosJson === 'string' ? datosJson : datosJson.title || datosJson.mensaje || texto;
  } catch {
    return texto || `Error ${respuesta.status}`;
  }
}

function formatearFechaHora(fechaIso) {
  return new Date(fechaIso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
}

function obtenerAtencionDeCliente(clienteObj) {
  const contacto = (clienteObj?.nombre_contacto || '').trim();
  if (!contacto || contacto.toLowerCase() === 'por definir') {
    return '';
  }
  return contacto;
}

function VisorPdf({ url, nombre }) {
  const [nivelZoom, setNivelZoom] = useState(1);

  const descargarArchivo = () => {
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.target = '_blank';
    enlace.rel = 'noopener noreferrer';
    enlace.download = nombre || 'cotizacion.pdf';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
  };

  return (
    <div className="mb-visor">
      <div className="mb-visor-barra">
        <div className="mb-visor-info">
          <span className="mb-visor-icono-doc">
            <FileText size={16} strokeWidth={2} />
          </span>
          <span className="mb-visor-nombre" title={nombre}>
            {nombre}
          </span>
          <span className="mb-visor-badge">PDF Editable</span>
        </div>

        <div className="mb-visor-controles">
          <div className="mb-zoom-grupo" role="group" aria-label="Controles de zoom">
            <button
              id="btn-zoom-out"
              type="button"
              className="mb-icono"
              onClick={() => setNivelZoom((actual) => Math.max(ZOOM_MINIMO, +(actual - PASO_ZOOM).toFixed(2)))}
              disabled={nivelZoom <= ZOOM_MINIMO}
              aria-label="Alejar"
              title="Reducir zoom"
            >
              <ZoomOut size={16} strokeWidth={2} />
            </button>
            <span className="mb-zoom-valor">{Math.round(nivelZoom * 100)}%</span>
            <button
              id="btn-zoom-in"
              type="button"
              className="mb-icono"
              onClick={() => setNivelZoom((actual) => Math.min(ZOOM_MAXIMO, +(actual + PASO_ZOOM).toFixed(2)))}
              disabled={nivelZoom >= ZOOM_MAXIMO}
              aria-label="Acercar"
              title="Aumentar zoom"
            >
              <ZoomIn size={16} strokeWidth={2} />
            </button>
          </div>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="mb-btn-accion-historial text-decoration-none"
            title="Abrir PDF en una pestaña nueva"
          >
            <Eye size={16} strokeWidth={2} />
            <span>Abrir PDF</span>
          </a>

          <button
            id="btn-descargar"
            type="button"
            className="mb-descargar"
            onClick={descargarArchivo}
          >
            <Download size={16} strokeWidth={2} />
            <span>Descargar PDF</span>
          </button>
        </div>
      </div>

      <div className="mb-visor-lienzo">
        <iframe
          title={nombre}
          src={`${url}#navpanes=0&view=FitH`}
          style={{ width: `${nivelZoom * 100}%`, height: `${ALTO_VISOR * nivelZoom}px` }}
        />
      </div>
    </div>
  );
}

function VistaChat({ activa = true }) {
  const [listaMensajes, setListaMensajes] = useState([MENSAJE_BIENVENIDA]);
  const [textoEntrada, setTextoEntrada] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [idDocumentoActivo, setIdDocumentoActivo] = useState(null);

  // Destinatario conectado en vivo al Directorio de Clientes (/api/clientes) y campo Atención
  const [clientes, setClientes] = useState([]);
  const [cargandoClientes, setCargandoClientes] = useState(true);
  const [clienteSeleccionado, setClienteSeleccionado] = useState('');
  const [atencion, setAtencion] = useState('');
  const [avisoDestinatario, setAvisoDestinatario] = useState('');

  // Mini-modal rápido para + Agregar nuevo cliente
  const [mostrarModalCliente, setMostrarModalCliente] = useState(false);
  const [guardandoCliente, setGuardandoCliente] = useState(false);
  const [errorModalCliente, setErrorModalCliente] = useState('');
  const [formNuevoCliente, setFormNuevoCliente] = useState({
    nombre_cliente: '',
    nombre_contacto: '',
    sector: 'Agroalimentaria',
    correo: '',
    telefono: '',
  });

  const contadorMensajes = useRef(0);
  const refFinalChat = useRef(null);
  const refCajaTexto = useRef(null);
  const refSelectorCliente = useRef(null);

  const cargarClientesDirectorio = useCallback(async () => {
    setCargandoClientes(true);
    try {
      const respuesta = await fetch(`${URL_BASE}/api/clientes`, { cache: 'no-store' });
      if (!respuesta.ok) return;
      const datos = await respuesta.json();
      setClientes(Array.isArray(datos) ? datos : []);
    } catch {
      // silencioso si aún carga el backend
    } finally {
      setCargandoClientes(false);
    }
  }, []);

  useEffect(() => {
    if (activa) {
      cargarClientesDirectorio();
    }
  }, [activa, cargarClientesDirectorio]);

  useEffect(() => {
    const recargarEnFoco = () => {
      if (document.visibilityState === 'visible') {
        cargarClientesDirectorio();
      }
    };
    window.addEventListener('focus', recargarEnFoco);
    document.addEventListener('visibilitychange', recargarEnFoco);
    return () => {
      window.removeEventListener('focus', recargarEnFoco);
      document.removeEventListener('visibilitychange', recargarEnFoco);
    };
  }, [cargarClientesDirectorio]);

  useEffect(() => {
    refFinalChat.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [listaMensajes]);

  useEffect(() => {
    const caja = refCajaTexto.current;
    if (!caja) return;
    caja.style.height = 'auto';
    caja.style.height = `${Math.min(caja.scrollHeight, 160)}px`;
  }, [textoEntrada]);

  const abrirModalNuevoCliente = () => {
    setFormNuevoCliente({
      nombre_cliente: '',
      nombre_contacto: '',
      sector: 'Agroalimentaria',
      correo: '',
      telefono: '',
    });
    setErrorModalCliente('');
    setMostrarModalCliente(true);
  };

  const manejarCambioSelectorCliente = (evento) => {
    const valor = evento.target.value;
    if (valor === OPCION_NUEVO_CLIENTE) {
      abrirModalNuevoCliente();
      return;
    }
    setClienteSeleccionado(valor);
    if (!valor) {
      setAtencion('');
    } else {
      const encontrado = clientes.find(
        (cl) => (cl.nombre_cliente || '').trim().toLowerCase() === valor.trim().toLowerCase()
      );
      setAtencion(obtenerAtencionDeCliente(encontrado));
    }
    setAvisoDestinatario('');
  };

  const guardarNuevoClienteRapido = async (evento) => {
    evento.preventDefault();
    const nombreLimpio = formNuevoCliente.nombre_cliente.trim();
    if (!nombreLimpio) {
      setErrorModalCliente('Ingresa el nombre o razón social del cliente.');
      return;
    }

    setGuardandoCliente(true);
    setErrorModalCliente('');

    try {
      const respuesta = await fetch(`${URL_BASE}/api/clientes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre_cliente: nombreLimpio,
          nombre_contacto: formNuevoCliente.nombre_contacto.trim() || 'Por definir',
          sector: formNuevoCliente.sector,
          correo: formNuevoCliente.correo.trim() || null,
          telefono: formNuevoCliente.telefono.trim() || null,
        }),
      });

      if (!respuesta.ok) {
        throw new Error(await extraerMensajeError(respuesta));
      }

      const creado = await respuesta.json();
      setClientes((prev) => {
        const sinDuplicado = prev.filter((c) => c.id_cliente !== creado.id_cliente);
        return [...sinDuplicado, creado].sort((a, b) =>
          (a.nombre_cliente || '').localeCompare(b.nombre_cliente || '', 'es')
        );
      });
      setClienteSeleccionado(creado.nombre_cliente);
      setAtencion(obtenerAtencionDeCliente(creado));
      setAvisoDestinatario('');
      setMostrarModalCliente(false);
    } catch (err) {
      setErrorModalCliente(err.message || 'No se pudo registrar el cliente.');
    } finally {
      setGuardandoCliente(false);
    }
  };

  const generarIdMensaje = () => `m-${++contadorMensajes.current}`;

  const enviarMensaje = useCallback(async () => {
    const textoLimpio = textoEntrada.trim();
    if (!textoLimpio || enviando) return;

    const esCorreccionSobreActivo =
      Boolean(idDocumentoActivo) && REGEX_INSTRUCCION_CORRECCION.test(textoLimpio);

    if (!esCorreccionSobreActivo && !clienteSeleccionado.trim()) {
      setAvisoDestinatario(
        'Selecciona el cliente en el campo "Para" (o elige "+ Agregar nuevo cliente") antes de generar el PDF.'
      );
      refSelectorCliente.current?.focus();
      return;
    }

    setAvisoDestinatario('');
    const idTemporal = generarIdMensaje();
    setTextoEntrada('');
    setEnviando(true);
    setListaMensajes((anteriores) => [
      ...anteriores,
      { id: generarIdMensaje(), rol: 'usuario', tipo: 'texto', texto: textoLimpio },
      { id: idTemporal, rol: 'ia', tipo: 'cargando' },
    ]);

    const actualizarRespuesta = (datosNuevos) =>
      setListaMensajes((anteriores) =>
        anteriores.map((msg) => (msg.id === idTemporal ? { ...datosNuevos, id: idTemporal, rol: 'ia' } : msg))
      );

    try {
      const respuesta = await fetch(`${URL_BASE}/api/memebretes/procesar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensaje: textoLimpio,
          id_documento_actual: idDocumentoActivo,
          nombre_cliente: clienteSeleccionado.trim() || null,
          atencion: atencion.trim(),
        }),
      });
      if (!respuesta.ok) throw new Error(await extraerMensajeError(respuesta));

      const datos = await respuesta.json();
      const urlPdf = await obtenerUrlPdf(datos.id_documento);
      setIdDocumentoActivo(datos.id_documento);
      actualizarRespuesta({
        tipo: 'pdf',
        texto: datos.mensaje,
        pdf: { url: urlPdf, nombre: datos.nombre_archivo },
      });
    } catch (error) {
      actualizarRespuesta({ tipo: 'error', texto: error.message || 'Ocurrió un error inesperado.' });
    } finally {
      setEnviando(false);
    }
  }, [textoEntrada, enviando, idDocumentoActivo, clienteSeleccionado, atencion]);

  const manejarTeclaEnter = (evento) => {
    if (evento.key === 'Enter' && !evento.shiftKey) {
      evento.preventDefault();
      enviarMensaje();
    }
  };

  return (
    <>
      {/* Encabezado de destinatario del membrete: Para (Directorio de Clientes) y Atención */}
      <div className="mb-destinatario-barra">
        <div className="mb-destinatario-grid">
          <div className="mb-campo-destinatario">
            <label htmlFor="mb-select-para" className="mb-destinatario-label">
              Para <span className="mb-requerido">*</span>
            </label>
            <div className="mb-para-controles">
              <select
                id="mb-select-para"
                ref={refSelectorCliente}
                className="mb-destinatario-select"
                value={clienteSeleccionado}
                onFocus={cargarClientesDirectorio}
                onChange={manejarCambioSelectorCliente}
                disabled={enviando}
              >
                <option value="">
                  {cargandoClientes
                    ? 'Cargando directorio de clientes...'
                    : '— Selecciona un cliente del directorio —'}
                </option>
                {clientes.map((cl) => (
                  <option key={cl.id_cliente} value={cl.nombre_cliente}>
                    {cl.nombre_cliente}
                  </option>
                ))}
                <option value={OPCION_NUEVO_CLIENTE}>+ Agregar nuevo cliente</option>
              </select>
              <button
                type="button"
                className="mb-btn-nuevo-cliente"
                onClick={abrirModalNuevoCliente}
                disabled={enviando}
                title="Agregar nuevo cliente al Directorio de Clientes"
              >
                <UserPlus size={15} strokeWidth={2} />
                <span>+ Agregar nuevo cliente</span>
              </button>
            </div>
          </div>

          <div className="mb-campo-destinatario">
            <label htmlFor="mb-input-atencion" className="mb-destinatario-label">
              Atención
            </label>
            <input
              id="mb-input-atencion"
              type="text"
              className="mb-destinatario-input"
              maxLength={200}
              value={atencion}
              onChange={(evento) => setAtencion(evento.target.value)}
              placeholder="Nombre del cliente"
              disabled={enviando}
            />
          </div>
        </div>

        {avisoDestinatario && (
          <div className="mb-destinatario-alerta">
            <AlertCircle size={15} strokeWidth={2} />
            <span>{avisoDestinatario}</span>
          </div>
        )}
      </div>

      {/* Mini-modal rápido para dar de alta un nuevo cliente en PostgreSQL */}
      {mostrarModalCliente && (
        <div
          className="mb-modal-backdrop"
          onClick={() => !guardandoCliente && setMostrarModalCliente(false)}
        >
          <div className="mb-modal-tarjeta" onClick={(e) => e.stopPropagation()}>
            <div className="mb-modal-cabecera">
              <div className="mb-modal-titulo">
                <span>Agregar nuevo cliente</span>
              </div>
              <button
                type="button"
                className="mb-modal-cerrar"
                disabled={guardandoCliente}
                onClick={() => setMostrarModalCliente(false)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={guardarNuevoClienteRapido} className="mb-modal-cuerpo">
              <div className="mb-modal-grupo">
                <label className="mb-destinatario-label">
                  Nombre o Razón Social <span className="mb-requerido">*</span>
                </label>
                <input
                  type="text"
                  className="mb-destinatario-input"
                  maxLength={150}
                  autoFocus
                  required
                  placeholder="Ej. Cosméticos Naturales SA de CV"
                  value={formNuevoCliente.nombre_cliente}
                  onChange={(e) =>
                    setFormNuevoCliente((prev) => ({ ...prev, nombre_cliente: e.target.value }))
                  }
                />
              </div>

              <div className="mb-modal-grupo">
                <label className="mb-destinatario-label">Nombre del cliente (opcional)</label>
                <input
                  type="text"
                  className="mb-destinatario-input"
                  maxLength={200}
                  placeholder="Nombre del cliente"
                  value={formNuevoCliente.nombre_contacto}
                  onChange={(e) =>
                    setFormNuevoCliente((prev) => ({ ...prev, nombre_contacto: e.target.value }))
                  }
                />
              </div>

              <div className="mb-modal-grupo">
                <label className="mb-destinatario-label">Sector industrial</label>
                <select
                  className="mb-destinatario-select"
                  value={formNuevoCliente.sector}
                  onChange={(e) =>
                    setFormNuevoCliente((prev) => ({ ...prev, sector: e.target.value }))
                  }
                >
                  {SECTORES_DIRECTORIO.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-modal-fila-doble">
                <div className="mb-modal-grupo">
                  <label className="mb-destinatario-label">Teléfono (opcional)</label>
                  <input
                    type="text"
                    className="mb-destinatario-input"
                    maxLength={30}
                    placeholder="Ej. 55 1234 5678"
                    value={formNuevoCliente.telefono}
                    onChange={(e) =>
                      setFormNuevoCliente((prev) => ({ ...prev, telefono: e.target.value }))
                    }
                  />
                </div>

                <div className="mb-modal-grupo">
                  <label className="mb-destinatario-label">Correo (opcional)</label>
                  <input
                    type="email"
                    className="mb-destinatario-input"
                    maxLength={150}
                    placeholder="compras@empresa.com"
                    value={formNuevoCliente.correo}
                    onChange={(e) =>
                      setFormNuevoCliente((prev) => ({ ...prev, correo: e.target.value }))
                    }
                  />
                </div>
              </div>

              {errorModalCliente && (
                <div className="mb-destinatario-alerta">
                  <AlertCircle size={15} strokeWidth={2} />
                  <span>{errorModalCliente}</span>
                </div>
              )}

              <div className="mb-modal-acciones">
                <button
                  type="button"
                  className="mb-btn-accion-historial"
                  disabled={guardandoCliente}
                  onClick={() => setMostrarModalCliente(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="mb-descargar"
                  disabled={guardandoCliente}
                >
                  {guardandoCliente ? (
                    <>
                      <Loader2 size={15} className="mb-spinner" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Guardar y seleccionar</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="mb-mensajes" id="chat-mensajes">
        {listaMensajes.map((mensaje) => (
          <div key={mensaje.id} className={`mb-fila mb-fila-${mensaje.rol}`}>
            {mensaje.rol === 'ia' && (
              <div className="mb-avatar" title="Asistente Luxman">
                <Sparkles size={16} strokeWidth={2} />
              </div>
            )}
            <div
              className={`mb-burbuja mb-burbuja-${mensaje.rol} ${
                mensaje.tipo === 'error' ? 'mb-error' : ''
              } ${mensaje.tipo === 'pdf' ? 'mb-burbuja-pdf' : ''}`}
            >
              {mensaje.tipo === 'cargando' && (
                <div className="mb-escribiendo" aria-label="Generando PDF">
                  <Loader2 size={16} className="mb-spinner" />
                  <span className="mb-escribiendo-texto">Generando documento con membrete…</span>
                </div>
              )}
              {mensaje.tipo !== 'cargando' && mensaje.texto && (
                <div className="mb-texto-contenedor">
                  {mensaje.tipo === 'error' && (
                    <AlertCircle size={18} strokeWidth={2} className="mb-icono-estado-error" />
                  )}
                  {mensaje.tipo === 'pdf' && (
                    <CheckCircle2 size={18} strokeWidth={2} className="mb-icono-estado-ok" />
                  )}
                  <p className="mb-texto">{mensaje.texto}</p>
                </div>
              )}
              {mensaje.tipo === 'pdf' && <VisorPdf url={mensaje.pdf.url} nombre={mensaje.pdf.nombre} />}
            </div>
          </div>
        ))}
        <div ref={refFinalChat} />
      </div>

      <div className="mb-entrada-wrapper">
        <form
          className="mb-entrada"
          onSubmit={(evento) => {
            evento.preventDefault();
            enviarMensaje();
          }}
        >
          <textarea
            id="chat-input"
            ref={refCajaTexto}
            rows={1}
            value={textoEntrada}
            onChange={(evento) => setTextoEntrada(evento.target.value)}
            onKeyDown={manejarTeclaEnter}
            placeholder={
              idDocumentoActivo
                ? 'Pega un texto nuevo o escribe: "corrige solo el precio a $15,000"'
                : 'Pega aquí el texto de la cotización…'
            }
            disabled={enviando}
          />
          <button
            id="chat-enviar"
            type="submit"
            className="mb-enviar"
            disabled={enviando || !textoEntrada.trim()}
            aria-label="Enviar"
            title="Enviar mensaje"
          >
            {enviando ? (
              <Loader2 size={18} strokeWidth={2} className="mb-spinner" />
            ) : (
              <SendHorizontal size={18} strokeWidth={2} />
            )}
          </button>
        </form>
        <div className="mb-entrada-pie">
          <span>Presiona <strong>Enter</strong> para enviar o <strong>Shift + Enter</strong> para salto de línea</span>
          {idDocumentoActivo && (
            <span className="mb-estado-doc-activo">
              <FileCheck2 size={13} strokeWidth={2} /> Documento activo listo para correcciones
            </span>
          )}
        </div>
      </div>
    </>
  );
}

function VistaHistorial() {
  const [documentos, setDocumentos] = useState(null);
  const [mensajeError, setMensajeError] = useState('');
  const [documentoAbierto, setDocumentoAbierto] = useState(null);
  const [idCargando, setIdCargando] = useState(null);

  const cargarHistorial = useCallback(() => {
    fetch(`${URL_BASE}/api/memebretes`)
      .then(async (respuesta) => {
        if (!respuesta.ok) throw new Error(await extraerMensajeError(respuesta));
        return respuesta.json();
      })
      .then((datos) => setDocumentos(datos))
      .catch((error) => setMensajeError(error.message));
  }, []);

  useEffect(() => {
    cargarHistorial();
  }, [cargarHistorial]);

  const abrirDocumento = async (registro) => {
    setIdCargando(registro.id_documento);
    try {
      const urlPdf = await obtenerUrlPdf(registro.id_documento);
      const fechaCorta = new Date(registro.fecha_creacion).toISOString().slice(0, 10).replaceAll('-', '');
      const clienteLimpio =
        registro.nombre_cliente.replace(/[^\p{L}\p{N} ]/gu, '').trim().replaceAll(' ', '_') || 'Cliente';
      setDocumentoAbierto({
        id_documento: registro.id_documento,
        url: urlPdf,
        nombre: `Cotizacion_${clienteLimpio}_${fechaCorta}.pdf`,
      });
    } catch (error) {
      setMensajeError(error.message);
    } finally {
      setIdCargando(null);
    }
  };

  const moverAPapelera = async (id_documento) => {
    if (!window.confirm('¿Deseas mover esta cotización a la papelera?')) return;
    try {
      const res = await fetch(`${URL_BASE}/api/memebretes/${id_documento}`, {
        method: 'DELETE',
        headers: { 'Accept': 'application/json' },
      });
      if (!res.ok) throw new Error(await extraerMensajeError(res));
      if (documentoAbierto?.id_documento === id_documento) setDocumentoAbierto(null);
      cargarHistorial();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="mb-historial" id="historial-lista">
      <div className="mb-historial-encabezado">
        <div>
          <h2>Historial de Cotizaciones PDF</h2>
          <p className="mb-historial-subtitulo">
            Consulta, visualiza y descarga los documentos oficiales con membrete almacenados en el sistema.
          </p>
        </div>
        {documentos && (
          <span className="mb-historial-contador">
            <FileText size={15} strokeWidth={2} />
            {documentos.length} {documentos.length === 1 ? 'documento' : 'documentos'}
          </span>
        )}
      </div>

      {mensajeError && (
        <div className="mb-aviso mb-error-texto">
          <AlertCircle size={18} strokeWidth={2} />
          <span>{mensajeError}</span>
        </div>
      )}

      {!documentos && !mensajeError && (
        <div className="mb-estado-vacio">
          <Loader2 size={24} strokeWidth={2} className="mb-spinner" />
          <p className="mb-aviso">Cargando historial de cotizaciones…</p>
        </div>
      )}

      {documentos && documentos.length === 0 && (
        <div className="mb-estado-vacio">
          <div className="mb-estado-vacio-icono">
            <FileText size={28} strokeWidth={1.75} />
          </div>
          <h3>Sin cotizaciones registradas</h3>
          <p className="mb-aviso">Aún no has generado ningún PDF desde el asistente de cotizaciones.</p>
        </div>
      )}

      <div className="mb-lista-items">
        {documentos?.map((registro) => {
          const estaAbierto = documentoAbierto?.id_documento === registro.id_documento;
          const estaCargando = idCargando === registro.id_documento;
          return (
            <div key={registro.id_documento} className={`mb-item ${estaAbierto ? 'activo' : ''}`}>
              <div className="mb-item-cabecera">
                <div className="mb-item-meta">
                  <div className="mb-item-avatar">
                    <User size={18} strokeWidth={2} />
                  </div>
                  <div className="mb-item-textos">
                    <strong>
                      {registro.numero_folio > 0
                        ? `MEM-${String(registro.numero_folio).padStart(5, '0')} · `
                        : ''}
                      {registro.nombre_cliente}
                    </strong>
                    <span className="mb-item-fecha">
                      <Calendar size={13} strokeWidth={2} />
                      {formatearFechaHora(registro.fecha_creacion)}
                    </span>
                  </div>
                </div>

                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className={`mb-btn-accion-historial ${estaAbierto ? 'abierto' : ''}`}
                    onClick={() => (estaAbierto ? setDocumentoAbierto(null) : abrirDocumento(registro))}
                    disabled={estaCargando}
                  >
                    {estaCargando ? (
                      <>
                        <Loader2 size={16} strokeWidth={2} className="mb-spinner" />
                        <span>Cargando…</span>
                      </>
                    ) : estaAbierto ? (
                      <>
                        <EyeOff size={16} strokeWidth={2} />
                        <span>Ocultar PDF</span>
                      </>
                    ) : (
                      <>
                        <Eye size={16} strokeWidth={2} />
                        <span>Ver PDF</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className="mb-btn-accion-historial mb-btn-papelera"
                    onClick={() => moverAPapelera(registro.id_documento)}
                    title="Mover a la papelera"
                  >
                    <Trash2 size={16} strokeWidth={2} />
                  </button>
                </div>
              </div>
              {estaAbierto && <VisorPdf url={documentoAbierto.url} nombre={documentoAbierto.nombre} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function VistaPapelera() {
  const [documentos, setDocumentos] = useState(null);
  const [mensajeError, setMensajeError] = useState('');

  const cargarPapelera = useCallback(() => {
    fetch(`${URL_BASE}/api/memebretes/papelera`)
      .then(async (respuesta) => {
        if (!respuesta.ok) throw new Error(await extraerMensajeError(respuesta));
        return respuesta.json();
      })
      .then((datos) => setDocumentos(datos))
      .catch((error) => setMensajeError(error.message));
  }, []);

  useEffect(() => {
    cargarPapelera();
  }, [cargarPapelera]);

  const restaurarDocumento = async (id_documento) => {
    try {
      const res = await fetch(`${URL_BASE}/api/memebretes/${id_documento}/restaurar`, { method: 'POST' });
      if (!res.ok) throw new Error(await extraerMensajeError(res));
      cargarPapelera();
    } catch (err) {
      alert(err.message);
    }
  };

  const eliminarPermanente = async (id_documento) => {
    if (!window.confirm('¿Esta acción eliminará el PDF definitivamente. ¿Continuar?')) return;
    try {
      const res = await fetch(`${URL_BASE}/api/memebretes/${id_documento}/permanente`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await extraerMensajeError(res));
      cargarPapelera();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="mb-historial">
      <div className="mb-historial-encabezado">
        <div>
          <h2>Papelera de Reciclaje</h2>
          <p className="mb-historial-subtitulo">
            Recupera cotizaciones eliminadas o deséchalas de forma permanente.
          </p>
        </div>
      </div>

      {mensajeError && (
        <div className="mb-aviso mb-error-texto">
          <AlertCircle size={18} strokeWidth={2} />
          <span>{mensajeError}</span>
        </div>
      )}

      {!documentos && !mensajeError && (
        <div className="mb-estado-vacio">
          <Loader2 size={24} strokeWidth={2} className="mb-spinner" />
          <p className="mb-aviso">Cargando elementos eliminados…</p>
        </div>
      )}

      {documentos && documentos.length === 0 && (
        <div className="mb-estado-vacio">
          <Trash2 size={28} strokeWidth={1.75} />
          <h3>Papelera vacía</h3>
          <p className="mb-aviso">No hay documentos eliminados recientemente.</p>
        </div>
      )}

      <div className="mb-lista-items">
        {documentos?.map((registro) => (
          <div key={registro.id_documento} className="mb-item">
            <div className="mb-item-cabecera">
              <div className="mb-item-meta">
                <div className="mb-item-avatar">
                  <User size={18} strokeWidth={2} />
                </div>
                <div className="mb-item-textos">
                  <strong>
                    {registro.numero_folio > 0
                      ? `MEM-${String(registro.numero_folio).padStart(5, '0')} · `
                      : ''}
                    {registro.nombre_cliente}
                  </strong>
                  <span className="mb-item-fecha">
                    <Calendar size={13} strokeWidth={2} />
                    {formatearFechaHora(registro.fecha_creacion)}
                  </span>
                </div>
              </div>

              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="mb-btn-accion-historial"
                  onClick={() => restaurarDocumento(registro.id_documento)}
                >
                  <RotateCcw size={16} strokeWidth={2} />
                  <span>Restaurar</span>
                </button>

                <button
                  type="button"
                  className="mb-btn-accion-historial mb-btn-papelera"
                  onClick={() => eliminarPermanente(registro.id_documento)}
                >
                  <AlertTriangle size={16} strokeWidth={2} />
                  <span>Eliminar</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ChatMemebretes() {
  const [pestanaActual, setPestanaActual] = useState('generar');

  return (
    <div className="mb-app">
      <header className="mb-header">
        <div className="mb-marca">
          <h1>Generador de Membretes</h1>
        </div>
        <nav className="mb-nav" aria-label="Navegación de membretes">
          <button
            id="btn-generar"
            type="button"
            className={pestanaActual === 'generar' ? 'activo' : ''}
            onClick={() => setPestanaActual('generar')}
          >
            <Sparkles size={16} strokeWidth={2} />
            <span>1. Generar PDF</span>
          </button>
          <button
            id="btn-historial"
            type="button"
            className={pestanaActual === 'historial' ? 'activo' : ''}
            onClick={() => setPestanaActual('historial')}
          >
            <History size={16} strokeWidth={2} />
            <span>2. Historial de PDF</span>
          </button>
          <button
            id="btn-papelera"
            type="button"
            className={pestanaActual === 'papelera' ? 'activo' : ''}
            onClick={() => setPestanaActual('papelera')}
          >
            <Trash2 size={16} strokeWidth={2} />
            <span>3. Papelera / Recuperar</span>
          </button>
        </nav>
      </header>

      <main className="mb-main">
        <section className="mb-seccion" hidden={pestanaActual !== 'generar'}>
          <VistaChat activa={pestanaActual === 'generar'} />
        </section>
        {pestanaActual === 'historial' && (
          <section className="mb-seccion mb-scroll">
            <VistaHistorial />
          </section>
        )}
        {pestanaActual === 'papelera' && (
          <section className="mb-seccion mb-scroll">
            <VistaPapelera />
          </section>
        )}
      </main>
    </div>
  );
}