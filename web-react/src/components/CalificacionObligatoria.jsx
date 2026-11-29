import { useCallback, useEffect, useRef, useState } from 'react';
import './MisSesiones.css';
import { useAuth } from '../auth/authContext';
import { SelectorNota } from './NotaEstudiante';

const MAX_COMENTARIO = 500;

const fechaLarga = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  const texto = new Date(a, m - 1, d).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// El mentor tiene que poner la nota (de 1 a 20) al estudiante de cada sesión que terminó: mientras le falte alguna, aparece esta ventana y no se
// puede cerrar hasta ponerla (el comentario es opcional). Si tiene varias, se le piden una tras otra, de la más antigua a la más nueva.
// Se vuelve a revisar al cambiar de sección y cada minuto, porque una sesión puede terminar mientras el mentor navega. La sala virtual (que va
// por encima) no se tapa: si se alarga la reunión, la ventana espera detrás.
export default function CalificacionObligatoria({ seccion, onCalificada }) {
  const { authFetch, usuario } = useAuth();
  const esMentor = usuario.rol === 'MENTOR';
  const [pendientes, setPendientes] = useState([]);
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const caja = useRef(null);

  const cargar = useCallback(async () => {
    try {
      const response = await authFetch(esMentor ? '/api/sesiones/pendientes-calificacion' : '/api/sesiones/pendientes-calificacion-mentor');
      if (!response.ok) return;
      const data = await response.json().catch(() => []);
      setPendientes(Array.isArray(data) ? data : []);
    } catch {
      // Sin conexión: se vuelve a intentar en el siguiente minuto.
    }
  }, [authFetch, esMentor]);

  useEffect(() => {
    const primera = setTimeout(cargar, 0);
    const id = setInterval(cargar, 60000);
    return () => { clearTimeout(primera); clearInterval(id); };
  }, [cargar, seccion]);

  const actual = pendientes[0];
  useEffect(() => { if (actual) caja.current?.focus(); }, [actual]);

  if (!actual) return null;

  async function enviar(e) {
    e.preventDefault();
    if (nota === 0) {
      setError(esMentor ? 'Elige una nota de 1 a 20 para continuar.' : 'Elige de 1 a 5 estrellas para continuar.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const response = await authFetch(`/api/sesiones/${actual.id}/${esMentor ? 'calificacion-estudiante' : 'calificacion'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(esMentor ? { nota, comentario: comentario.trim() || null } : { estrellas: nota, comentario: comentario.trim() || null })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok && response.status !== 409) {
        setError(data.error || 'No se pudo guardar la calificación.');
        return;
      }
      setPendientes((lista) => lista.slice(1));
      setNota(0);
      setComentario('');
      onCalificada?.();
    } catch {
      setError('No se pudo conectar con el servidor.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="ms-velo cal-obl-velo" role="presentation">
      <form className="ms-modal cal-obl" role="dialog" aria-modal="true" aria-labelledby="cal-obl-titulo" tabIndex={-1} ref={caja} onSubmit={enviar}>
        <p className="cal-obl-cuenta">
          <i aria-hidden="true" />
          {pendientes.length === 1 ? `Te falta 1 ${esMentor ? 'nota' : 'calificación'}` : `Te faltan ${pendientes.length} ${esMentor ? 'notas' : 'calificaciones'}`}
        </p>
        <h2 id="cal-obl-titulo">{esMentor ? 'Pon la nota a tu estudiante' : 'Califica a tu mentor'}</h2>
        <p className="ms-modal-sub">
          {esMentor ? 'Tu sesión terminó. Antes de seguir, pon una nota de 1 a 20 a ' : 'Tu sesión terminó. Antes de seguir, cuéntanos cómo te fue con '}<strong>{actual.contraparte}</strong>
          {' '}en {actual.curso || 'la mentoría'} · {fechaLarga(actual.fecha)}.
        </p>

        {esMentor ? (
          <SelectorNota valor={nota} onChange={(n) => { setNota(n); setError(''); }} />
        ) : (
          <div className="ms-selector" role="radiogroup" aria-label="Estrellas">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}`}
                className={n <= nota ? 'llena' : ''} onClick={() => { setNota(n); setError(''); }}>★</button>
            ))}
          </div>
        )}

        <label htmlFor="cal-obl-comentario">Comentario (opcional)</label>
        <textarea id="cal-obl-comentario" rows={3} maxLength={MAX_COMENTARIO} value={comentario}
          placeholder={esMentor ? '¿Llegó preparado? ¿Qué puede reforzar?' : '¿Cómo te ayudó el mentor?'} onChange={(e) => setComentario(e.target.value)} />
        <p className="ms-contador">{comentario.length}/{MAX_COMENTARIO}</p>

        {error && <p className="ms-error" role="alert">{error}</p>}
        <div className="ms-modal-botones">
          <button type="submit" className="ms-boton primario" disabled={enviando}>{enviando ? 'Guardando…' : esMentor ? 'Guardar nota' : 'Enviar calificación'}</button>
        </div>
      </form>
    </div>
  );
}
