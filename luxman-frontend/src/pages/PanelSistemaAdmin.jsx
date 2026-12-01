import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Images,
  ShieldCheck,
  ScrollText,
  Activity,
  Upload,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Download,
  Database,
  Mail,
  Lock,
  FileCheck2,
  RotateCcw,
  Eye,
  FileDown,
} from 'lucide-react';
import { URL_BASE, obtenerTokenSistemaAdmin } from '../services/api';
import './PanelSistemaAdmin.css';

const SECTORES_OFICIALES = [
  'Agroalimentaria',
  'Farmacéutica',
  'Cosmética',
  'Química',
];

const CATEGORIAS_SHOWCASE = [
  'Marmitas Industriales',
  'Reactores Químicos',
  'Mezcladoras de Doble Listón',
  'Tanques de Proceso y Almacén',
  'Tanques Enchaquetados',
  'Agitadores Industriales',
];

const CATEGORIA_DEFECTO_POR_SECTOR = {
  Agroalimentaria: 'Marmitas Industriales',
  Farmacéutica: 'Tanques de Proceso y Almacén',
  Cosmética: 'Tanques Enchaquetados',
  Química: 'Reactores Químicos',
};

function formatearFechaHora(iso) {
  if (!iso) return '—';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '—';
  return fecha.toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function etiquetaAccionBitacora(accion) {
  switch ((accion || '').toUpperCase()) {
    case 'INICIO_SESION':
      return { texto: 'Inicio de sesión', clase: 'text-bg-primary' };
    case 'CAMBIO_PIN':
      return { texto: 'Cambio de PIN', clase: 'text-bg-warning' };
    case 'SUBIDA_IMAGEN':
      return { texto: 'Subida de imagen', clase: 'text-bg-success' };
    case 'REEMPLAZO_IMAGEN':
      return { texto: 'Reemplazo de imagen', clase: 'text-bg-info' };
    case 'ELIMINACION_IMAGEN':
      return { texto: 'Eliminación de imagen', clase: 'text-bg-danger' };
    case 'APROBACION_SOLICITUD':
      return { texto: 'Solicitud aprobada', clase: 'text-bg-success' };
    case 'ENVIO_COTIZACION':
      return { texto: 'Cotización enviada', clase: 'text-bg-primary' };
    case 'ACTA_ENTREGA':
      return { texto: 'Acta de entrega', clase: 'text-bg-success' };
    case 'PAPELERA_ACTA':
      return { texto: 'Acta en papelera', clase: 'text-bg-warning' };
    case 'RESTAURACION_ACTA':
      return { texto: 'Acta restaurada', clase: 'text-bg-info' };
    case 'ELIMINACION_ACTA':
      return { texto: 'Acta eliminada', clase: 'text-bg-danger' };
    case 'RECHAZO_SOLICITUD':
      return { texto: 'Solicitud rechazada', clase: 'text-bg-secondary' };
    case 'DESCARGA_RESPALDO':
      return { texto: 'Descarga de respaldo', clase: 'text-bg-dark' };
    default:
      return { texto: accion || 'Evento', clase: 'text-bg-secondary' };
  }
}

// ============================================================================
// MÓDULO 1: CATÁLOGO VISUAL POR SECTOR (SIN MOSTRAR NOMBRES DE ARCHIVO NUNCA)
// ============================================================================
function ModuloCatalogoSectores({ alSesionExpirada }) {
  const [imagenes, setImagenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState(null);
  const [subiendoSector, setSubiendoSector] = useState('');
  const [sectorFiltro, setSectorFiltro] = useState('Todos');
  const [categoriaPorSector, setCategoriaPorSector] = useState(CATEGORIA_DEFECTO_POR_SECTOR);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');

  // Confirmación limpia de eliminación y vista ampliada (sin nombres de archivo)
  const [imagenAEliminar, setImagenAEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [imagenAmpliada, setImagenAmpliada] = useState(null);

  // Inputs de archivo ocultos para que el navegador jamás muestre nombres como "foto.png" o "1.jpg"
  const inputSubidaRef = useRef(null);
  const inputReemplazoRef = useRef(null);
  const sectorPendienteSubidaRef = useRef('');
  const idPendienteReemplazoRef = useRef(null);

  const cargarCatalogo = useCallback(async () => {
    setCargando(true);
    try {
      const respuesta = await fetch(`${URL_BASE}/api/admin/catalogo`, {
        headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
      });
      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }
      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo cargar el catálogo.');
      }
      const datos = await respuesta.json();
      setImagenes(Array.isArray(datos) ? datos : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Error al consultar el catálogo de imágenes.');
    } finally {
      setCargando(false);
    }
  }, [alSesionExpirada]);

  useEffect(() => {
    cargarCatalogo();
  }, [cargarCatalogo]);

  const iniciarSubidaSector = (sector) => {
    setAviso('');
    setError('');
    sectorPendienteSubidaRef.current = sector;
    if (inputSubidaRef.current) {
      inputSubidaRef.current.value = '';
      inputSubidaRef.current.click();
    }
  };

  const manejarArchivoNuevo = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    const sectorDestino = sectorPendienteSubidaRef.current;
    if (!archivo || !sectorDestino) return;

    setSubiendoSector(sectorDestino);
    setError('');
    setAviso('');

    try {
      const formData = new FormData();
      formData.append('sector', sectorDestino);
      formData.append(
        'categoria_equipo',
        categoriaPorSector[sectorDestino] || CATEGORIA_DEFECTO_POR_SECTOR[sectorDestino]
      );
      formData.append('imagen', archivo);

      const respuesta = await fetch(`${URL_BASE}/api/admin/catalogo`, {
        method: 'POST',
        headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
        body: formData,
      });

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }
      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo subir la nueva imagen.');
      }

      const nueva = await respuesta.json();
      setImagenes((prev) => [...prev, nueva]);
      setAviso(`Nueva fotografía publicada correctamente en el sector ${sectorDestino}.`);
    } catch (err) {
      setError(err.message || 'Error al subir la fotografía.');
    } finally {
      setSubiendoSector('');
    }
  };

  const iniciarReemplazo = (idImagen) => {
    setAviso('');
    setError('');
    idPendienteReemplazoRef.current = idImagen;
    if (inputReemplazoRef.current) {
      inputReemplazoRef.current.value = '';
      inputReemplazoRef.current.click();
    }
  };

  const manejarArchivoReemplazo = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    const idObjetivo = idPendienteReemplazoRef.current;
    if (!archivo || !idObjetivo) return;

    setProcesandoId(idObjetivo);
    setError('');
    setAviso('');

    try {
      const formData = new FormData();
      formData.append('imagen', archivo);

      const respuesta = await fetch(`${URL_BASE}/api/admin/catalogo/${idObjetivo}`, {
        method: 'PUT',
        headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
        body: formData,
      });

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }
      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo reemplazar la imagen.');
      }

      const actualizada = await respuesta.json();
      setImagenes((prev) =>
        prev.map((img) => (img.id_imagen === idObjetivo ? actualizada : img))
      );
      setAviso(`Fotografía actualizada correctamente en el sector ${actualizada.sector}.`);
    } catch (err) {
      setError(err.message || 'Error al reemplazar la fotografía.');
    } finally {
      setProcesandoId(null);
    }
  };

  const confirmarEliminacion = async () => {
    if (!imagenAEliminar) return;
    setEliminando(true);
    setError('');
    setAviso('');

    try {
      const respuesta = await fetch(
        `${URL_BASE}/api/admin/catalogo/${imagenAEliminar.id_imagen}`,
        {
          method: 'DELETE',
          headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
        }
      );

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }
      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo eliminar la imagen.');
      }

      const sectorEliminado = imagenAEliminar.sector;
      const idEliminado = imagenAEliminar.id_imagen;
      setImagenes((prev) => prev.filter((img) => img.id_imagen !== idEliminado));
      setImagenAEliminar(null);
      setAviso(`Fotografía eliminada del sector ${sectorEliminado}.`);
    } catch (err) {
      setError(err.message || 'Error al eliminar la fotografía.');
    } finally {
      setEliminando(false);
    }
  };

  const sectoresMostrados =
    sectorFiltro === 'Todos'
      ? SECTORES_OFICIALES
      : SECTORES_OFICIALES.filter((s) => s === sectorFiltro);

  return (
    <div className="p-3 p-md-4">
      {/* Inputs ocultos: nunca exponen nombres de archivo en pantalla */}
      <input
        ref={inputSubidaRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="d-none"
        onChange={manejarArchivoNuevo}
      />
      <input
        ref={inputReemplazoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="d-none"
        onChange={manejarArchivoReemplazo}
      />

      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h3 className="fw-bold mb-1 d-flex align-items-center gap-2">
            <Images size={24} className="text-primary" />
            <span>Catálogo Visual por Sector</span>
          </h3>
          <p className="text-secondary small mb-0">
            Gestión en vivo de las fotografías del Catálogo de Equipos Fabricados en la Landing Page.
          </p>
        </div>

        <button
          type="button"
          onClick={cargarCatalogo}
          disabled={cargando}
          className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
        >
          <RefreshCw size={14} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Filtro rápido por los 4 sectores oficiales */}
      <div className="d-flex flex-wrap gap-2 mb-4">
        {['Todos', ...SECTORES_OFICIALES].map((sec) => {
          const conteo =
            sec === 'Todos'
              ? imagenes.length
              : imagenes.filter((i) => i.sector === sec).length;
          const activo = sectorFiltro === sec;
          return (
            <button
              key={sec}
              type="button"
              onClick={() => setSectorFiltro(sec)}
              className={`btn btn-sm fw-semibold ${
                activo ? 'btn-dark' : 'btn-outline-secondary bg-white'
              }`}
            >
              {sec} <span className="ms-1 opacity-75">({conteo})</span>
            </button>
          );
        })}
      </div>

      {aviso && (
        <div className="alert alert-success py-2 small d-flex justify-content-between align-items-center">
          <span className="d-inline-flex align-items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{aviso}</span>
          </span>
          <button type="button" className="btn-close btn-sm" onClick={() => setAviso('')} />
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-2 small d-flex justify-content-between align-items-center">
          <span className="d-inline-flex align-items-center gap-2">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </span>
          <button type="button" className="btn-close btn-sm" onClick={() => setError('')} />
        </div>
      )}

      {cargando ? (
        <div className="card border-0 shadow-sm p-5 text-center text-secondary">
          Cargando catálogo visual por sector...
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          {sectoresMostrados.map((sector) => {
            const listaSector = imagenes.filter((img) => img.sector === sector);
            const subiendoAqui = subiendoSector === sector;

            return (
              <section key={sector} className="lx-admin-sector-card shadow-sm">
                <div className="lx-admin-sector-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div className="d-flex align-items-center gap-2">
                    <h5 className="fw-bold mb-0 text-dark">{sector}</h5>
                    <span className="badge rounded-pill text-bg-secondary">
                      {listaSector.length}{' '}
                      {listaSector.length === 1 ? 'fotografía' : 'fotografías'}
                    </span>
                  </div>

                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <select
                      aria-label={`Línea de equipo para nuevas fotos en ${sector}`}
                      value={categoriaPorSector[sector] || CATEGORIA_DEFECTO_POR_SECTOR[sector]}
                      onChange={(e) =>
                        setCategoriaPorSector((prev) => ({
                          ...prev,
                          [sector]: e.target.value,
                        }))
                      }
                      className="form-select form-select-sm"
                      style={{ width: 'auto', minWidth: '210px' }}
                    >
                      {CATEGORIAS_SHOWCASE.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={subiendoAqui}
                      onClick={() => iniciarSubidaSector(sector)}
                      className="btn btn-primary btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                    >
                      <Upload size={15} />
                      <span>{subiendoAqui ? 'Subiendo...' : 'Subir nueva imagen'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-3 p-md-4">
                  {listaSector.length === 0 ? (
                    <div className="text-center text-secondary py-4 small">
                      No hay fotografías registradas actualmente en este sector. Usa el botón{' '}
                      <strong>Subir nueva imagen</strong> para agregar una.
                    </div>
                  ) : (
                    <div className="lx-admin-photo-grid">
                      {listaSector.map((item, idx) => {
                        const urlCompleta = `${URL_BASE}${item.url_imagen}`;
                        const enProceso = procesandoId === item.id_imagen;

                        return (
                          <div key={item.id_imagen} className="lx-admin-photo-card">
                            <div
                              className="lx-admin-photo-frame"
                              onClick={() => setImagenAmpliada(urlCompleta)}
                              role="button"
                              tabIndex={0}
                              aria-label={`Ampliar vista previa ${idx + 1} de ${sector}`}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setImagenAmpliada(urlCompleta);
                                }
                              }}
                            >
                              <img
                                src={urlCompleta}
                                alt={`Equipo inoxidable — ${sector}`}
                                className="lx-admin-photo-img"
                                loading="lazy"
                              />
                            </div>

                            <div className="lx-admin-photo-actions">
                              <button
                                type="button"
                                disabled={enProceso}
                                onClick={() => iniciarReemplazo(item.id_imagen)}
                                className="btn btn-outline-primary btn-sm fw-semibold d-inline-flex align-items-center justify-content-center gap-1"
                              >
                                <RefreshCw size={14} />
                                <span>{enProceso ? 'Guardando...' : 'Reemplazar'}</span>
                              </button>

                              <button
                                type="button"
                                disabled={enProceso}
                                onClick={() => setImagenAEliminar(item)}
                                className="btn btn-outline-danger btn-sm fw-semibold d-inline-flex align-items-center justify-content-center gap-1"
                              >
                                <Trash2 size={14} />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal de confirmación para eliminar imagen (solo vista previa real, sin nombre de archivo) */}
      {imagenAEliminar && (
        <div
          className="lx-admin-modal-backdrop"
          onClick={() => !eliminando && setImagenAEliminar(null)}
        >
          <div
            className="card shadow-lg border-0 w-100"
            style={{ maxWidth: '420px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
              <span className="fw-bold">Confirmar eliminación</span>
              <button
                type="button"
                className="btn-close btn-close-white"
                disabled={eliminando}
                onClick={() => setImagenAEliminar(null)}
              />
            </div>
            <div className="card-body p-4 text-center">
              <img
                src={`${URL_BASE}${imagenAEliminar.url_imagen}`}
                alt={`Vista previa — ${imagenAEliminar.sector}`}
                className="lx-admin-modal-preview mb-3"
              />
              <p className="mb-1 text-dark fw-semibold">
                ¿Deseas eliminar esta fotografía del sector {imagenAEliminar.sector}?
              </p>
              <p className="text-secondary small mb-0">
                El cambio se reflejará de inmediato en el Catálogo de Equipos Fabricados de la
                Landing Page.
              </p>
            </div>
            <div className="card-footer bg-light d-flex justify-content-end gap-2">
              <button
                type="button"
                disabled={eliminando}
                onClick={() => setImagenAEliminar(null)}
                className="btn btn-outline-secondary btn-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminando}
                onClick={confirmarEliminacion}
                className="btn btn-danger btn-sm fw-semibold"
              >
                {eliminando ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vista ampliada limpia */}
      {imagenAmpliada && (
        <div className="lx-admin-modal-backdrop" onClick={() => setImagenAmpliada(null)}>
          <div className="position-relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setImagenAmpliada(null)}
              className="btn btn-dark btn-sm position-absolute top-0 end-0 m-2 rounded-circle"
              style={{ width: '34px', height: '34px' }}
              aria-label="Cerrar vista previa"
            >
              ✕
            </button>
            <img
              src={imagenAmpliada}
              alt="Vista previa ampliada"
              className="lx-admin-lightbox-img"
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// MÓDULO 2: SEGURIDAD Y ACCESOS (PIN DE 5 DÍGITOS DEL DIRECTOR)
// ============================================================================
function ModuloSeguridadAccesos({ alSesionExpirada }) {
  const [nuevoPin, setNuevoPin] = useState('');
  const [confirmarPin, setConfirmarPin] = useState('');
  const [fechaUltimaActualizacion, setFechaUltimaActualizacion] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');

  const cargarEstadoSeguridad = useCallback(async () => {
    try {
      const respuesta = await fetch(`${URL_BASE}/api/admin/seguridad`, {
        headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
      });
      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }
      if (respuesta.ok) {
        const datos = await respuesta.json();
        setFechaUltimaActualizacion(datos.fecha_actualizacion_pin || null);
      }
    } catch {
      // silencioso en carga inicial de metadatos
    }
  }, [alSesionExpirada]);

  useEffect(() => {
    cargarEstadoSeguridad();
  }, [cargarEstadoSeguridad]);

  const manejarPin = (setter) => (evento) => {
    const soloDigitos = evento.target.value.replace(/\D/g, '').slice(0, 5);
    setter(soloDigitos);
    setError('');
    setAviso('');
  };

  const guardarNuevoPin = async (evento) => {
    evento.preventDefault();
    setError('');
    setAviso('');

    if (!/^\d{5}$/.test(nuevoPin)) {
      setError('El nuevo PIN debe contener exactamente 5 dígitos numéricos.');
      return;
    }

    if (nuevoPin !== confirmarPin) {
      setError('La confirmación no coincide con el nuevo PIN ingresado.');
      return;
    }

    setGuardando(true);
    try {
      const respuesta = await fetch(`${URL_BASE}/api/admin/pin_director`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Token': obtenerTokenSistemaAdmin(),
        },
        body: JSON.stringify({
          nuevo_pin: nuevoPin,
          confirmar_pin: confirmarPin,
        }),
      });

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo actualizar el PIN.');
      }

      const resultado = await respuesta.json();
      setFechaUltimaActualizacion(resultado.fecha_actualizacion_pin || new Date().toISOString());
      setNuevoPin('');
      setConfirmarPin('');
      setAviso(
        'El PIN de 5 dígitos del Ing. Raúl Romero se actualizó correctamente en PostgreSQL.'
      );
    } catch (err) {
      setError(err.message || 'Error al guardar el nuevo PIN.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="p-3 p-md-4">
      <div className="mb-4">
        <h3 className="fw-bold mb-1 d-flex align-items-center gap-2">
          <ShieldCheck size={24} className="text-primary" />
          <span>Seguridad y Accesos</span>
        </h3>
        <p className="text-secondary small mb-0">
          Administración del PIN de acceso del Panel Directivo (<code>/directivo</code>) almacenado
          en PostgreSQL.
        </p>
      </div>

      <div className="row g-4">
        <div className="col-lg-7">
          <div className="card border-0 shadow-sm">
            <div className="card-body p-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                  <h5 className="fw-bold mb-1 d-flex align-items-center gap-2">
                    <Lock size={18} className="text-primary" />
                    <span>PIN del Director — Ing. Raúl Romero</span>
                  </h5>
                  <span className="text-secondary small">
                    Última actualización registrada:{' '}
                    <strong>{formatearFechaHora(fechaUltimaActualizacion)}</strong>
                  </span>
                </div>
                <span className="badge text-bg-dark">5 dígitos numéricos</span>
              </div>

              {aviso && (
                <div className="alert alert-success py-2 small d-flex align-items-center gap-2">
                  <CheckCircle2 size={16} />
                  <span>{aviso}</span>
                </div>
              )}

              {error && (
                <div className="alert alert-danger py-2 small d-flex align-items-center gap-2">
                  <AlertTriangle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={guardarNuevoPin} className="mt-3">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-dark">
                      Nuevo PIN (5 dígitos) *
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={5}
                      value={nuevoPin}
                      onChange={manejarPin(setNuevoPin)}
                      placeholder="•••••"
                      className="form-control form-control-lg text-center fw-bold"
                      style={{ letterSpacing: '0.45rem' }}
                      required
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label small fw-semibold text-dark">
                      Confirmar nuevo PIN *
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={5}
                      value={confirmarPin}
                      onChange={manejarPin(setConfirmarPin)}
                      placeholder="•••••"
                      className="form-control form-control-lg text-center fw-bold"
                      style={{ letterSpacing: '0.45rem' }}
                      required
                    />
                  </div>
                </div>

                <div className="d-flex justify-content-end mt-4">
                  <button
                    type="submit"
                    disabled={
                      guardando || nuevoPin.length !== 5 || confirmarPin.length !== 5
                    }
                    className="btn btn-primary fw-semibold px-4"
                  >
                    {guardando ? 'Actualizando PIN...' : 'Actualizar PIN del Director'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MÓDULO 3: BITÁCORA DE AUDITORÍA (SOLO LECTURA)
// ============================================================================
const FILTROS_BITACORA = [
  { clave: 'TODAS', etiqueta: 'Todos los eventos' },
  { clave: 'INICIO_SESION', etiqueta: 'Inicios de sesión' },
  { clave: 'CAMBIO_PIN', etiqueta: 'Cambio de PIN' },
  { clave: 'CATALOGO', etiqueta: 'Catálogo de imágenes' },
  { clave: 'SOLICITUDES', etiqueta: 'Aprobación / Rechazo' },
  { clave: 'ACTAS', etiqueta: 'Actas de entrega' },
  { clave: 'DESCARGA_RESPALDO', etiqueta: 'Respaldos' },
];

function ModuloBitacoraAuditoria({ alSesionExpirada }) {
  const [registros, setRegistros] = useState([]);
  const [filtroAccion, setFiltroAccion] = useState('TODAS');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargarBitacora = useCallback(
    async (accionSeleccionada) => {
      setCargando(true);
      try {
        const parametro =
          accionSeleccionada && accionSeleccionada !== 'TODAS'
            ? `?accion=${encodeURIComponent(accionSeleccionada)}`
            : '';
        const respuesta = await fetch(`${URL_BASE}/api/admin/bitacora${parametro}`, {
          headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
        });
        if (respuesta.status === 401) {
          alSesionExpirada();
          return;
        }
        if (!respuesta.ok) {
          throw new Error('No se pudo consultar la bitácora de auditoría.');
        }
        const datos = await respuesta.json();
        setRegistros(Array.isArray(datos) ? datos : []);
        setError('');
      } catch (err) {
        setError(err.message || 'Error al cargar los registros de auditoría.');
      } finally {
        setCargando(false);
      }
    },
    [alSesionExpirada]
  );

  useEffect(() => {
    cargarBitacora(filtroAccion);
  }, [cargarBitacora, filtroAccion]);

  return (
    <div className="p-3 p-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h3 className="fw-bold mb-1 d-flex align-items-center gap-2">
            <ScrollText size={24} className="text-primary" />
            <span>Bitácora de Auditoría</span>
          </h3>
          <p className="text-secondary small mb-0">
            Registro histórico de solo lectura ordenado del evento más reciente al más antiguo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => cargarBitacora(filtroAccion)}
          disabled={cargando}
          className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
        >
          <RefreshCw size={14} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Filtro rápido por tipo de acción */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {FILTROS_BITACORA.map((f) => (
          <button
            key={f.clave}
            type="button"
            onClick={() => setFiltroAccion(f.clave)}
            className={`btn btn-sm fw-semibold ${
              filtroAccion === f.clave ? 'btn-dark' : 'btn-outline-secondary bg-white'
            }`}
          >
            {f.etiqueta}
          </button>
        ))}
      </div>

      {error && (
        <div className="alert alert-danger py-2 small d-flex align-items-center gap-2">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="card border-0 shadow-sm">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th style={{ width: '190px' }}>Fecha y Hora</th>
                <th style={{ width: '140px' }}>Rol</th>
                <th style={{ width: '190px' }}>Acción</th>
                <th>Detalle del Evento</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr>
                  <td colSpan={4} className="text-center text-secondary py-4">
                    Consultando eventos de auditoría en PostgreSQL...
                  </td>
                </tr>
              ) : registros.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center text-secondary py-4">
                    No existen registros para el filtro seleccionado.
                  </td>
                </tr>
              ) : (
                registros.map((reg) => {
                  const metaAccion = etiquetaAccionBitacora(reg.accion);
                  const esAdmin = (reg.rol || '').toLowerCase().includes('admin');
                  return (
                    <tr key={reg.id}>
                      <td className="small text-nowrap text-secondary">
                        {formatearFechaHora(reg.fecha_hora)}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            esAdmin ? 'text-bg-dark' : 'text-bg-secondary'
                          }`}
                        >
                          {reg.rol}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${metaAccion.clase}`}>{metaAccion.texto}</span>
                      </td>
                      <td className="small text-dark">{reg.detalle}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MÓDULO 4: ESTADO DEL SISTEMA Y RESPALDO (BACKUP JSON)
// ============================================================================
function TarjetaSaludServicio({ icono, datos }) {
  const operativo = Boolean(datos?.operativo);
  const claseEstado = operativo ? 'operativo' : 'error';

  return (
    <div className={`lx-health-card ${claseEstado} p-4 shadow-sm`}>
      <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <span className="text-primary">{icono}</span>
          <h6 className="fw-bold mb-0 text-dark">{datos?.servicio || 'Servicio'}</h6>
        </div>

        <span
          className={`badge d-inline-flex align-items-center gap-2 px-2 py-1 ${
            operativo ? 'text-bg-success' : 'text-bg-danger'
          }`}
        >
          <span className={`lx-semaphore-dot ${claseEstado}`} style={{ boxShadow: 'none', backgroundColor: '#fff', width: '8px', height: '8px' }} />
          <span>{operativo ? 'Operativo' : 'Error'}</span>
        </span>
      </div>

      <div className="d-flex align-items-center gap-2 mb-2">
        <span className={`lx-semaphore-dot ${claseEstado}`} />
        <span className="small fw-semibold text-dark">
          {operativo ? 'Conexión activa' : 'Requiere atención'}
          {typeof datos?.latencia_ms === 'number' ? ` · ${datos.latencia_ms} ms` : ''}
        </span>
      </div>

      <p className="text-secondary small mb-0">{datos?.detalle || 'Sin información disponible.'}</p>
    </div>
  );
}

function ModuloEstadoYRespaldo({ alSesionExpirada }) {
  const [salud, setSalud] = useState(null);
  const [verificando, setVerificando] = useState(true);
  const [descargando, setDescargando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');

  const consultarSalud = useCallback(async () => {
    setVerificando(true);
    setError('');
    try {
      const respuesta = await fetch(`${URL_BASE}/api/admin/salud`, {
        headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
      });
      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }
      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo verificar el estado del sistema.');
      }
      const datos = await respuesta.json();
      setSalud(datos);
    } catch (err) {
      setError(err.message || 'Error al ejecutar el diagnóstico del sistema.');
    } finally {
      setVerificando(false);
    }
  }, [alSesionExpirada]);

  useEffect(() => {
    consultarSalud();
  }, [consultarSalud]);

  const descargarRespaldoJson = async () => {
    setDescargando(true);
    setError('');
    setAviso('');

    try {
      const respuesta = await fetch(`${URL_BASE}/api/admin/respaldo`, {
        headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
      });

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo generar el archivo de respaldo.');
      }

      const disposicion = respuesta.headers.get('Content-Disposition') || '';
      const coincidenciaNombre = disposicion.match(/filename="?([^";]+)"?/i);
      const fechaHoy = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const nombreDescarga = coincidenciaNombre?.[1] || `luxman_respaldo_${fechaHoy}.json`;

      const blob = await respuesta.blob();
      const urlObjeto = window.URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = urlObjeto;
      enlace.download = nombreDescarga;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.URL.revokeObjectURL(urlObjeto);

      setAviso('Respaldo JSON generado y descargado correctamente.');
    } catch (err) {
      setError(err.message || 'Error al descargar el respaldo.');
    } finally {
      setDescargando(false);
    }
  };

  return (
    <div className="p-3 p-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1 d-flex align-items-center gap-2">
            <Activity size={24} className="text-primary" />
            <span>Estado del Sistema y Respaldo</span>
          </h3>
          <p className="text-secondary small mb-0">
            Diagnóstico en vivo de infraestructura (PostgreSQL, MongoDB y SMTP) y exportación de
            respaldo comercial.
            {salud?.fecha_verificacion
              ? ` · Última verificación: ${formatearFechaHora(salud.fecha_verificacion)}`
              : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={consultarSalud}
          disabled={verificando}
          className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
        >
          <RefreshCw size={14} />
          <span>{verificando ? 'Verificando...' : 'Verificar en vivo'}</span>
        </button>
      </div>

      {aviso && (
        <div className="alert alert-success py-2 small d-flex justify-content-between align-items-center">
          <span className="d-inline-flex align-items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{aviso}</span>
          </span>
          <button type="button" className="btn-close btn-sm" onClick={() => setAviso('')} />
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-2 small d-flex align-items-center gap-2">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Tarjetas de semáforo en vivo */}
      {verificando && !salud ? (
        <div className="card border-0 shadow-sm p-4 text-center text-secondary mb-4">
          Ejecutando pruebas de conexión en vivo contra PostgreSQL, MongoDB y SMTP...
        </div>
      ) : (
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <TarjetaSaludServicio
              icono={<Database size={20} />}
              datos={salud?.postgresql}
            />
          </div>
          <div className="col-md-4">
            <TarjetaSaludServicio
              icono={<Database size={20} />}
              datos={salud?.mongodb}
            />
          </div>
          <div className="col-md-4">
            <TarjetaSaludServicio
              icono={<Mail size={20} />}
              datos={salud?.smtp}
            />
          </div>
        </div>
      )}

      {/*Acción directa de respaldo JSON*/}
      <div className="d-flex justify-content-end">
        <button
          type="button"
          disabled={descargando}
          onClick={descargarRespaldoJson}
          className="btn btn-primary fw-semibold px-4 py-2 d-inline-flex align-items-center justify-content-center gap-2"
        >
          <Download size={18} />
          <span>{descargando ? 'Generando archivo...' : 'Descargar Respaldo (JSON)'}</span>
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// MÓDULO 5: ACTAS DE ENTREGA LOGÍSTICA (PAPELERA Y BORRADO EXCLUSIVO DE ADMIN)
// ============================================================================
function ModuloActasEntregaAdmin({ alSesionExpirada }) {
  const [pestana, setPestana] = useState('activas'); // 'activas' | 'papelera'
  const [actasActivas, setActasActivas] = useState([]);
  const [actasPapelera, setActasPapelera] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState(null);
  const [descargandoPdfId, setDescargandoPdfId] = useState(null);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');

  // Modal de confirmación para eliminación física definitiva
  const [actaAEliminarDefinitivo, setActaAEliminarDefinitivo] = useState(null);
  const [eliminandoDefinitivo, setEliminandoDefinitivo] = useState(false);

  const cargarActas = useCallback(async () => {
    setCargando(true);
    try {
      const headers = { 'X-Admin-Token': obtenerTokenSistemaAdmin() };
      const [resActivas, resPapelera] = await Promise.all([
        fetch(`${URL_BASE}/api/admin/actas_entrega`, { headers }),
        fetch(`${URL_BASE}/api/admin/actas_entrega/papelera`, { headers }),
      ]);

      if (resActivas.status === 401 || resPapelera.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!resActivas.ok || !resPapelera.ok) {
        throw new Error('No se pudieron consultar las actas de entrega desde PostgreSQL.');
      }

      const [datosActivas, datosPapelera] = await Promise.all([
        resActivas.json(),
        resPapelera.json(),
      ]);

      setActasActivas(Array.isArray(datosActivas) ? datosActivas : []);
      setActasPapelera(Array.isArray(datosPapelera) ? datosPapelera : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Error al consultar las actas de entrega.');
    } finally {
      setCargando(false);
    }
  }, [alSesionExpirada]);

  useEffect(() => {
    cargarActas();
  }, [cargarActas]);

  const abrirODescargarPdf = async (acta, descargar = false) => {
    setDescargandoPdfId(acta.id_acta);
    setError('');
    const pestanaNueva = !descargar ? window.open('', '_blank') : null;

    try {
      const parametro = descargar ? '?descargar=true' : '';
      const respuesta = await fetch(
        `${URL_BASE}/api/admin/actas_entrega/${acta.id_acta}/pdf${parametro}`,
        {
          headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
        }
      );

      if (respuesta.status === 401) {
        if (pestanaNueva) pestanaNueva.close();
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo obtener el PDF del acta.');
      }

      const blob = await respuesta.blob();
      const urlBlob = window.URL.createObjectURL(blob);

      if (!descargar && pestanaNueva) {
        pestanaNueva.location.href = urlBlob;
      } else {
        if (pestanaNueva) pestanaNueva.close();
        const enlace = document.createElement('a');
        enlace.href = urlBlob;
        enlace.download = `Acta_Entrega_Luxman_${acta.codigo_folio}.pdf`;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
      }

      setTimeout(() => window.URL.revokeObjectURL(urlBlob), 60000);
    } catch (err) {
      if (pestanaNueva) pestanaNueva.close();
      setError(err.message || 'Error al generar o descargar el PDF del acta.');
    } finally {
      setDescargandoPdfId(null);
    }
  };

  const enviarAPapelera = async (acta) => {
    setProcesandoId(acta.id_acta);
    setAviso('');
    setError('');
    try {
      const respuesta = await fetch(
        `${URL_BASE}/api/admin/actas_entrega/${acta.id_acta}/papelera`,
        {
          method: 'PATCH',
          headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
        }
      );

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo enviar el acta a la papelera.');
      }

      const actualizada = await respuesta.json();
      setActasActivas((prev) => prev.filter((a) => a.id_acta !== acta.id_acta));
      setActasPapelera((prev) => [actualizada, ...prev]);
      setAviso(`Acta ${acta.codigo_folio} enviada a la Papelera de Reciclaje.`);
    } catch (err) {
      setError(err.message || 'Error al mover el acta a la papelera.');
    } finally {
      setProcesandoId(null);
    }
  };

  const restaurarDePapelera = async (acta) => {
    setProcesandoId(acta.id_acta);
    setAviso('');
    setError('');
    try {
      const respuesta = await fetch(
        `${URL_BASE}/api/admin/actas_entrega/${acta.id_acta}/restaurar`,
        {
          method: 'PATCH',
          headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
        }
      );

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        throw new Error((await respuesta.text()) || 'No se pudo restaurar el acta.');
      }

      const restaurada = await respuesta.json();
      setActasPapelera((prev) => prev.filter((a) => a.id_acta !== acta.id_acta));
      setActasActivas((prev) => [restaurada, ...prev]);
      setAviso(`Acta ${restaurada.codigo_folio} restaurada exitosamente a Actas Activas.`);
    } catch (err) {
      setError(err.message || 'Error al restaurar el acta.');
    } finally {
      setProcesandoId(null);
    }
  };

  const confirmarEliminacionDefinitiva = async () => {
    if (!actaAEliminarDefinitivo) return;
    setEliminandoDefinitivo(true);
    setAviso('');
    setError('');

    try {
      const respuesta = await fetch(
        `${URL_BASE}/api/admin/actas_entrega/${actaAEliminarDefinitivo.id_acta}`,
        {
          method: 'DELETE',
          headers: { 'X-Admin-Token': obtenerTokenSistemaAdmin() },
        }
      );

      if (respuesta.status === 401) {
        alSesionExpirada();
        return;
      }

      if (!respuesta.ok) {
        throw new Error(
          (await respuesta.text()) || 'No se pudo eliminar definitivamente el acta.'
        );
      }

      const folioEliminado = actaAEliminarDefinitivo.codigo_folio;
      const idEliminado = actaAEliminarDefinitivo.id_acta;
      setActasPapelera((prev) => prev.filter((a) => a.id_acta !== idEliminado));
      setActaAEliminarDefinitivo(null);
      setAviso(`Acta ${folioEliminado} eliminada definitivamente de la base de datos.`);
    } catch (err) {
      setError(err.message || 'Error al eliminar definitivamente el acta.');
    } finally {
      setEliminandoDefinitivo(false);
    }
  };

  const listaActual = pestana === 'activas' ? actasActivas : actasPapelera;

  return (
    <div className="p-3 p-md-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h3 className="fw-bold mb-1 d-flex align-items-center gap-2">
            <FileCheck2 size={24} className="text-primary" />
            <span>Actas de Entrega Logística</span>
          </h3>
          <p className="text-secondary small mb-0">
            Control administrativo exclusivo para enviar a papelera, restaurar o eliminar
            definitivamente actas de entrega registradas.
          </p>
        </div>

        <button
          type="button"
          onClick={cargarActas}
          disabled={cargando}
          className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
        >
          <RefreshCw size={14} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Pestañas: Actas Activas y Papelera de Reciclaje */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        <button
          type="button"
          onClick={() => setPestana('activas')}
          className={`btn btn-sm fw-semibold d-inline-flex align-items-center gap-2 ${
            pestana === 'activas' ? 'btn-dark' : 'btn-outline-secondary bg-white'
          }`}
        >
          <FileCheck2 size={15} />
          <span>Actas Activas</span>
          <span className="badge rounded-pill text-bg-secondary">{actasActivas.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setPestana('papelera')}
          className={`btn btn-sm fw-semibold d-inline-flex align-items-center gap-2 ${
            pestana === 'papelera' ? 'btn-dark' : 'btn-outline-secondary bg-white'
          }`}
        >
          <Trash2 size={15} />
          <span>Papelera de Reciclaje</span>
          <span className="badge rounded-pill text-bg-secondary">{actasPapelera.length}</span>
        </button>
      </div>

      {aviso && (
        <div className="alert alert-success py-2 small d-flex justify-content-between align-items-center">
          <span className="d-inline-flex align-items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{aviso}</span>
          </span>
          <button type="button" className="btn-close btn-sm" onClick={() => setAviso('')} />
        </div>
      )}

      {error && (
        <div className="alert alert-danger py-2 small d-flex justify-content-between align-items-center">
          <span className="d-inline-flex align-items-center gap-2">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </span>
          <button type="button" className="btn-close btn-sm" onClick={() => setError('')} />
        </div>
      )}

      <div className="card border-0 shadow-sm">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0 small">
            <thead className="table-light">
              <tr>
                <th>Folio Proyecto / Acta</th>
                <th>Cliente</th>
                <th>Equipo</th>
                <th>Nombre del Receptor</th>
                <th>Fecha</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr>
                  <td colSpan={6} className="text-center text-secondary py-4">
                    Consultando actas de entrega en PostgreSQL...
                  </td>
                </tr>
              ) : listaActual.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-secondary py-4">
                    {pestana === 'activas'
                      ? 'No hay actas de entrega activas registradas.'
                      : 'La Papelera de Reciclaje de actas está vacía.'}
                  </td>
                </tr>
              ) : (
                listaActual.map((acta) => {
                  const enProceso = procesandoId === acta.id_acta;
                  const descargandoEstePdf = descargandoPdfId === acta.id_acta;

                  return (
                    <tr key={acta.id_acta}>
                      <td className="text-nowrap">
                        <div className="mb-1">
                          <span className="badge text-bg-dark font-monospace">
                            {acta.folio_proyecto || `PROY-${acta.id_proyecto || 'S/N'}`}
                          </span>
                        </div>
                        <div className="text-secondary font-monospace" style={{ fontSize: '0.75rem' }}>
                          {acta.codigo_folio}
                        </div>
                      </td>
                      <td className="fw-semibold text-dark">
                        {acta.nombre_cliente || 'Sin cliente asignado'}
                      </td>
                      <td>{acta.nombre_proyecto || 'Equipo no especificado'}</td>
                      <td>
                        <div className="fw-semibold text-dark">{acta.nombre_receptor}</div>
                        {acta.puesto_receptor && (
                          <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                            {acta.puesto_receptor}
                          </div>
                        )}
                      </td>
                      <td className="text-nowrap text-secondary">
                        <div>{formatearFechaHora(acta.fecha_entrega)}</div>
                        {pestana === 'papelera' && acta.fecha_eliminacion && (
                          <div className="text-danger" style={{ fontSize: '0.73rem' }}>
                            En papelera: {formatearFechaHora(acta.fecha_eliminacion)}
                          </div>
                        )}
                      </td>
                      <td className="text-end text-nowrap">
                        <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                          {pestana === 'activas' ? (
                            <>
                              <button
                                type="button"
                                disabled={descargandoEstePdf || enProceso}
                                onClick={() => abrirODescargarPdf(acta, false)}
                                className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                                title="Ver PDF del acta en una nueva pestaña"
                              >
                                <Eye size={14} />
                                <span>Ver PDF</span>
                              </button>
                              <button
                                type="button"
                                disabled={descargandoEstePdf || enProceso}
                                onClick={() => abrirODescargarPdf(acta, true)}
                                className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
                                title="Descargar PDF del acta"
                              >
                                <FileDown size={14} />
                                <span>PDF</span>
                              </button>
                              <button
                                type="button"
                                disabled={enProceso}
                                onClick={() => enviarAPapelera(acta)}
                                className="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-1"
                              >
                                <Trash2 size={14} />
                                <span>{enProceso ? 'Moviendo...' : 'Enviar a Papelera'}</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={descargandoEstePdf || enProceso}
                                onClick={() => abrirODescargarPdf(acta, false)}
                                className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                                title="Ver PDF del acta"
                              >
                                <Eye size={14} />
                                <span>Ver PDF</span>
                              </button>
                              <button
                                type="button"
                                disabled={enProceso}
                                onClick={() => restaurarDePapelera(acta)}
                                className="btn btn-outline-success btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                              >
                                <RotateCcw size={14} />
                                <span>{enProceso ? 'Restaurando...' : 'Restaurar'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={enProceso}
                                onClick={() => setActaAEliminarDefinitivo(acta)}
                                className="btn btn-danger btn-sm fw-semibold d-inline-flex align-items-center gap-1"
                              >
                                <Trash2 size={14} />
                                <span>Eliminar definitivamente</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de confirmación para eliminación física definitiva */}
      {actaAEliminarDefinitivo && (
        <div
          className="lx-admin-modal-backdrop"
          onClick={() => !eliminandoDefinitivo && setActaAEliminarDefinitivo(null)}
        >
          <div
            className="card shadow-lg border-0 w-100"
            style={{ maxWidth: '460px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
              <span className="fw-bold">Confirmar eliminación definitiva</span>
              <button
                type="button"
                className="btn-close btn-close-white"
                disabled={eliminandoDefinitivo}
                onClick={() => setActaAEliminarDefinitivo(null)}
              />
            </div>
            <div className="card-body p-4">
              <p className="mb-2 text-dark fw-semibold">
                ¿Deseas eliminar de forma permanente el acta{' '}
                <span className="font-monospace">{actaAEliminarDefinitivo.codigo_folio}</span>?
              </p>
              <div className="p-2 px-3 rounded bg-light border small text-secondary mb-3">
                <div>
                  <strong>Proyecto:</strong>{' '}
                  {actaAEliminarDefinitivo.folio_proyecto || '—'} —{' '}
                  {actaAEliminarDefinitivo.nombre_proyecto || '—'}
                </div>
                <div>
                  <strong>Cliente:</strong> {actaAEliminarDefinitivo.nombre_cliente || '—'}
                </div>
                <div>
                  <strong>Receptor:</strong> {actaAEliminarDefinitivo.nombre_receptor}
                </div>
              </div>
              <p className="text-danger small mb-0">
                Esta acción ejecuta un borrado físico en PostgreSQL y no se puede deshacer.
              </p>
            </div>
            <div className="card-footer bg-light d-flex justify-content-end gap-2">
              <button
                type="button"
                disabled={eliminandoDefinitivo}
                onClick={() => setActaAEliminarDefinitivo(null)}
                className="btn btn-outline-secondary btn-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminandoDefinitivo}
                onClick={confirmarEliminacionDefinitiva}
                className="btn btn-danger btn-sm fw-semibold"
              >
                {eliminandoDefinitivo ? 'Eliminando...' : 'Eliminar definitivamente'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// CONTENEDOR PRINCIPAL DEL PANEL DE ADMINISTRADOR (/admin — EQUIPO LINUXEROS)
// ============================================================================
function PanelSistemaAdmin({ alCerrarSesion }) {
  const [moduloActual, setModuloActual] = useState('catalogo');
  const [menuAbierto, setMenuAbierto] = useState(false);

  const opcionesMenu = [
    { id: 'catalogo', texto: 'Catálogo Visual por Sector' },
    { id: 'seguridad', texto: 'Seguridad y Accesos' },
    { id: 'bitacora', texto: 'Bitácora de Auditoría' },
    { id: 'sistema', texto: 'Estado del Sistema y Respaldo' },
    { id: 'actas', texto: 'Actas de Entrega Logística' },
  ];

  const moduloActivoObj =
    opcionesMenu.find((op) => op.id === moduloActual) || opcionesMenu[0];

  const cambiarModulo = useCallback((idDestino) => {
    setModuloActual(idDestino);
    setMenuAbierto(false);
  }, []);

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
      {/* Barra superior móvil / tableta (< 1024px) */}
      <header className="luxman-erp-topbar">
        <div className="luxman-topbar-izq">
          <button
            type="button"
            className="luxman-btn-hamburguesa"
            onClick={() => setMenuAbierto((abierto) => !abierto)}
            aria-label="Abrir menú de administración"
            aria-expanded={menuAbierto}
          >
            ☰
          </button>
          <span className="luxman-topbar-modulo">{moduloActivoObj.texto}</span>
        </div>
        <span className="luxman-topbar-marca">LUXMAN ADMIN</span>
      </header>

      {/* Fondo semitransparente para cerrar drawer en móvil/tableta */}
      <div
        className={`luxman-erp-backdrop ${menuAbierto ? 'visible' : ''}`}
        onClick={() => setMenuAbierto(false)}
        aria-hidden="true"
      />

      {/* Sidebar oscuro consistente con /directivo */}
      <aside
        className={`luxman-erp-sidebar bg-dark text-white d-flex flex-column p-3 ${
          menuAbierto ? 'abierto' : ''
        }`}
      >
        <div className="d-flex justify-content-between align-items-start mb-4">
          <div>
            <h5 className="fw-bold mb-0">LUXMAN ADMIN — Linuxeros</h5>
            <small className="text-secondary">Administración Técnica</small>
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
                onClick={() => cambiarModulo(opcion.id)}
                className={`nav-link w-100 text-start ${
                  moduloActual === opcion.id ? 'active' : 'text-white'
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

      {/* Área principal */}
      <main className="luxman-erp-main bg-light">
        <motion.div
          key={moduloActual}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          {moduloActual === 'catalogo' && (
            <ModuloCatalogoSectores alSesionExpirada={alCerrarSesion} />
          )}
          {moduloActual === 'seguridad' && (
            <ModuloSeguridadAccesos alSesionExpirada={alCerrarSesion} />
          )}
          {moduloActual === 'bitacora' && (
            <ModuloBitacoraAuditoria alSesionExpirada={alCerrarSesion} />
          )}
          {moduloActual === 'sistema' && (
            <ModuloEstadoYRespaldo alSesionExpirada={alCerrarSesion} />
          )}
          {moduloActual === 'actas' && (
            <ModuloActasEntregaAdmin alSesionExpirada={alCerrarSesion} />
          )}
        </motion.div>
      </main>
    </div>
  );
}

export default PanelSistemaAdmin;
