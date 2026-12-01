import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { URL_BASE, guardarTokenSistemaAdmin } from '../../services/api';

function AccesoSistemaAdmin({ alAccesoCorrecto, alVolver }) {
  const [contrasena, setContrasena] = useState('');
  const [mensajeError, setMensajeError] = useState('');
  const [validando, setValidando] = useState(false);
  const mostrarError = mensajeError !== '';

  const manejarCambioContrasena = (evento) => {
    setContrasena(evento.target.value);
    setMensajeError('');
  };

  const manejarEnvio = async (evento) => {
    evento.preventDefault();
    if (!contrasena.trim()) return;

    setValidando(true);
    try {
      const respuesta = await fetch(`${URL_BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contrasena }),
      });

      if (respuesta.status === 401) {
        setMensajeError('Contraseña incorrecta. Verifica tus credenciales.');
        setContrasena('');
      } else if (!respuesta.ok) {
        setMensajeError('Error del servidor. Inténtalo más tarde.');
      } else {
        const { token } = await respuesta.json();
        guardarTokenSistemaAdmin(token);
        alAccesoCorrecto();
      }
    } catch {
      setMensajeError('No se pudo conectar con el servidor.');
    } finally {
      setValidando(false);
    }
  };

  return (
    <div
      className="bg-dark text-white min-vh-100 d-flex align-items-center justify-content-center p-3"
      data-bs-theme="dark"
    >
      <motion.div
        className="card bg-black border-secondary shadow-lg w-100"
        style={{ maxWidth: '420px' }}
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        <div className="card-body p-4 p-md-5 text-center">
          <h2 className="fw-bold mt-0 mb-2">Panel de Administrador</h2>
          <p className="text-secondary mb-4">Acceso exclusivo — Equipo Linuxeros</p>

          <form onSubmit={manejarEnvio}>
            <input
              type="password"
              autoComplete="current-password"
              autoFocus
              value={contrasena}
              onChange={manejarCambioContrasena}
              placeholder="Contraseña de administrador"
              aria-label="Contraseña de administrador"
              className="form-control form-control-lg bg-dark text-white border-secondary text-center fw-semibold mb-3"
            />

            {mostrarError && (
              <motion.div
                className="alert alert-danger py-2"
                role="alert"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
              >
                {mensajeError}
              </motion.div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-lg w-100 fw-bold mb-2"
              disabled={!contrasena.trim() || validando}
            >
              {validando ? 'Validando...' : 'Ingresar'}
            </button>

            <button
              type="button"
              onClick={alVolver}
              className="btn btn-link text-secondary text-decoration-none w-100"
            >
              ← Volver al inicio
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}

export default AccesoSistemaAdmin;
