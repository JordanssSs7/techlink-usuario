import Escalera from './Escalera';
import { useEffect, useState } from 'react';
import './Inicio.css';
import './InicioMentor.css';
import imagenMentoria from '../assets/mentor-mentoria.webp';
import { useAuth } from '../auth/authContext';
import useCambiosEnVivo from '../eventos/useCambiosEnVivo';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// Una frase distinta cada día, para el mentor.
const FRASES = [
  'Enseñar es aprender dos veces: cada sesión también te hace mejor.',
  'Un buen mentor no da todas las respuestas: enseña a hacer las preguntas correctas.',
  'Hoy puedes ser el motivo por el que alguien no se rinde.',
  'Lo que hoy te parece básico, para otro estudiante es el obstáculo más grande.',
  'La paciencia también es una habilidad técnica.',
  'Compartir lo que sabes no te quita nada: lo multiplica.',
  'Un avance pequeño explicado con calma vale más que una lección apurada.',
  'Sigue siendo ese mentor que marca la diferencia: tus estudiantes lo notan, aunque no siempre lo digan.',
  'Un buen mentor no es el que más sabe, sino el que más se preocupa porque el otro aprenda.'
];
function fraseDelDia() {
  const hoy = new Date();
  const dia = Math.floor(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime() / 86400000);
  return FRASES[dia % FRASES.length];
}

const aFecha = (fecha, hora) => {
  const [a, m, d] = fecha.split('-').map(Number);
  const [h, min] = String(hora).split(':').map(Number);
  return new Date(a, m - 1, d, h, min);
};
const aIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hora = (t) => String(t).slice(0, 5);
const reducirMovimiento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// "Hoy", "Mañana" o "jueves 26 nov".
function diaLegible(inicio, ahora) {
  const base = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((base(inicio) - base(ahora)) / 86400000);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return `${DIAS[inicio.getDay()].replace(/^./, (c) => c.toUpperCase())} ${inicio.getDate()} ${MESES[inicio.getMonth()]}`;
}

async function pedir(authFetch, ruta) {
  const response = await authFetch(ruta);
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || 'error');
  return data;
}

// La hora actual, que se actualiza sola cada medio minuto: así la cuenta regresiva de la sesión está viva.
function useAhora() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  return ahora;
}

