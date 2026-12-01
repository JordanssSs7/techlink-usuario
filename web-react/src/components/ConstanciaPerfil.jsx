import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './ConstanciaPerfil.css';
import { useAuth } from '../auth/authContext';

const fechaCorta = (f) => (f ? new Date(`${String(f).slice(0, 10)}T00:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const horas = (h) => `${Number(h).toLocaleString('es-PE', { maximumFractionDigits: 1 })} h`;

// HU-27: la constancia de mentoría en el perfil. Se muestra solo si un administrador ya la emitió.
//  - Con `idMentor` es la de otro mentor (perfil público): cualquiera puede verla completa.
//  - Con `propia` es la del mentor que inició sesión (Mis datos): además puede descargarla.
// La vista completa se abre encima de toda la pantalla (en el <body>), centrada, y se cierra con Cerrar, Esc o un clic afuera.
export default function ConstanciaPerfil({ idMentor, propia = false }) {
  const { authFetch } = useAuth();
  const [datos, setDatos] = useState(null);
  const [vista, setVista] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const urlRef = useRef(null);

  const rutaPdf = propia ? '/api/mentor/constancia/pdf' : `/api/mentores/${idMentor}/constancia/pdf`;

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const response = await authFetch(propia ? '/api/mentor/constancia' : `/api/mentores/${idMentor}/constancia`);
        const data = await response.json().catch(() => null);
        if (!response.ok || !data || !activo) return;
        // Se unifican las dos respuestas en una sola forma.
        setDatos(propia
          ? { emitida: Boolean(data.puedeDescargar), horas: data.horasTotales, fecha: data.emitidaEn, curso: data.cursoPrincipal }
          : { emitida: Boolean(data.emitida), horas: data.horas, fecha: data.fechaEmision, curso: data.cursoPrincipal });
      } catch {
        // Sin constancia visible: la tarjeta simplemente no aparece.
      }
    })();
    return () => { activo = false; };
  }, [authFetch, idMentor, propia]);

  const cerrar = useCallback(() => setVista(null), []);

  // Libera el archivo temporal al salir.
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  // Con la vista abierta: Esc la cierra y la página de atrás no se desplaza.
  useEffect(() => {
    if (!vista) return undefined;
    const escape = (e) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', escape);
    const desborde = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', escape);
      document.body.style.overflow = desborde;
    };
  }, [vista, cerrar]);

  async function pedirPdf(descargar) {
    // Solo el dueño de la constancia puede pedirla como descarga; los demás únicamente la ven.
    const response = await authFetch(`${rutaPdf}${descargar && propia ? '?descargar=true' : ''}`);
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || 'No se pudo cargar la constancia.');
    }
    return URL.createObjectURL(await response.blob());
  }

  async function verCompleta() {
    setError('');
    setOcupado(true);
    try {
      const url = await pedirPdf(false);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = url;
      setVista(url);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }

  async function descargar() {
    setError('');
    setOcupado(true);
    try {
      const url = await pedirPdf(true);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'constancia-mentoria-techlink.pdf';
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }

  if (!datos?.emitida) return null;

  return (
    <section className="cp-tarjeta" aria-labelledby={`cp-titulo-${propia ? 'propia' : idMentor}`}>
      <div className="cp-sello" aria-hidden="true">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-1.1 3 1.1 3-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1L2.7 15.5l1.1-3-1.1-3 2.8-1.6.9-3.1 3.2.3zM8.5 12l2.5 2.5 4.5-5" />
        </svg>
      </div>
      <div className="cp-texto">
        <h3 id={`cp-titulo-${propia ? 'propia' : idMentor}`}>Constancia de mentoría</h3>
        <p className="cp-sub">Mentor certificado por TechLink.</p>
        <ul className="cp-datos">
          <li><strong>{horas(datos.horas)}</strong> dictadas</li>
          {datos.curso && <li>{datos.curso}</li>}
          {datos.fecha && <li>Emitida el {fechaCorta(datos.fecha)}</li>}
        </ul>
        {error && <p className="cp-error" role="alert">{error}</p>}
      </div>
      <div className="cp-acciones">
        <button type="button" className="cp-boton primario" onClick={verCompleta} disabled={ocupado}>
          {ocupado ? 'Abriendo…' : 'Ver certificado completo'}
        </button>
        {propia && <button type="button" className="cp-boton" onClick={descargar} disabled={ocupado}>Descargar PDF</button>}
      </div>

      {vista && createPortal(
        <div className="cp-velo" role="dialog" aria-modal="true" aria-label="Constancia de mentoría" onContextMenu={propia ? undefined : (e) => e.preventDefault()} onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
          <div className="cp-modal">
            <div className="cp-modal-cab">
              <strong>Constancia de mentoría</strong>
              <div className="cp-modal-acciones">
                {propia && <button type="button" className="cp-boton primario" onClick={descargar} disabled={ocupado}>Descargar PDF</button>}
                <button type="button" className="cp-boton" onClick={cerrar}>Cerrar</button>
              </div>
            </div>
            {/* Para los demás usuarios se oculta la barra del visor (la que trae los botones de descargar e imprimir). */}
            <iframe className="cp-pdf" src={propia ? vista : `${vista}#toolbar=0&navpanes=0`} title="Constancia de mentoría en PDF" />
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
