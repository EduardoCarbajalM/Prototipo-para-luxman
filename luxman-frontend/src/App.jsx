import React, { useState, useEffect, useCallback } from 'react';
import LandingPage from './pages/LandingPage';
import ChatMemebretes from './components/directivo/ChatMemebretes';
import AccesoAdmin from './components/auth/AccesoAdmin';
import PanelRaul from './pages/PanelRaul';
import AccesoSistemaAdmin from './components/auth/AccesoSistemaAdmin';
import PanelSistemaAdmin from './pages/PanelSistemaAdmin';
import {
  URL_BASE,
  obtenerTokenAdmin,
  tieneSesionDirectivoActiva,
  borrarTokenAdmin,
  obtenerTokenSistemaAdmin,
  tieneSesionSistemaAdminActiva,
  borrarTokenSistemaAdmin,
} from './services/api';

function detectarRutaActual() {
  const ruta = ((window.location.pathname || '/').replace(/\/+$/, '') || '/').toLowerCase();
  if (ruta === '/admin') return 'admin';
  if (ruta === '/directivo') return 'directivo';
  if (window.location.hash === '#/memebretes') return 'memebretes';
  return 'inicio';
}

function App() {
  const [rutaActual, setRutaActual] = useState(detectarRutaActual);
  const [directivoAutenticado, setDirectivoAutenticado] = useState(() =>
    tieneSesionDirectivoActiva()
  );
  const [sistemaAdminAutenticado, setSistemaAdminAutenticado] = useState(() =>
    tieneSesionSistemaAdminActiva()
  );

  const sincronizarRutaYSesion = useCallback(() => {
    setRutaActual(detectarRutaActual());
    setDirectivoAutenticado(tieneSesionDirectivoActiva());
    setSistemaAdminAutenticado(tieneSesionSistemaAdminActiva());
  }, []);

  useEffect(() => {
    window.addEventListener('popstate', sincronizarRutaYSesion);
    window.addEventListener('hashchange', sincronizarRutaYSesion);
    window.addEventListener('storage', sincronizarRutaYSesion);
    return () => {
      window.removeEventListener('popstate', sincronizarRutaYSesion);
      window.removeEventListener('hashchange', sincronizarRutaYSesion);
      window.removeEventListener('storage', sincronizarRutaYSesion);
    };
  }, [sincronizarRutaYSesion]);

  const irARuta = (nuevaRuta) => {
    window.history.pushState({}, '', nuevaRuta);
    setRutaActual(detectarRutaActual());
  };

  // ---------- FLUJO /directivo (Ing. Raúl Romero — PIN en PostgreSQL) ----------
  const manejarAccesoDirectivoCorrecto = () => {
    setDirectivoAutenticado(true);
    if (detectarRutaActual() !== 'directivo') {
      irARuta('/directivo');
    }
  };

  const manejarCerrarSesionDirectivo = () => {
    const tokenActual = obtenerTokenAdmin();
    if (tokenActual) {
      fetch(`${URL_BASE}/api/directivo/logout`, {
        method: 'POST',
        headers: { 'X-Admin-Token': tokenActual },
      }).catch(() => {});
    }
    borrarTokenAdmin();
    setDirectivoAutenticado(false);
  };

  // ---------- FLUJO /admin (Equipo Linuxeros — ADMIN_PASSWORD) ----------
  const manejarAccesoSistemaAdminCorrecto = () => {
    setSistemaAdminAutenticado(true);
    if (detectarRutaActual() !== 'admin') {
      irARuta('/admin');
    }
  };

  const manejarCerrarSesionSistemaAdmin = () => {
    const tokenAdmin = obtenerTokenSistemaAdmin();
    if (tokenAdmin) {
      fetch(`${URL_BASE}/api/admin/logout`, {
        method: 'POST',
        headers: { 'X-Admin-Token': tokenAdmin },
      }).catch(() => {});
    }
    borrarTokenSistemaAdmin();
    setSistemaAdminAutenticado(false);
  };

  if (rutaActual === 'memebretes') {
    return <ChatMemebretes />;
  }

  if (rutaActual === 'admin') {
    if (sistemaAdminAutenticado) {
      return <PanelSistemaAdmin alCerrarSesion={manejarCerrarSesionSistemaAdmin} />;
    }
    return (
      <AccesoSistemaAdmin
        alAccesoCorrecto={manejarAccesoSistemaAdminCorrecto}
        alVolver={() => irARuta('/')}
      />
    );
  }

  if (rutaActual === 'directivo') {
    if (directivoAutenticado) {
      return <PanelRaul alCerrarSesion={manejarCerrarSesionDirectivo} />;
    }
    return (
      <AccesoAdmin
        alAccesoCorrecto={manejarAccesoDirectivoCorrecto}
        alVolver={() => irARuta('/')}
      />
    );
  }

  // Ruta pública (/) sin ningún enlace a /directivo ni a /admin
  return <LandingPage />;
}

export default App;