// Un número que sube desde 0 hasta su valor al aparecer.
function Numero({ valor }) {
  const [mostrado, setMostrado] = useState(() => (reducirMovimiento() ? valor : 0));
  useEffect(() => {
    if (reducirMovimiento()) return undefined;
    let cuadro;
    const inicio = performance.now();
    const paso = (t) => {
      const avance = Math.min(1, (t - inicio) / 700);
      setMostrado(Math.round(valor * (1 - (1 - avance) ** 3)));
      if (avance < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [valor]);
  return <>{reducirMovimiento() ? valor : mostrado}</>;
}

function Esqueleto({ lineas = 2 }) {
  return (
    <div className="in-esqueleto" aria-hidden="true">
      {Array.from({ length: lineas }, (_, i) => <span key={i} style={{ width: `${88 - i * 24}%` }} />)}
    </div>
  );
}

// Los siete días de la semana, con una marca en los que tienen algo: una sesión o una charla.
function SemanaTira({ ahora, sesiones, charlas, irA }) {
  const lunes = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - ((ahora.getDay() + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i));
  const hoy = aIso(ahora);
  const cuenta = (lista, d) => lista.filter((x) => x.fecha === aIso(d)).length;
  const hayAlgo = dias.some((d) => cuenta(sesiones, d) + cuenta(charlas, d) > 0);

  return (
    <>
      <ol className="in-semana" aria-label="Esta semana">
        {dias.map((d, i) => {
          const s = cuenta(sesiones, d);
          const c = cuenta(charlas, d);
          const partes = [s && `${s} ${s === 1 ? 'sesión' : 'sesiones'}`, c && `${c} ${c === 1 ? 'charla' : 'charlas'}`].filter(Boolean);
          const esHoy = aIso(d) === hoy;
          return (
            <li key={aIso(d)}>
              <button type="button" className={`in-dia${esHoy ? ' hoy' : ''}${partes.length ? ' con-algo' : ''}`} style={{ '--i': i }} onClick={() => irA('calendario')}
                title={partes.length ? `${DIAS[d.getDay()]} ${d.getDate()}: ${partes.join(', ')}` : `${DIAS[d.getDay()]} ${d.getDate()}: libre`}
                aria-label={`${DIAS[d.getDay()]} ${d.getDate()}${esHoy ? ' (hoy)' : ''}: ${partes.length ? partes.join(', ') : 'sin actividades'}`}>
                <span className="in-dia-letra">{LETRAS[i]}</span>
                <span className="in-dia-num">{d.getDate()}</span>
                <span className="in-marcas" aria-hidden="true">
                  {s > 0 && <i className="m-sesion" />}
                  {c > 0 && <i className="m-charla" />}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {hayAlgo && (
        <p className="in-leyenda" aria-hidden="true">
          <span><i className="m-sesion" /> Sesión</span>
          <span><i className="m-charla" /> Charla</span>
        </p>
      )}
    </>
  );
}

const trazo = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const IconoCalendario = () => <svg {...trazo}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>;
const IconoBarras = () => <svg {...trazo}><path d="M6 20v-7M12 20V5M18 20v-10" /></svg>;
const IconoEstrella = () => <svg {...trazo}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>;

// Inicio del mentor, con el mismo diseño que el del estudiante: una acción principal (su próxima sesión), sus números, sus próximas
// sesiones y su semana. Los bloques entran uno tras otro y los números suben.
export default function InicioMentor({ nombre, irA }) {
  const { authFetch } = useAuth();
  const vivo = useCambiosEnVivo(); // tiempo real: sube cuando alguien cambia estos datos
  const ahora = useAhora();
  const [sesiones, setSesiones] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [charlas, setCharlas] = useState([]);

  // Cada bloque se carga por separado: si uno falla, los demás se siguen viendo.
  useEffect(() => {
    let activo = true;
    const cargar = (ruta, guardar) => pedir(authFetch, ruta)
      .then((d) => activo && guardar(d))
      .catch(() => activo && guardar(false));
    cargar('/api/sesiones/historial?estado=PROGRAMADA', setSesiones);
    cargar('/api/mentor/estadisticas?meses=1', (d) => setResumen(d ? d.resumen : false));
    pedir(authFetch, '/api/charlas/mias').then((d) => activo && setCharlas(d.filter((c) => c.vigente))).catch(() => {});
    return () => { activo = false; };
  }, [authFetch, vivo]);

  const proximas = Array.isArray(sesiones)
    ? sesiones.map((s) => ({ ...s, inicio: aFecha(s.fecha, s.horaInicio), fin: aFecha(s.fecha, s.horaFin) }))
      .filter((s) => s.fin > ahora).sort((a, b) => a.inicio - b.inicio)
    : [];
  const siguiente = proximas[0];

  let subtitulo = 'Esto es lo que tienes hoy en TechLink.';
  if (sesiones !== null && sesiones !== false) {
    subtitulo = siguiente
      ? `Tu próxima sesión es ${diaLegible(siguiente.inicio, ahora).toLowerCase()} a las ${hora(siguiente.horaInicio)}.`
      : 'Completa tu perfil y tus horarios para que los estudiantes puedan agendar contigo.';
  }

  const horasTotales = resumen ? Number(resumen.horasTotales) || 0 : 0;
  const promedio = resumen && resumen.promedio != null ? String(resumen.promedio).replace('.', ',') : '–';

  return (
    <div className="in in-m">
      <header className="in-cab" style={{ '--i': 0 }}>
        <p className="in-eyebrow">Panel del mentor</p>
        <h1>Hola, <span>{nombre}</span>.</h1>
        <p className="in-sub">{subtitulo}</p>
      </header>

      {/* Banner: una invitación a revisar las sesiones, con el video que se funde con el fondo */}
      <section className="in-hero in-hero-mentor" style={{ '--i': 1 }} aria-label="Bienvenida">
        <div className="in-hero-texto">
          <p className="in-eyebrow claro">TechLink · Mentorías</p>
          <p className="in-hero-lema">Enseña. <span>Conecta.</span> <em>Inspira.</em></p>
          <p>Revisa tus sesiones y acompaña a tus estudiantes: ellos cuentan contigo.</p>
          <button type="button" className="in-boton claro" onClick={() => irA('sesiones')}>Ver mis sesiones <span aria-hidden="true" className="in-flecha-boton">→</span></button>
        </div>
        <div className="in-hero-video" aria-hidden="true">
          <video src="/videos/fondo-mentor.mp4" muted loop playsInline autoPlay={!reducirMovimiento()} preload="auto" tabIndex={-1} />
        </div>
        <Escalera />
      </section>

      <div className="im4-fila">
        {/* La imagen completa, sin marco, con la frase debajo */}
        <figure className="im4-imagen" style={{ '--i': 2 }}>
          <img src={imagenMentoria} alt="Una mentoría por videollamada entre un mentor y un estudiante" />
          <figcaption>
            <span>Para ti, mentor</span>
            <p>{fraseDelDia()}</p>
            {resumen && resumen.promedio != null && <small>Tu calificación actual es {promedio} ★. ¡Sigue así!</small>}
          </figcaption>
        </figure>

        <div className="im4-lado">
          {/* Los tres números, en cuadritos */}
          <div className="in-tarjetas im4-cuadros" style={{ '--i': 3 }}>
            <button type="button" className="in-dato" onClick={() => irA('sesiones')}>
              <span className="in-dato-icono"><IconoCalendario /></span>
              <span><strong>{sesiones ? <Numero valor={proximas.length} /> : '–'}</strong><small>Próximas sesiones</small></span>
            </button>
            <button type="button" className="in-dato" onClick={() => irA('estadisticas')}>
              <span className="in-dato-icono"><IconoBarras /></span>
              <span><strong>{resumen ? <><Numero valor={Math.round(horasTotales)} /> h</> : '–'}</strong><small>Horas de mentoría</small></span>
            </button>
            <button type="button" className="in-dato" onClick={() => irA('estadisticas')}>
              <span className="in-dato-icono"><IconoEstrella /></span>
              <span><strong>{resumen ? promedio : '–'}</strong><small>Tu calificación</small></span>
            </button>
          </div>

          {/* El calendario, pequeño */}
          <section className="in-bloque im4-semana" style={{ '--i': 4 }} aria-label="Tu semana">
            <h2>Tu semana</h2>
            {sesiones === null && <Esqueleto />}
            {sesiones === false && <p className="in-vacio">No pudimos cargar tu semana.</p>}
            {Array.isArray(sesiones) && (
              <>
                <SemanaTira ahora={ahora} sesiones={proximas} charlas={charlas} irA={irA} />
                <button type="button" className="in-enlace" onClick={() => irA('calendario')}>Ver mi calendario</button>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
