import { useEffect, useRef, useState } from 'react';
import './Cuenta.css';
import { useAuth } from '../auth/authContext';
import Avatar from './Avatar';
import SelectorCursos from './SelectorCursos';
import PasosPostular from './PasosPostular';
import { NOTA_MINIMA } from './notaMinima';
import './PerfilPostular.css';
import './SerMentor.css';
import { useFotoPropia } from './fotoPerfil';

const MAX_ARCHIVO = 5 * 1024 * 1024;
const TIPOS = ['application/pdf', 'image/png', 'image/jpeg'];
const MAX_COMENTARIO = 500;

const tamano = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

const ESTADOS = {
  EN_REVISION: { titulo: 'En revisión', texto: 'Recibimos tu postulación y tu comprobante. Un administrador la está evaluando; te avisaremos el resultado.' },
  APROBADA: { titulo: 'Aprobada', texto: '¡Felicitaciones! Tu postulación fue aprobada. Cierra sesión y vuelve a entrar para ver tu cuenta de mentor.' },
  RECHAZADA: { titulo: 'Rechazada', texto: 'Tu postulación no fue aprobada. Puedes corregir tu comprobante y postular de nuevo.' }
};

// HU-03: un estudiante de ciclos avanzados postula a ser mentor adjuntando su comprobante de cursos aprobados
// (PDF o imagen, máximo 5 MB). Al enviarla queda «En revisión» y se le avisa que la recibimos.
export default function PostularMentor() {
  const { authFetch, usuario } = useAuth();
  const fotoPropia = useFotoPropia();
  const [estado, setEstado] = useState(null);
  const [archivo, setArchivo] = useState(null);
  const [cursoIds, setCursoIds] = useState([]); // los cursos para los que postula
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(false);
  const entrada = useRef(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const response = await authFetch('/api/postulaciones/mia');
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || '');
        if (activo) setEstado(data);
      } catch (e) {
        if (activo) setError(e.message || 'No se pudo cargar tu postulación.');
      }
    })();
    return () => { activo = false; };
  }, [authFetch]);

  const elegir = (e) => {
    const elegido = e.target.files?.[0];
    e.target.value = '';
    if (!elegido) return;
    if (!TIPOS.includes(elegido.type)) {
      setError('El comprobante debe ser un PDF, PNG o JPG.');
      return;
    }
    if (elegido.size > MAX_ARCHIVO) {
      setError('El comprobante no puede pesar más de 5 MB.');
      return;
    }
    setError('');
    setArchivo(elegido);
  };

  async function enviar(e) {
    e.preventDefault();
    if (cursoIds.length === 0) {
      setError('Elige al menos un curso para el que postulas.');
      return;
    }
    if (!archivo) {
      setError('Adjunta tu comprobante de cursos aprobados.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const formulario = new FormData();
      formulario.append('archivo', archivo);
      cursoIds.forEach((id) => formulario.append('cursoIds', id));
      if (comentario.trim()) formulario.append('comentario', comentario.trim());
      const response = await authFetch('/api/postulaciones', { method: 'POST', body: formulario });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.campos?.archivo || data.campos?.comentario || data.error || 'No se pudo enviar la postulación.');
        return;
      }
      setEstado(data);
      setArchivo(null);
      setCursoIds([]);
      setComentario('');
      setExito(true);
    } catch {
      setError('No se pudo conectar con el servidor.');
    } finally {
      setEnviando(false);
    }
  }

  if (!estado) return error ? <p className="cu-error" role="alert">{error}</p> : <p className="cu-vacio">Cargando…</p>;

  const info = ESTADOS[estado.estado];
  const iniciales = [usuario.nombres, usuario.apellidos].filter((x) => x && x !== '-').map((x) => x.trim()[0]).join('').slice(0, 2).toUpperCase();

  const hayCursos = cursoIds.length > 0;
  const faltan = [!hayCursos && 'elegir al menos un curso', !archivo && 'adjuntar tu comprobante'].filter(Boolean);

  return (
    <div className="cu ps">
      <header className="ps-hero">
        <Avatar idUsuario={fotoPropia.idUsuario} tieneFoto={fotoPropia.tieneFoto} version={fotoPropia.version}
          iniciales={iniciales} tamano={88} insignia />
        <div>
          <p className="ps-etiqueta">Acreditación</p>
          <h2>Postula para obtener tu insignia de mentor</h2>
          <p>Cuando un administrador apruebe tu postulación, el aro dorado rodeará tu foto y todos lo verán: en tu perfil público, el ranking y las recomendaciones.</p>
        </div>
      </header>

      {exito && (
        <p className="cu-aviso" role="status">
          ¡Postulación enviada! Su estado es «En revisión». Te enviamos un correo para confirmar que la recibimos.
        </p>
      )}

      {info && (
        <section className={`cu-tarjeta cu-estado ${estado.estado.toLowerCase()}`}>
          <span className="cu-insignia-estado">{info.titulo}</span>
          <p>{info.texto}</p>
          <p className="cu-sub">
            Enviada el {fecha(estado.fechaEnvio) || 'hoy'}{estado.nombreArchivo ? ` · ${estado.nombreArchivo}` : ''}
          </p>
          {estado.estado === 'RECHAZADA' && estado.motivoRevision && (
            <p className="cu-motivo"><strong>Motivo:</strong> {estado.motivoRevision}</p>
          )}
        </section>
      )}

      {!estado.puedePostular && estado.mensaje && !info && <p className="cu-aviso" role="status">{estado.mensaje}</p>}

      {estado.puedePostular && (
        <div className="ps-grid">
          <form className="ps-form" onSubmit={enviar} noValidate>
            <ol className="ps-pasos">
              <li className={`ps-paso${hayCursos ? ' listo' : ''}`}>
                <div className="ps-paso-cab">
                  <span className="ps-n" aria-hidden="true">{hayCursos ? '✓' : '1'}</span>
                  <div>
                    <h3>Elige los cursos</h3>
                    <p>Marca solo los que vas a dictar y en los que sacaste {NOTA_MINIMA} o más.</p>
                  </div>
                </div>
                <SelectorCursos elegidos={cursoIds} onChange={(ids) => { setCursoIds(ids); setError(''); }} etiqueta="Cursos para los que postulas" />
              </li>

              <li className={`ps-paso${archivo ? ' listo' : ''}`}>
                <div className="ps-paso-cab">
                  <span className="ps-n" aria-hidden="true">{archivo ? '✓' : '2'}</span>
                  <div>
                    <h3>Adjunta tu comprobante</h3>
                    <p>La captura o el PDF de tu «Concentración de calificaciones», sin editar.</p>
                  </div>
                </div>
                <input ref={entrada} type="file" accept="application/pdf,image/png,image/jpeg" className="cu-oculto" onChange={elegir} aria-label="Elegir comprobante" />
                <div className="ps-zona">
                  <button type="button" className={archivo ? 'con-archivo' : ''} onClick={() => entrada.current?.click()}>
                    <span className="ps-zona-icono" aria-hidden="true">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5" /><path d="M5 20h14" /></svg>
                    </span>
                    {archivo
                      ? <span><strong>{archivo.name}</strong><small>{tamano(archivo.size)} · toca para cambiarlo</small></span>
                      : <span><strong>Elegir comprobante</strong><small>PDF, PNG o JPG · máximo 5 MB</small></span>}
                  </button>
                  {archivo && (
                    <button type="button" className="ps-quitar" aria-label="Quitar el archivo elegido" title="Quitar archivo"
                      onClick={() => { setArchivo(null); setError(''); }}>✕</button>
                  )}
                </div>
              </li>

              <li className="ps-paso">
                <div className="ps-paso-cab">
                  <span className="ps-n" aria-hidden="true">3</span>
                  <div>
                    <h3>Agrega un comentario y envía</h3>
                    <p>Es opcional: cuéntale a quien revise algo que ayude a entender tu postulación.</p>
                  </div>
                </div>
                <textarea
                  id="po-comentario"
                  rows={3}
                  maxLength={MAX_COMENTARIO}
                  value={comentario}
                  placeholder="Por ejemplo: curso, período y cualquier aclaración."
                  aria-label="Comentario (opcional)"
                  onChange={(e) => setComentario(e.target.value)}
                />
                <p className="ps-contador">{comentario.length}/{MAX_COMENTARIO}</p>

                {error && <p className="cu-error" role="alert">{error}</p>}
                <div className="ps-enviar">
                  <p>{faltan.length > 0 ? `Te falta ${faltan.join(' y ')}.` : 'Todo listo para enviar.'}</p>
                  <button type="submit" className="ps-boton" disabled={enviando || faltan.length > 0}>{enviando ? 'Enviando…' : 'Enviar postulación'}</button>
                </div>
              </li>
            </ol>
          </form>

          <aside className="ps-lateral" aria-label="Cómo postular">
            <PasosPostular variante="linea" />
          </aside>
        </div>
      )}

      {!estado.puedePostular && estado.mensaje && info && estado.estado !== 'EN_REVISION' && estado.estado !== 'APROBADA' && (
        <p className="cu-aviso" role="status">{estado.mensaje}</p>
      )}
      {error && !estado.puedePostular && <p className="cu-error" role="alert">{error}</p>}
    </div>
  );
}
