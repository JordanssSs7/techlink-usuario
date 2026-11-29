import { useCallback, useEffect, useRef, useState } from 'react';
import './PostularCurso.css';
import { useAuth } from '../auth/authContext';
import SelectorCursos from './SelectorCursos';
import PasosPostular from './PasosPostular';

const TIPOS = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_ARCHIVO = 5 * 1024 * 1024;
const MAX_COMENTARIO = 500;
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

// «Postular a otro curso»: un mentor que ya lo es puede dictar más cursos, pero para cada uno tiene que adjuntar la captura de sus notas y
// esperar que un administrador lo apruebe. Si se lo rechazan, sigue siendo mentor de los demás cursos.
export default function PostularCurso({ cursosPropios }) {
  const { authFetch } = useAuth();
  const [estado, setEstado] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [cursoIds, setCursoIds] = useState([]);
  const [archivo, setArchivo] = useState(null);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(false);
  const entrada = useRef(null);

  const cargar = useCallback(async () => {
    try {
      const response = await authFetch('/api/mentor/postulaciones/mia');
      const data = await response.json().catch(() => null);
      if (response.ok) setEstado(data);
    } catch {
      // Sin conexión: se vuelve a intentar al abrir la pantalla.
    }
  }, [authFetch]);

  useEffect(() => {
    const t = setTimeout(cargar, 0);
    return () => clearTimeout(t);
  }, [cargar]);

  const elegir = (e) => {
    const elegido = e.target.files?.[0];
    e.target.value = '';
    if (!elegido) return;
    if (!TIPOS.includes(elegido.type)) { setError('La captura debe ser un PDF, PNG o JPG.'); return; }
    if (elegido.size > MAX_ARCHIVO) { setError('El archivo no puede pesar más de 5 MB.'); return; }
    setError('');
    setArchivo(elegido);
  };

  // No es un <form> a propósito: va dentro del formulario de «Mi perfil» y un formulario dentro de otro hace que al enviar uno se envíe también el otro.
  async function enviar(e) {
    e.preventDefault();
    if (cursoIds.length === 0) { setError('Elige el curso (o los cursos) para los que postulas.'); return; }
    if (!archivo) { setError('Adjunta la captura de tus notas de ese curso.'); return; }
    setEnviando(true);
    setError('');
    try {
      const formulario = new FormData();
      formulario.append('archivo', archivo);
      cursoIds.forEach((id) => formulario.append('cursoIds', id));
      if (comentario.trim()) formulario.append('comentario', comentario.trim());
      const response = await authFetch('/api/mentor/postulaciones', { method: 'POST', body: formulario });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.campos?.cursoIds || data.campos?.archivo || data.campos?.comentario || data.error || 'No se pudo enviar la postulación.');
        return;
      }
      setEstado(data);
      setCursoIds([]);
      setArchivo(null);
      setComentario('');
      setAbierto(false);
      setExito(true);
    } catch {
      setError('No se pudo conectar con el servidor.');
    } finally {
      setEnviando(false);
    }
  }

  const enRevision = estado?.estado === 'EN_REVISION';
  const rechazada = estado?.estado === 'RECHAZADA';

  return (
    <section className="pc" aria-label="Postular a otro curso">
      <div className="pc-cab">
        <p className="pc-etiqueta">Más cursos, más estudiantes</p>
        <h3>¿Quieres dictar otro curso?</h3>
        <p>Para cada curso nuevo adjuntas la captura de tus notas y un administrador la revisa. Si no te lo aprueban, sigues siendo mentor de tus otros cursos.</p>
      </div>

      <PasosPostular compacto titulo="Cómo postular a otro curso" />

      {!enRevision && !abierto && (
        <button type="button" className="pc-boton grande" onClick={() => { setAbierto(true); setExito(false); }}>
          Postular a otro curso <span aria-hidden="true">→</span>
        </button>
      )}

      {exito && <p className="pc-aviso ok" role="status">¡Postulación enviada! Te avisamos cuando un administrador la revise.</p>}
      {enRevision && (
        <p className="pc-aviso" role="status">
          <i aria-hidden="true" />
          En revisión{estado.cursos?.length ? `: ${estado.cursos.join(', ')}` : ''}. Enviada el {fecha(estado.fechaEnvio)}.
        </p>
      )}
      {rechazada && !abierto && (
        <p className="pc-aviso mal" role="status">
          Tu última postulación{estado.cursos?.length ? ` (${estado.cursos.join(', ')})` : ''} no fue aprobada
          {estado.motivoRevision ? `: ${estado.motivoRevision}` : '.'} Puedes volver a postular.
        </p>
      )}

      {abierto && (
        <div className="pc-form">
          <SelectorCursos elegidos={cursoIds} onChange={(ids) => { setCursoIds(ids); setError(''); }} excluir={cursosPropios}
            etiqueta="Curso para el que postulas" />

          <input ref={entrada} type="file" accept="application/pdf,image/png,image/jpeg" className="pc-oculto" onChange={elegir} aria-label="Elegir captura de notas" />
          <button type="button" className="pc-archivo" onClick={() => entrada.current?.click()}>
            {archivo
              ? <><strong>{archivo.name}</strong><span>Toca para cambiarlo</span></>
              : <><strong>Adjuntar la captura de tus notas</strong><span>PDF, PNG o JPG · máximo 5 MB · debe mostrar tu nombre, el período y la nota</span></>}
          </button>

          <label htmlFor="pc-comentario">Comentario (opcional)</label>
          <textarea id="pc-comentario" rows={3} maxLength={MAX_COMENTARIO} value={comentario} onChange={(e) => setComentario(e.target.value)}
            placeholder="Algo que quieras decirle a quien revise tu postulación." />

          {error && <p className="pc-error" role="alert">{error}</p>}
          <div className="pc-acciones">
            <button type="button" className="pc-boton claro" onClick={() => { setAbierto(false); setError(''); }}>Cancelar</button>
            <button type="button" className="pc-boton" onClick={enviar} disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar postulación'}</button>
          </div>
        </div>
      )}
    </section>
  );
}
