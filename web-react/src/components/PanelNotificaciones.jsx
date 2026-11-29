import { useCallback, useEffect, useRef, useState } from 'react';
import './PanelNotificaciones.css';
import { useAuth } from '../auth/authContext';
import Avatar from './Avatar';

// Un dibujo por tipo de aviso, para los avisos que no vienen de una persona (recordatorios, anuncios del sistema).
const DIBUJOS = {
  SESION: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 3 3 5-6" /></>,
  RECORDATORIO: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 3h6" /></>,
  ANUNCIO: <><path d="M4 10v4h3l7 4V6L7 10H4Z" /><path d="M18 9a4 4 0 0 1 0 6" /></>,
  CHARLA: <><rect x="3" y="6" width="13" height="12" rx="3" /><path d="m16 11 5-3v8l-5-3" /></>,
  FORO: <><path d="M4 5h16v11H9l-5 4V5Z" /><path d="M8 9h8M8 12h5" /></>,
  AMISTAD: <><circle cx="9" cy="9" r="3.2" /><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5" /><path d="M16 6.2a3 3 0 0 1 0 5.6M18 14.4c1.7.6 2.7 2.1 3 4.6" /></>
};

const iniciales = (nombre) => String(nombre || '').split(' ').filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

// "ahora", "hace 5 min", "hace 2 h", "hace 3 d"…
function hace(texto, ahora) {
  const min = Math.round((ahora - new Date(texto).getTime()) / 60000);
  if (Number.isNaN(min)) return '';
  if (min < 1) return 'ahora';
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d} d` : new Date(texto).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
}

// El mensaje sin las direcciones largas (por ejemplo, la de la sala): en el panel solo importa lo esencial.
const limpio = (mensaje) => String(mensaje || '').replace(/https?:\/\/\S+/g, '').replace(/\s*Enlace:\s*/g, ' ').replace(/\s+/g, ' ').trim();

// El panel de avisos que se abre al tocar la campana (como el de Instagram): se queda donde estás, se puede recorrer con scroll, y se cierra con la X,
// con Escape, tocando fuera o volviendo a tocar la campana. Cada aviso lleva la foto de quien lo generó (o un dibujo si es del sistema).
export default function PanelNotificaciones({ abierto, onCerrar, onCambio, onPreferencias }) {
  const { authFetch } = useAuth();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [ahora, setAhora] = useState(() => Date.now());
  const caja = useRef(null);

  const cargar = useCallback(async () => {
    try {
      const response = await authFetch('/api/notificaciones?limite=30');
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'No se pudieron cargar tus avisos.');
      setDatos(data);
      setError('');
      setAhora(Date.now());
      onCambio?.(data.noLeidas);
    } catch (e) {
      setError(e.message || 'No se pudieron cargar tus avisos.');
    }
  }, [authFetch, onCambio]);

  // Al abrirse (y cuando llega un aviso nuevo mientras está abierto) se vuelve a pedir la lista.
  useEffect(() => {
    if (!abierto) return undefined;
    const primera = setTimeout(cargar, 0);
    window.addEventListener('techlink:notificacion', cargar);
    return () => { clearTimeout(primera); window.removeEventListener('techlink:notificacion', cargar); };
  }, [abierto, cargar]);

  // Escape o tocar fuera lo cierran (la campana y el perfil tienen su propio comportamiento).
  useEffect(() => {
    if (!abierto) return undefined;
    const escape = (e) => { if (e.key === 'Escape') onCerrar(); };
    const fuera = (e) => {
      if (caja.current?.contains(e.target) || e.target.closest?.('.pt-barra')) return;
      onCerrar();
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('mousedown', fuera);
    return () => { document.removeEventListener('keydown', escape); document.removeEventListener('mousedown', fuera); };
  }, [abierto, onCerrar]);

  async function marcar(notificacion) {
    if (notificacion.leida) return;
    try {
      const response = await authFetch(`/api/notificaciones/${notificacion.id}/leida`, { method: 'POST' });
      if (!response.ok) return;
      setDatos((d) => {
        const restantes = Math.max(0, d.noLeidas - 1);
        onCambio?.(restantes);
        return { noLeidas: restantes, notificaciones: d.notificaciones.map((n) => (n.id === notificacion.id ? { ...n, leida: true } : n)) };
      });
    } catch {
      // Sin conexión: se queda como estaba.
    }
  }

  function abrir(notificacion) {
    const enlace = notificacion.enlace || '';
    const foro = /^foro:(\d+)$/.exec(enlace);
    if (foro) window.dispatchEvent(new CustomEvent('techlink:ir', { detail: { seccion: 'foro', consultaId: Number(foro[1]) } }));
    const seccion = /^seccion:(\w+)$/.exec(enlace);
    if (seccion) window.dispatchEvent(new CustomEvent('techlink:ir', { detail: { seccion: seccion[1] } }));
    const perfil = /^usuario:(\d+)$/.exec(enlace);
    if (perfil) window.dispatchEvent(new CustomEvent('techlink:perfil', { detail: { idUsuario: Number(perfil[1]) } }));
    marcar(notificacion);
    if (foro || seccion || perfil) onCerrar();
  }

  async function leerTodas() {
    try {
      const response = await authFetch('/api/notificaciones/leer-todas', { method: 'POST' });
      if (!response.ok) return;
      setDatos((d) => ({ noLeidas: 0, notificaciones: d.notificaciones.map((n) => ({ ...n, leida: true })) }));
      onCambio?.(0);
    } catch {
      // Sin conexión: se queda como estaba.
    }
  }

  if (!abierto) return null;

  const lista = datos?.notificaciones ?? [];
  const nuevas = lista.filter((n) => !n.leida);
  const anteriores = lista.filter((n) => n.leida);

  const fila = (n, i) => (
    <li key={n.id} style={{ '--i': i }}>
      <button type="button" className={`np-fila${n.leida ? '' : ' nueva'}`} onClick={() => abrir(n)}>
        {n.origenId
          ? <Avatar idUsuario={n.origenId} tieneFoto={n.origenTieneFoto} iniciales={iniciales(n.origenNombre)} tamano={46} />
          : (
            <span className="np-icono" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{DIBUJOS[n.tipo] ?? DIBUJOS.ANUNCIO}</svg>
            </span>
          )}
        <span className="np-texto">
          <strong>{n.titulo}</strong>
          <span>{limpio(n.mensaje)}</span>
          <small>{hace(n.fecha, ahora)}</small>
        </span>
        {!n.leida && <i className="np-punto" aria-label="Sin leer" />}
      </button>
    </li>
  );

  return (
    <section className="np" ref={caja} role="dialog" aria-label="Notificaciones">
      <header className="np-cab">
        <h2>Notificaciones</h2>
        <button type="button" className="np-cerrar" onClick={onCerrar} aria-label="Cerrar notificaciones">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>

      <div className="np-cuerpo">
        {error && <p className="np-vacio" role="alert">{error}</p>}
        {!error && datos === null && <p className="np-vacio">Cargando…</p>}
        {!error && datos && lista.length === 0 && <p className="np-vacio">No tienes avisos por ahora.</p>}
        {nuevas.length > 0 && (
          <>
            <div className="np-grupo">
              <h3>Nuevas <span>{datos.noLeidas}</span></h3>
              <button type="button" className="np-leer" onClick={leerTodas}>Marcar todas como leídas</button>
            </div>
            <ul>{nuevas.map(fila)}</ul>
          </>
        )}
        {anteriores.length > 0 && (
          <>
            <div className="np-grupo"><h3>Anteriores</h3></div>
            <ul>{anteriores.map(fila)}</ul>
          </>
        )}
      </div>

      <footer className="np-pie">
        <button type="button" onClick={onPreferencias}>Preferencias de avisos</button>
      </footer>
    </section>
  );
}
