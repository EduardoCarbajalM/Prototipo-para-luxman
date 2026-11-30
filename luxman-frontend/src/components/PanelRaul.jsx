import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Trash2,
  Send,
  Settings2,
} from 'lucide-react';
import DashboardEjecutivo from './DashboardEjecutivo';
import FormularioCotizacion from './FormularioCotizacion';
import ChatMemebretes from './ChatMemebretes';
import VentasProyectos, { SECTORES_LUXMAN } from './VentasProyectos';
import ActaEntregaLogistica from './ActaEntregaLogistica';
import { URL_BASE, obtenerTokenAdmin } from '../api';

// ---------- SUBMÓDULO 6: DIRECTORIO DE CLIENTES (POSTGRESQL REAL) ----------
function DirectorioClientes() {
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const [sectorFiltro, setSectorFiltro] = useState('Todos');
  const [busqueda, setBusqueda] = useState('');

  const [modoEditor, setModoEditor] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [formCliente, setFormCliente] = useState({
    nombre_cliente: '',
    sector: 'Agroalimentaria',
    rfc_cliente: '',
    telefono: '',
    correo: '',
  });

  const cargarClientes = useCallback(async () => {
    setCargando(true);
    try {
      const respuesta = await fetch(`${URL_BASE}/api/clientes`);
      if (!respuesta.ok) throw new Error();
      const datos = await respuesta.json();
      setClientes(Array.isArray(datos) ? datos : []);
      setError('');
    } catch {
      setError('No se pudo cargar el directorio de clientes desde PostgreSQL.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarClientes();
  }, [cargarClientes]);

  const abrirNuevo = () => {
    setModoEditor('nuevo');
    setFormCliente({
      nombre_cliente: '',
      sector: 'Agroalimentaria',
      rfc_cliente: '',
      telefono: '',
      correo: '',
    });
    setError('');
  };

  const abrirEdicion = (cl) => {
    setModoEditor(cl.id_cliente);
    setFormCliente({
      nombre_cliente: cl.nombre_cliente || '',
      sector: cl.sector || 'Otro',
      rfc_cliente: cl.rfc_cliente || '',
      telefono: cl.telefono || '',
      correo: cl.correo || '',
    });
    setError('');
  };

  const guardarCliente = async (evento) => {
    evento.preventDefault();
    if (!formCliente.nombre_cliente.trim()) {
      setError('El nombre del cliente es obligatorio.');
      return;
    }

    setGuardando(true);
    setError('');
    try {
      const esNuevo = modoEditor === 'nuevo';
      const url = esNuevo
        ? `${URL_BASE}/api/clientes`
        : `${URL_BASE}/api/clientes/${modoEditor}`;
      const metodo = esNuevo ? 'POST' : 'PUT';

      const respuesta = await fetch(url, {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre_cliente: formCliente.nombre_cliente.trim(),
          sector: formCliente.sector,
          rfc_cliente: formCliente.rfc_cliente.trim() || null,
          telefono: formCliente.telefono.trim() || null,
          correo: formCliente.correo.trim() || null,
        }),
      });

      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo guardar el cliente.');
      }

      setAviso(esNuevo ? 'Cliente agregado al directorio.' : 'Datos del cliente actualizados.');
      setModoEditor(null);
      await cargarClientes();
    } catch (err) {
      setError(err.message || 'Error al guardar el cliente.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarCliente = async (cl) => {
    if (!window.confirm(`¿Eliminar a "${cl.nombre_cliente}" del directorio?`)) return;
    try {
      const respuesta = await fetch(`${URL_BASE}/api/clientes/${cl.id_cliente}`, {
        method: 'DELETE',
      });
      if (!respuesta.ok) throw new Error(await respuesta.text());
      setAviso(`Cliente "${cl.nombre_cliente}" eliminado.`);
      if (modoEditor === cl.id_cliente) setModoEditor(null);
      await cargarClientes();
    } catch (err) {
      setError('No se pudo eliminar el cliente: ' + err.message);
    }
  };

  const clientesFiltrados = clientes.filter((cl) => {
    const cumpleSector = sectorFiltro === 'Todos' || (cl.sector || 'Otro') === sectorFiltro;
    const termino = busqueda.trim().toLowerCase();
    const cumpleBusqueda =
      !termino ||
      (cl.nombre_cliente || '').toLowerCase().includes(termino) ||
      (cl.rfc_cliente || '').toLowerCase().includes(termino) ||
      (cl.correo || '').toLowerCase().includes(termino);
    return cumpleSector && cumpleBusqueda;
  });

  return (
    <div className="p-3 p-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h3 className="fw-bold mb-1 d-flex align-items-center gap-2">
            <Building2 size={24} className="text-primary" />
            <span>Directorio de Clientes</span>
          </h3>
          <p className="text-secondary small mb-0">
            Catálogo real conectado a PostgreSQL con clasificación por sector industrial y datos fiscales/contacto.
          </p>
        </div>

        <div className="d-flex gap-2">
          <button type="button" onClick={abrirNuevo} className="btn btn-primary btn-sm fw-semibold">
            + Nuevo cliente
          </button>
          <button
            type="button"
            onClick={cargarClientes}
            disabled={cargando}
            className="btn btn-outline-secondary btn-sm"
          >
            Actualizar
          </button>
        </div>
      </div>

      {aviso && (
        <div className="alert alert-success py-2 small d-flex justify-content-between align-items-center">
          <span>{aviso}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setAviso('')} />
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-2 small d-flex align-items-center gap-2">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {modoEditor !== null && (
        <form onSubmit={guardarCliente} className="card shadow-sm border-primary-subtle mb-4">
          <div className="card-body p-3 p-md-4">
            <h6 className="fw-bold text-dark mb-3">
              {modoEditor === 'nuevo' ? 'Registrar Nuevo Cliente' : 'Editar Datos del Cliente'}
            </h6>
            <div className="row g-3">
              <div className="col-md-5">
                <label className="form-label fw-semibold small mb-1">Nombre / Razón social *</label>
                <input
                  type="text"
                  maxLength={150}
                  required
                  className="form-control form-control-sm"
                  value={formCliente.nombre_cliente}
                  onChange={(e) =>
                    setFormCliente((prev) => ({ ...prev, nombre_cliente: e.target.value }))
                  }
                />
              </div>

              <div className="col-md-3">
                <label className="form-label fw-semibold small mb-1">Sector industrial</label>
                <select
                  className="form-select form-select-sm"
                  value={formCliente.sector}
                  onChange={(e) => setFormCliente((prev) => ({ ...prev, sector: e.target.value }))}
                >
                  {SECTORES_LUXMAN.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold small mb-1">RFC</label>
                <input
                  type="text"
                  maxLength={20}
                  className="form-control form-control-sm text-uppercase"
                  placeholder="Opcional"
                  value={formCliente.rfc_cliente}
                  onChange={(e) =>
                    setFormCliente((prev) => ({
                      ...prev,
                      rfc_cliente: e.target.value.toUpperCase(),
                    }))
                  }
                />
              </div>

              <div className="col-md-4">
                <label className="form-label fw-semibold small mb-1">Teléfono</label>
                <input
                  type="text"
                  maxLength={30}
                  className="form-control form-control-sm"
                  placeholder="Opcional"
                  value={formCliente.telefono}
                  onChange={(e) => setFormCliente((prev) => ({ ...prev, telefono: e.target.value }))}
                />
              </div>

              <div className="col-md-5">
                <label className="form-label fw-semibold small mb-1">Correo electrónico</label>
                <input
                  type="email"
                  maxLength={150}
                  className="form-control form-control-sm"
                  placeholder="Opcional"
                  value={formCliente.correo}
                  onChange={(e) => setFormCliente((prev) => ({ ...prev, correo: e.target.value }))}
                />
              </div>

              <div className="col-md-3 d-flex align-items-end gap-2">
                <button
                  type="submit"
                  disabled={guardando}
                  className="btn btn-success btn-sm fw-semibold flex-grow-1"
                >
                  {guardando ? 'Guardando...' : 'Guardar'}
                </button>
                <button
                  type="button"
                  onClick={() => setModoEditor(null)}
                  className="btn btn-outline-secondary btn-sm"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      <div className="row g-3 mb-3">
        <div className="col-md-5">
          <label className="form-label fw-semibold small mb-1">Filtrar por sector</label>
          <select
            className="form-select"
            value={sectorFiltro}
            onChange={(e) => setSectorFiltro(e.target.value)}
          >
            <option value="Todos">Todos los sectores</option>
            {SECTORES_LUXMAN.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>
        </div>

        <div className="col-md-7">
          <label className="form-label fw-semibold small mb-1">Buscar cliente</label>
          <input
            type="text"
            className="form-control"
            placeholder="Buscar por empresa, RFC o correo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
      </div>

      <div className="card shadow-sm">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0 small">
            <thead className="table-dark">
              <tr>
                <th>#</th>
                <th>Cliente / Razón Social</th>
                <th>Sector</th>
                <th>RFC</th>
                <th>Contacto</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando && (
                <tr>
                  <td colSpan="6" className="text-center text-secondary py-4">
                    <Loader2 size={18} className="mb-spinner me-2" />
                    Cargando clientes...
                  </td>
                </tr>
              )}

              {!cargando &&
                clientesFiltrados.map((cl, idx) => (
                  <tr key={cl.id_cliente}>
                    <td>{idx + 1}</td>
                    <td className="fw-semibold text-dark">{cl.nombre_cliente}</td>
                    <td>
                      <span className="badge text-bg-light border text-dark">
                        {cl.sector || 'Otro'}
                      </span>
                    </td>
                    <td className="font-monospace">{cl.rfc_cliente || '—'}</td>
                    <td>
                      {cl.correo && (
                        <a href={`mailto:${cl.correo}`} className="d-block text-break">
                          {cl.correo}
                        </a>
                      )}
                      {cl.telefono && <a href={`tel:${cl.telefono}`}>{cl.telefono}</a>}
                      {!cl.correo && !cl.telefono && <span className="text-secondary">—</span>}
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="d-inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => abrirEdicion(cl)}
                          className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
                        >
                          <Settings2 size={14} />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarCliente(cl)}
                          className="btn btn-outline-danger btn-sm"
                          title="Eliminar cliente"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

              {!cargando && clientesFiltrados.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-center text-secondary py-4">
                    No hay clientes registrados con esos filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------- SUBMÓDULO 4: SOLICITUDES CLIENTES ----------
function obtenerEstadoSolicitud(s) {
  const est = (s.estado_solicitud || '').toUpperCase();
  if (est === 'APROBADA' || est === 'RECHAZADA' || est === 'PENDIENTE') return est;
  return s.atendida ? 'APROBADA' : 'PENDIENTE';
}

function extraerFechaDeseadaIso(mensaje) {
  if (!mensaje) return '';
  const match = mensaje.match(/\((20\d{2}-\d{2}-\d{2})\)/);
  return match ? match[1] : '';
}

function construirBorradorFolio(solicitud, folio) {
  const saludo = solicitud.nombre ? `Estimado(a) ${solicitud.nombre},` : 'Estimado cliente,';
  const equipo = solicitud.tipo_equipo || 'tu equipo en acero inoxidable';
  return (
    `${saludo}\n\n` +
    `Te confirmamos que tu solicitud para "${equipo}" ha sido aprobada e incorporada a nuestra programación en Equipos Inoxidables Luxman.\n\n` +
    `Tu código de folio de seguimiento es: ${folio}\n\n` +
    `Puedes consultar en cualquier momento el avance de fabricación de tu pedido ingresando este folio en la sección "Seguimiento de Pedido" de nuestro portal web: https://luxman.tech\n\n` +
    `Quedamos a tus órdenes para cualquier detalle técnico adicional.`
  );
}

function SolicitudesClientes({ alSesionExpirada }) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [avisoExito, setAvisoExito] = useState(null);
  const [filtro, setFiltro] = useState('pendientes');
  const [idsFijadasEnVista, setIdsFijadasEnVista] = useState([]);

  // Modal Redactar Correo SMTP
  const [modalCorreo, setModalCorreo] = useState(null);
  const [enviandoCorreo, setEnviandoCorreo] = useState(false);
  const [errorModalCorreo, setErrorModalCorreo] = useState('');

  // Modal Aprobar Solicitud (crea proyecto en Ventas y Proyectos + genera Folio LUX-YYYY-XXX)
  const [modalAprobar, setModalAprobar] = useState(null);
  const [procesandoAprobacion, setProcesandoAprobacion] = useState(false);
  const [errorModalAprobar, setErrorModalAprobar] = useState('');

  // Modal Confirmación Rechazar Solicitud
  const [solicitudARechazar, setSolicitudARechazar] = useState(null);
  const [procesandoRechazo, setProcesandoRechazo] = useState(false);

  const cabeceras = () => ({
    'Content-Type': 'application/json',
    'X-Admin-Token': obtenerTokenAdmin(),
  });

  const cargar = useCallback(async () => {
    try {
      const respuesta = await fetch(`${URL_BASE}/api/solicitudes`, { headers: cabeceras() });
      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }
      if (!respuesta.ok) throw new Error();
      const datos = await respuesta.json();
      setSolicitudes(Array.isArray(datos) ? datos : []);
      setError('');
    } catch {
      setError('No se pudieron cargar las solicitudes. Verifica la conexión con el servidor.');
    } finally {
      setCargando(false);
    }
  }, [alSesionExpirada]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const abrirModalRedactarCorreo = (solicitud, opciones = {}) => {
    const folio = opciones.folio || solicitud.folio_proyecto || '';
    const conFolio = Boolean(opciones.precargarFolio && folio);
    const esMotivoRechazo = Boolean(opciones.motivoRechazo);

    let asuntoInicial = 'Seguimiento a tu cotización — Equipos Inoxidables Luxman';
    let cuerpoInicial = '';

    if (conFolio) {
      asuntoInicial = `Seguimiento a tu pedido ${folio} — Equipos Inoxidables Luxman`;
      cuerpoInicial = construirBorradorFolio(solicitud, folio);
    } else if (esMotivoRechazo) {
      asuntoInicial = 'Respuesta a tu solicitud de cotización — Equipos Inoxidables Luxman';
      cuerpoInicial = solicitud.nombre ? `Estimado(a) ${solicitud.nombre},\n\n` : '';
    }

    setErrorModalCorreo('');
    setModalCorreo({
      solicitud,
      asunto: asuntoInicial,
      cuerpo: cuerpoInicial,
    });
  };

  const enviarCorreoSmtp = async (evento) => {
    evento.preventDefault();
    if (!modalCorreo) return;

    if (!modalCorreo.asunto.trim()) {
      setErrorModalCorreo('Ingresa el asunto del correo.');
      return;
    }
    if (!modalCorreo.cuerpo.trim()) {
      setErrorModalCorreo('Escribe el cuerpo del mensaje para el cliente.');
      return;
    }

    setEnviandoCorreo(true);
    setErrorModalCorreo('');
    try {
      const respuesta = await fetch(
        `${URL_BASE}/api/solicitudes/${modalCorreo.solicitud.id_solicitud}/enviar-correo`,
        {
          method: 'POST',
          headers: cabeceras(),
          body: JSON.stringify({
            asunto: modalCorreo.asunto.trim(),
            cuerpo: modalCorreo.cuerpo.trim(),
          }),
        }
      );

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        const txt = await respuesta.text();
        throw new Error(txt || 'No se pudo enviar el correo por SMTP.');
      }

      const dest = modalCorreo.solicitud.correo;
      setModalCorreo(null);
      setAvisoExito({
        texto: `Correo enviado correctamente a ${dest} con tu firma institucional.`,
        solicitud: null,
      });
    } catch (err) {
      setErrorModalCorreo(err.message || 'Error al enviar el correo.');
    } finally {
      setEnviandoCorreo(false);
    }
  };

  const abrirModalAprobacion = (solicitud) => {
    const clienteNombre = (solicitud.empresa || '').trim() || solicitud.nombre.trim();
    const nombreSugerido = solicitud.tipo_equipo
      ? `${solicitud.tipo_equipo} — ${clienteNombre}`
      : `Proyecto en acero inoxidable — ${clienteNombre}`;

    setErrorModalAprobar('');
    setModalAprobar({
      solicitud,
      nombre_proyecto: nombreSugerido.slice(0, 200),
      monto_cotizado: '',
      porcentaje_anticipo: '50',
      fecha_compromiso_entrega: extraerFechaDeseadaIso(solicitud.mensaje),
    });
  };

  const confirmarAprobacionSolicitud = async (evento) => {
    evento.preventDefault();
    if (!modalAprobar) return;

    const sol = modalAprobar.solicitud;
    const montoLimpio = modalAprobar.monto_cotizado.toString().trim();
    const montoNum = montoLimpio === '' ? 0 : parseFloat(montoLimpio);
    if (isNaN(montoNum) || montoNum < 0) {
      setErrorModalAprobar('Ingresa un monto cotizado válido (0 o mayor).');
      return;
    }

    const pctNum = parseFloat(modalAprobar.porcentaje_anticipo);
    if (isNaN(pctNum) || pctNum < 0 || pctNum > 100) {
      setErrorModalAprobar('El porcentaje de anticipo debe estar entre 0% y 100%.');
      return;
    }

    setProcesandoAprobacion(true);
    setErrorModalAprobar('');
    try {
      const respuesta = await fetch(
        `${URL_BASE}/api/solicitudes/${sol.id_solicitud}/aprobar`,
        {
          method: 'POST',
          headers: cabeceras(),
          body: JSON.stringify({
            nombre_proyecto: modalAprobar.nombre_proyecto.trim(),
            monto_cotizado: Number(montoNum.toFixed(2)),
            porcentaje_anticipo: pctNum,
            fecha_compromiso_entrega: modalAprobar.fecha_compromiso_entrega || null,
          }),
        }
      );

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        const txt = await respuesta.text();
        throw new Error(txt || 'No se pudo aprobar la solicitud.');
      }

      const data = await respuesta.json();
      const solicitudActualizada = data.solicitud;
      const folioAsignado =
        solicitudActualizada?.folio ||
        solicitudActualizada?.folio_proyecto ||
        data.proyecto?.codigo_folio ||
        '';

      setSolicitudes((prev) =>
        prev.map((item) =>
          item.id_solicitud === sol.id_solicitud ? solicitudActualizada : item
        )
      );
      setIdsFijadasEnVista((prev) =>
        prev.includes(sol.id_solicitud) ? prev : [...prev, sol.id_solicitud]
      );
      setModalAprobar(null);
      setAvisoExito({
        texto: `Solicitud aprobada y registrada en Ventas y Proyectos con el folio ${folioAsignado}.`,
        solicitud: solicitudActualizada,
        folio: folioAsignado,
      });
    } catch (err) {
      setErrorModalAprobar(err.message || 'Error al aprobar la solicitud.');
    } finally {
      setProcesandoAprobacion(false);
    }
  };

  const confirmarRechazoSolicitud = async (abrirCorreoDespues = false) => {
    if (!solicitudARechazar) return;
    const objetivo = solicitudARechazar;
    setProcesandoRechazo(true);
    setError('');

    try {
      const respuesta = await fetch(
        `${URL_BASE}/api/solicitudes/${objetivo.id_solicitud}/rechazar`,
        {
          method: 'PATCH',
          headers: cabeceras(),
        }
      );

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        const txt = await respuesta.text();
        throw new Error(txt || 'No se pudo rechazar la solicitud.');
      }

      const actualizada = await respuesta.json();
      setSolicitudes((prev) =>
        prev.map((item) =>
          item.id_solicitud === objetivo.id_solicitud ? actualizada : item
        )
      );
      setIdsFijadasEnVista((prev) =>
        prev.includes(objetivo.id_solicitud) ? prev : [...prev, objetivo.id_solicitud]
      );
      setSolicitudARechazar(null);

      if (abrirCorreoDespues) {
        abrirModalRedactarCorreo(actualizada, { motivoRechazo: true });
      } else {
        setAvisoExito({
          texto: `La solicitud de ${objetivo.nombre} fue marcada como Rechazada.`,
          solicitud: actualizada,
          esRechazo: true,
        });
      }
    } catch (err) {
      setError(err.message || 'No se pudo rechazar la solicitud.');
    } finally {
      setProcesandoRechazo(false);
    }
  };

  const conteoPendientes = solicitudes.filter(
    (s) => obtenerEstadoSolicitud(s) === 'PENDIENTE'
  ).length;
  const conteoAprobadas = solicitudes.filter(
    (s) => obtenerEstadoSolicitud(s) === 'APROBADA'
  ).length;
  const conteoRechazadas = solicitudes.filter(
    (s) => obtenerEstadoSolicitud(s) === 'RECHAZADA'
  ).length;

  const visibles = solicitudes.filter((s) => {
    if (idsFijadasEnVista.includes(s.id_solicitud)) return true;
    const est = obtenerEstadoSolicitud(s);
    if (filtro === 'pendientes') return est === 'PENDIENTE';
    if (filtro === 'aprobadas') return est === 'APROBADA';
    if (filtro === 'rechazadas') return est === 'RECHAZADA';
    return true;
  });

  const cambiarFiltro = (nuevoFiltro) => {
    setFiltro(nuevoFiltro);
    setIdsFijadasEnVista([]);
  };

  return (
    <div className="p-3 p-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h3 className="fw-bold mb-1">Solicitudes Clientes</h3>
          <p className="text-secondary mb-0">
            Prospectos reales recibidos desde la landing page.{' '}
            <strong>{conteoPendientes}</strong> pendiente{conteoPendientes === 1 ? '' : 's'}.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={() => {
            setCargando(true);
            setIdsFijadasEnVista([]);
            cargar();
          }}
        >
          Actualizar
        </button>
      </div>

      {/* Filtros superiores del historial completo */}
      <div className="btn-group mb-3 flex-wrap" role="group" aria-label="Filtro de solicitudes">
        {[
          ['pendientes', `Pendientes (${conteoPendientes})`],
          ['aprobadas', `Aprobadas (${conteoAprobadas})`],
          ['rechazadas', `Rechazadas (${conteoRechazadas})`],
          ['todas', `Todas (${solicitudes.length})`],
        ].map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            className={`btn btn-sm ${filtro === valor ? 'btn-dark' : 'btn-outline-dark'}`}
            onClick={() => cambiarFiltro(valor)}
          >
            {texto}
          </button>
        ))}
      </div>

      {avisoExito && (
        <div className="alert alert-success py-2 px-3 small d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="d-flex align-items-center gap-2">
            <CheckCircle2 size={17} className="flex-shrink-0" />
            <span>{avisoExito.texto}</span>
          </div>
          <div className="d-flex align-items-center gap-2">
            {avisoExito.solicitud && avisoExito.folio && (
              <button
                type="button"
                onClick={() =>
                  abrirModalRedactarCorreo(avisoExito.solicitud, {
                    precargarFolio: true,
                    folio: avisoExito.folio,
                  })
                }
                className="btn btn-dark btn-sm fw-semibold d-inline-flex align-items-center gap-1"
              >
                <Mail size={14} />
                <span>Redactar correo con folio {avisoExito.folio}</span>
              </button>
            )}
            {avisoExito.solicitud && avisoExito.esRechazo && (
              <button
                type="button"
                onClick={() =>
                  abrirModalRedactarCorreo(avisoExito.solicitud, {
                    motivoRechazo: true,
                  })
                }
                className="btn btn-outline-dark btn-sm fw-semibold d-inline-flex align-items-center gap-1"
              >
                <Mail size={14} />
                <span>Explicar motivo por correo</span>
              </button>
            )}
            <button
              type="button"
              className="btn-close btn-sm"
              onClick={() => setAvisoExito(null)}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-2 small d-flex align-items-center gap-2">
          <AlertTriangle size={16} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="card shadow-sm">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0 small">
            <thead className="table-dark">
              <tr>
                <th>Folio</th>
                <th>Fecha</th>
                <th>Nombre</th>
                <th>Empresa</th>
                <th>Contacto</th>
                <th>Equipo</th>
                <th style={{ minWidth: '210px' }}>Mensaje</th>
                <th>Estado</th>
                <th className="text-end">Flujo Comercial</th>
              </tr>
            </thead>
            <tbody>
              {cargando && (
                <tr>
                  <td colSpan="9" className="text-center text-secondary py-4">
                    Cargando solicitudes...
                  </td>
                </tr>
              )}
              {!cargando &&
                visibles.map((s) => {
                  const estado = obtenerEstadoSolicitud(s);
                  const folioFila = s.folio || s.folio_proyecto || '';
                  return (
                    <tr key={s.id_solicitud}>
                      <td className="text-nowrap">
                        {folioFila ? (
                          <span className="badge text-bg-dark font-monospace">{folioFila}</span>
                        ) : (
                          <span className="text-secondary">#{s.id_solicitud}</span>
                        )}
                      </td>
                      <td className="text-nowrap">
                        {new Date(
                          s.fecha_creacion?.endsWith('Z')
                            ? s.fecha_creacion
                            : `${s.fecha_creacion}Z`
                        ).toLocaleString('es-MX', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="fw-semibold text-dark">{s.nombre}</td>
                      <td>{s.empresa || <span className="text-secondary">—</span>}</td>
                      <td>
                        <a href={`mailto:${s.correo}`} className="d-block text-break">
                          {s.correo}
                        </a>
                        <a href={`tel:${s.telefono}`}>{s.telefono}</a>
                      </td>
                      <td>
                        <div>{s.tipo_equipo || <span className="text-secondary">—</span>}</div>
                        {s.sector && (
                          <span className="badge text-bg-light border text-secondary mt-1">
                            {s.sector}
                          </span>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'pre-wrap', maxWidth: '280px' }}>
                        {s.mensaje || <span className="text-secondary">—</span>}
                      </td>
                      <td className="text-nowrap">
                        {estado === 'APROBADA' && (
                          <span className="badge text-bg-success">Aprobada</span>
                        )}
                        {estado === 'RECHAZADA' && (
                          <span className="badge text-bg-danger">Rechazada</span>
                        )}
                        {estado === 'PENDIENTE' && (
                          <span className="badge text-bg-warning text-dark">Pendiente</span>
                        )}
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              abrirModalRedactarCorreo(s, {
                                precargarFolio: estado === 'APROBADA' && Boolean(folioFila),
                                folio: folioFila,
                                motivoRechazo: estado === 'RECHAZADA',
                              })
                            }
                            className="btn btn-outline-primary btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                          >
                            <Mail size={14} />
                            <span>
                              {estado === 'APROBADA' && folioFila
                                ? 'Redactar correo (Folio)'
                                : 'Redactar correo'}
                            </span>
                          </button>

                          {estado !== 'APROBADA' && (
                            <button
                              type="button"
                              onClick={() => abrirModalAprobacion(s)}
                              className="btn btn-success btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                            >
                              <CheckCircle2 size={14} />
                              <span>Aprobar</span>
                            </button>
                          )}

                          {estado === 'PENDIENTE' && (
                            <button
                              type="button"
                              onClick={() => setSolicitudARechazar(s)}
                              className="btn btn-outline-danger btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                            >
                              <AlertCircle size={14} />
                              <span>Rechazar</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              {!cargando && visibles.length === 0 && (
                <tr>
                  <td colSpan="9" className="text-center text-secondary py-4">
                    No hay solicitudes registradas en este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ===== MODAL 1: REDACTAR CORREO PROFESIONAL SMTP CON FIRMA AUTOMÁTICA ===== */}
      {modalCorreo && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.58)' }}
        >
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <form onSubmit={enviarCorreoSmtp} className="modal-content border-0 shadow-lg">
              <div className="modal-header bg-dark text-white">
                <div>
                  <h5 className="modal-title fw-bold mb-0 d-flex align-items-center gap-2">
                    <Mail size={18} />
                    <span>Redactar Correo al Cliente</span>
                  </h5>
                  <small className="text-white-50">
                    Envío directo mediante SMTP oficial de Equipos Inoxidables Luxman
                  </small>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  disabled={enviandoCorreo}
                  onClick={() => setModalCorreo(null)}
                />
              </div>

              <div className="modal-body p-4">
                <div className="mb-3">
                  <label className="form-label fw-semibold small text-secondary mb-1">
                    Para (destinatario)
                  </label>
                  <input
                    type="text"
                    readOnly
                    className="form-control form-control-sm bg-light fw-semibold"
                    value={`${modalCorreo.solicitud.nombre}${
                      modalCorreo.solicitud.empresa ? ` (${modalCorreo.solicitud.empresa})` : ''
                    } <${modalCorreo.solicitud.correo}>`}
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold small text-dark mb-1">
                    Asunto <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    className="form-control"
                    value={modalCorreo.asunto}
                    onChange={(e) =>
                      setModalCorreo((prev) => ({ ...prev, asunto: e.target.value }))
                    }
                    placeholder="Seguimiento a tu cotización — Equipos Inoxidables Luxman"
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold small text-dark mb-1">
                    Mensaje para el cliente <span className="text-danger">*</span>
                  </label>
                  <textarea
                    rows={6}
                    required
                    maxLength={8000}
                    className="form-control"
                    placeholder="Escribe aquí únicamente el cuerpo del mensaje para el cliente..."
                    value={modalCorreo.cuerpo}
                    onChange={(e) =>
                      setModalCorreo((prev) => ({ ...prev, cuerpo: e.target.value }))
                    }
                  />
                </div>

                <div className="p-3 rounded-3 bg-light border small">
                  <div className="text-uppercase fw-bold text-secondary mb-1" style={{ fontSize: '0.7rem', letterSpacing: '0.05em' }}>
                    Firma institucional automática (se agrega al final del correo)
                  </div>
                  <div className="text-dark" style={{ lineHeight: 1.55 }}>
                    <div>Atte:</div>
                    <div className="fw-bold">Ing. Raúl Romero Juárez</div>
                    <div>Equipos Inoxidables Luxman</div>
                    <div className="text-primary fw-semibold">WhatsApp: +52 1 55 3027 9919</div>
                  </div>
                </div>

                {errorModalCorreo && (
                  <div className="alert alert-danger py-2 small mt-3 mb-0 d-flex align-items-center gap-2">
                    <AlertTriangle size={16} className="flex-shrink-0" />
                    <span>{errorModalCorreo}</span>
                  </div>
                )}
              </div>

              <div className="modal-footer bg-light">
                <button
                  type="button"
                  disabled={enviandoCorreo}
                  onClick={() => setModalCorreo(null)}
                  className="btn btn-outline-secondary btn-sm px-3"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={enviandoCorreo}
                  className="btn btn-primary btn-sm px-4 fw-semibold d-inline-flex align-items-center gap-2"
                >
                  {enviandoCorreo ? (
                    <>
                      <Loader2 size={15} className="mb-spinner" />
                      <span>Enviando correo...</span>
                    </>
                  ) : (
                    <>
                      <Send size={14} />
                      <span>Enviar correo</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== MODAL 2: APROBAR SOLICITUD Y GENERAR FOLIO DE SEGUIMIENTO ===== */}
      {modalAprobar && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.58)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <form
              onSubmit={confirmarAprobacionSolicitud}
              className="modal-content border-0 shadow-lg"
            >
              <div className="modal-header bg-success text-white">
                <div>
                  <h5 className="modal-title fw-bold mb-0 d-flex align-items-center gap-2">
                    <CheckCircle2 size={18} />
                    <span>Aprobar Solicitud Comercial</span>
                  </h5>
                  <small className="text-white-50">
                    Conserva su folio único en Ventas y Proyectos e inicia la etapa 1 de fabricación
                  </small>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  disabled={procesandoAprobacion}
                  onClick={() => setModalAprobar(null)}
                />
              </div>

              <div className="modal-body p-4 small">
                <div className="p-2 px-3 rounded bg-light border mb-3">
                  {(modalAprobar.solicitud.folio || modalAprobar.solicitud.folio_proyecto) && (
                    <div className="mb-1">
                      <strong>Folio único a conservar:</strong>{' '}
                      <span className="badge text-bg-dark font-monospace">
                        {modalAprobar.solicitud.folio || modalAprobar.solicitud.folio_proyecto}
                      </span>
                    </div>
                  )}
                  <div>
                    <strong>Cliente:</strong>{' '}
                    {modalAprobar.solicitud.empresa || modalAprobar.solicitud.nombre}
                  </div>
                  <div className="text-secondary">
                    <strong>Contacto:</strong> {modalAprobar.solicitud.correo} ·{' '}
                    {modalAprobar.solicitud.telefono}
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold text-dark mb-1">
                    Nombre del proyecto <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    className="form-control form-control-sm"
                    value={modalAprobar.nombre_proyecto}
                    onChange={(e) =>
                      setModalAprobar((prev) => ({
                        ...prev,
                        nombre_proyecto: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-sm-7">
                    <label className="form-label fw-semibold text-dark mb-1">
                      Monto cotizado sin IVA (MXN)
                    </label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text">$</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Opcional (ej. 135000)"
                        className="form-control"
                        value={modalAprobar.monto_cotizado}
                        onChange={(e) =>
                          setModalAprobar((prev) => ({
                            ...prev,
                            monto_cotizado: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="col-sm-5">
                    <label className="form-label fw-semibold text-dark mb-1">
                      Anticipo (%)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="100"
                      className="form-control form-control-sm"
                      value={modalAprobar.porcentaje_anticipo}
                      onChange={(e) =>
                        setModalAprobar((prev) => ({
                          ...prev,
                          porcentaje_anticipo: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="mb-1">
                  <label className="form-label fw-semibold text-dark mb-1">
                    Fecha compromiso de entrega{' '}
                    <span className="text-secondary fw-normal">(opcional)</span>
                  </label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={modalAprobar.fecha_compromiso_entrega}
                    onChange={(e) =>
                      setModalAprobar((prev) => ({
                        ...prev,
                        fecha_compromiso_entrega: e.target.value,
                      }))
                    }
                  />
                </div>

                {errorModalAprobar && (
                  <div className="alert alert-danger py-2 small mt-3 mb-0 d-flex align-items-center gap-2">
                    <AlertTriangle size={15} className="flex-shrink-0" />
                    <span>{errorModalAprobar}</span>
                  </div>
                )}
              </div>

              <div className="modal-footer bg-light">
                <button
                  type="button"
                  disabled={procesandoAprobacion}
                  onClick={() => setModalAprobar(null)}
                  className="btn btn-outline-secondary btn-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={procesandoAprobacion}
                  className="btn btn-success btn-sm px-3 fw-semibold d-inline-flex align-items-center gap-2"
                >
                  {procesandoAprobacion ? (
                    <>
                      <Loader2 size={15} className="mb-spinner" />
                      <span>Aprobando solicitud...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Confirmar Aprobación</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== MODAL 3: CONFIRMACIÓN PARA RECHAZAR SOLICITUD ===== */}
      {solicitudARechazar && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.58)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg">
              <div className="modal-header bg-danger text-white">
                <h5 className="modal-title fw-bold mb-0 d-flex align-items-center gap-2">
                  <AlertCircle size={18} />
                  <span>Confirmar Rechazo de Solicitud</span>
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  disabled={procesandoRechazo}
                  onClick={() => setSolicitudARechazar(null)}
                />
              </div>

              <div className="modal-body p-4 small">
                <p className="mb-2 text-dark">
                  ¿Confirmas marcar como <strong>Rechazada</strong> la solicitud de{' '}
                  <strong>{solicitudARechazar.nombre}</strong>
                  {solicitudARechazar.empresa ? ` (${solicitudARechazar.empresa})` : ''}?
                </p>
                <p className="text-secondary mb-0">
                  También puedes abrir enseguida el redactor de correo para explicarle el motivo al cliente.
                </p>
              </div>

              <div className="modal-footer bg-light d-flex flex-wrap justify-content-end gap-2">
                <button
                  type="button"
                  disabled={procesandoRechazo}
                  onClick={() => setSolicitudARechazar(null)}
                  className="btn btn-outline-secondary btn-sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={procesandoRechazo}
                  onClick={() => confirmarRechazoSolicitud(false)}
                  className="btn btn-danger btn-sm fw-semibold"
                >
                  {procesandoRechazo ? 'Procesando...' : 'Solo rechazar'}
                </button>
                <button
                  type="button"
                  disabled={procesandoRechazo}
                  onClick={() => confirmarRechazoSolicitud(true)}
                  className="btn btn-dark btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                >
                  <Mail size={14} />
                  <span>Rechazar y redactar correo</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- CONTENEDOR PRINCIPAL DEL PANEL DEL ING. RAÚL ----------
function PanelRaul({ alCerrarSesion }) {
  // Pestaña activa por defecto al iniciar sesión: Dashboard Ejecutivo ('dashboard')
  const [submoduloActual, setSubmoduloActual] = useState('dashboard');
  const [borradorProyecto, setBorradorProyecto] = useState(null);
  const [menuAbierto, setMenuAbierto] = useState(false);

  const opcionesMenu = [
    { id: 'dashboard', texto: 'Dashboard Ejecutivo' },
    { id: 'cotizador', texto: 'Calculadora Técnica' },
    { id: 'memebretes', texto: 'Generador de Membretes' },
    { id: 'solicitudes', texto: 'Solicitudes Clientes' },
    { id: 'ventas', texto: 'Ventas y Proyectos' },
    { id: 'crm', texto: 'Directorio de Clientes' },
    { id: 'acta', texto: 'Acta de Entrega Logística' },
  ];

  const moduloActivoObj =
    opcionesMenu.find((op) => op.id === submoduloActual) || opcionesMenu[0];

  const cambiarSubmodulo = useCallback((idDestino) => {
    setSubmoduloActual(idDestino);
    setMenuAbierto(false);
  }, []);

  // Cierra el drawer con tecla Escape y bloquea el scroll del fondo mientras está abierto en móvil/tableta
  useEffect(() => {
    if (!menuAbierto) {
      document.body.style.removeProperty('overflow');
      return;
    }

    document.body.style.overflow = 'hidden';
    const manejarTecla = (e) => {
      if (e.key === 'Escape') setMenuAbierto(false);
    };
    window.addEventListener('keydown', manejarTecla);
    return () => {
      document.body.style.removeProperty('overflow');
      window.removeEventListener('keydown', manejarTecla);
    };
  }, [menuAbierto]);

  return (
    <div className="luxman-erp-layout">
      {/* ===== BARRA SUPERIOR MÓVIL / TABLETA (< 1024px) ===== */}
      <header className="luxman-erp-topbar">
        <div className="luxman-topbar-izq">
          <button
            type="button"
            className="luxman-btn-hamburguesa"
            onClick={() => setMenuAbierto((abierto) => !abierto)}
            aria-label="Abrir menú de navegación"
            aria-expanded={menuAbierto}
          >
            ☰
          </button>
          <span className="luxman-topbar-modulo">{moduloActivoObj.texto}</span>
        </div>
        <span className="luxman-topbar-marca">LUXMAN ERP</span>
      </header>

      {/* ===== FONDO SEMITRANSPARENTE PARA CERRAR DRAWER AL TOCAR FUERA ===== */}
      <div
        className={`luxman-erp-backdrop ${menuAbierto ? 'visible' : ''}`}
        onClick={() => setMenuAbierto(false)}
        aria-hidden="true"
      />

      {/* ===== SIDEBAR FIJO EN ESCRITORIO / DRAWER EN MÓVIL Y TABLETA ===== */}
      <aside
        className={`luxman-erp-sidebar bg-dark text-white d-flex flex-column p-3 ${
          menuAbierto ? 'abierto' : ''
        }`}
      >
        <div className="d-flex justify-content-between align-items-start mb-4">
          <div>
            <h5 className="fw-bold mb-0">LUXMAN ERP</h5>
            <small className="text-secondary">Bienvenido Ing. Raúl</small>
          </div>
          <button
            type="button"
            className="luxman-drawer-cerrar"
            onClick={() => setMenuAbierto(false)}
            aria-label="Cerrar menú"
          >
            ✕
          </button>
        </div>

        <ul className="nav nav-pills flex-column gap-1 mb-4">
          {opcionesMenu.map((opcion) => (
            <li className="nav-item" key={opcion.id}>
              <button
                type="button"
                onClick={() => cambiarSubmodulo(opcion.id)}
                className={`nav-link w-100 text-start ${
                  submoduloActual === opcion.id ? 'active' : 'text-white'
                }`}
              >
                {opcion.texto}
              </button>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => {
            setMenuAbierto(false);
            alCerrarSesion();
          }}
          className="btn btn-outline-light btn-sm mt-auto"
        >
          Cerrar sesión
        </button>
      </aside>

      {/* ===== CONTENIDO PRINCIPAL ===== */}
      <main className="luxman-erp-main bg-light">
        <motion.div
          key={submoduloActual}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          {submoduloActual === 'dashboard' && (
            <DashboardEjecutivo alCambiarSubmodulo={cambiarSubmodulo} />
          )}
          {submoduloActual === 'cotizador' && <FormularioCotizacion />}
          {submoduloActual === 'memebretes' && <ChatMemebretes />}
          {submoduloActual === 'solicitudes' && (
            <SolicitudesClientes alSesionExpirada={alCerrarSesion} />
          )}
          {submoduloActual === 'ventas' && (
            <VentasProyectos
              borradorInicial={borradorProyecto}
              alConsumirBorrador={() => setBorradorProyecto(null)}
            />
          )}
          {submoduloActual === 'crm' && <DirectorioClientes />}
          {submoduloActual === 'acta' && (
            <ActaEntregaLogistica alIrAVentas={() => cambiarSubmodulo('ventas')} />
          )}
        </motion.div>
      </main>
    </div>
  );
}

export default PanelRaul;
