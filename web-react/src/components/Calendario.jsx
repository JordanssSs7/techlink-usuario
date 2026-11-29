import { useCallback, useEffect, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import esLocale from '@fullcalendar/core/locales/es';
import './Calendario.css';
import './CalendarioNuevo.css';
import './CalendarioFC.css';
import { useAuth } from '../auth/authContext';
import useCambiosEnVivo from '../eventos/useCambiosEnVivo';

const hora = (t) => String(t).slice(0, 5);
const aIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const largo = (d) => mayuscula(d.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }));

const VISTAS = [
  { id: 'timeGridWeek', texto: 'Semana', soloGrande: true },
  { id: 'timeGridDay', texto: 'Día' },
  { id: 'dayGridMonth', texto: 'Mes' },
  { id: 'listWeek', texto: 'Lista' }
];
// En el celular no caben siete columnas con horas: se empieza en la lista y no se ofrece la vista de semana.
const CONSULTA_MOVIL = '(max-width: 820px)';

// Ventana con el detalle de un evento. Escape o tocar el fondo la cierra.
function DetalleEvento({ evento, onCerrar }) {
  const caja = useRef(null);
  const cerrarRef = useRef(onCerrar);
  useEffect(() => { cerrarRef.current = onCerrar; });
  useEffect(() => {
    const anterior = document.activeElement;
    caja.current?.focus();
    const escape = (e) => { if (e.key === 'Escape') cerrarRef.current(); };
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('keydown', escape);
      anterior?.focus?.();
    };
  }, []);

  const esSesion = evento.tipo === 'SESION';
  return (
    <div className="ca-velo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="ca-modal" role="dialog" aria-modal="true" aria-label={evento.titulo} tabIndex={-1} ref={caja}>
        <span className={`ca-tipo ${esSesion ? 'sesion' : 'charla'}`}>{esSesion ? 'Sesión de mentoría' : 'Charla virtual'}</span>
        <h2>{evento.titulo}</h2>
        <p className="ca-modal-dato">{evento.detalle}</p>
        <p className="ca-modal-dato">{largo(deIso(evento.fecha))} · {hora(evento.horaInicio)} – {hora(evento.horaFin)}</p>
        {evento.enlace && (
          <a className="ca-modal-enlace" href={evento.enlace} target="_blank" rel="noreferrer">
            {esSesion ? 'Unirme a la reunión' : 'Abrir el enlace de la charla'}
          </a>
        )}
        {evento.enlace && <p className="ca-modal-url">{evento.enlace}</p>}
        <div className="ca-modal-botones">
          <button type="button" className="ca-boton" onClick={onCerrar}>Cerrar</button>
        </div>
      </div>
    </div>
  );
}

// El contenido de cada evento dentro del calendario: la hora, el título y el detalle (según el espacio que haya).
function ContenidoEvento({ info }) {
  const e = info.event.extendedProps.original;
  // Un evento corto (30 minutos o menos) ocupa poco alto: se muestra en una sola línea con la hora y el título.
  const minutos = info.event.end && info.event.start ? (info.event.end - info.event.start) / 60000 : 60;
  if (minutos <= 40 && info.view.type.startsWith('timeGrid')) {
    return <div className="ca-fc-evento compacto"><strong className="ca-fc-titulo">{hora(e.horaInicio)} · {e.titulo}</strong></div>;
  }
  return (
    <div className="ca-fc-evento">
      <span className="ca-fc-hora">{hora(e.horaInicio)} – {hora(e.horaFin)}</span>
      <strong className="ca-fc-titulo">{e.titulo}</strong>
      {e.detalle && <span className="ca-fc-detalle">{e.detalle}</span>}
    </div>
  );
}

// HU-26: calendario con las sesiones agendadas y las charlas inscritas. Usa FullCalendar: vista por semana con horas, por día, por mes y en lista.
// Al elegir un evento se ve su detalle y el enlace de la reunión. Las sesiones van rellenas y las charlas con borde punteado.
export default function Calendario() {
  const { authFetch, usuario } = useAuth();
  const esEstudiante = usuario.rol === 'ESTUDIANTE';
  const calendario = useRef(null);
  const vivo = useCambiosEnVivo(['sesiones', 'charlas', 'mentor', 'calendario']); // tiempo real
  const [movil, setMovil] = useState(() => window.matchMedia(CONSULTA_MOVIL).matches);
  const [vista, setVista] = useState(() => (window.matchMedia(CONSULTA_MOVIL).matches ? 'listWeek' : 'timeGridWeek'));
  const [titulo, setTitulo] = useState('');
  const [seleccionado, setSeleccionado] = useState(null);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(null);

  // FullCalendar pide los eventos del rango que está mostrando (el fin que manda es exclusivo).
  const cargarEventos = useCallback(async (info) => {
    const hasta = new Date(info.end.getFullYear(), info.end.getMonth(), info.end.getDate() - 1);
    try {
      const response = await authFetch(`/api/calendario?desde=${aIso(info.start)}&hasta=${aIso(hasta)}`);
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || '');
      setError('');
      setTotal(data.length);
      return data.map((e) => ({
        id: `${e.tipo}-${e.id}`,
        title: e.titulo,
        start: `${e.fecha}T${e.horaInicio}`,
        end: `${e.fecha}T${e.horaFin}`,
        classNames: [e.tipo === 'SESION' ? 'ca-ev-sesion' : 'ca-ev-charla'],
        extendedProps: { original: e }
      }));
    } catch (e) {
      setError(e.message || 'No se pudo cargar el calendario.');
      setTotal(0);
      return [];
    }
  }, [authFetch]);

  // Cuando cambia una sesión o una charla (por ejemplo, el mentor la reprograma), el calendario vuelve a pedir sus eventos.
  useEffect(() => {
    if (vivo > 0) calendario.current?.getApi().refetchEvents();
  }, [vivo]);

  // Si la pantalla pasa de grande a celular (o al revés), el calendario cambia de vista solo.
  useEffect(() => {
    const mq = window.matchMedia(CONSULTA_MOVIL);
    const alCambiar = (e) => {
      const v = e.matches ? 'listWeek' : 'timeGridWeek';
      setMovil(e.matches);
      setVista(v);
      calendario.current?.getApi().changeView(v);
    };
    mq.addEventListener('change', alCambiar);
    return () => mq.removeEventListener('change', alCambiar);
  }, []);

  const api = () => calendario.current?.getApi();
  const cambiarVista = (id) => { setVista(id); api()?.changeView(id); };

  return (
    <section className="ca" aria-label="Calendario">
      <div className="ca-barra">
        <div className="ca-navegar">
          <button type="button" className="ca-boton icono" onClick={() => api()?.prev()} aria-label="Anterior">‹</button>
          <button type="button" className="ca-boton" onClick={() => api()?.today()}>Hoy</button>
          <button type="button" className="ca-boton icono" onClick={() => api()?.next()} aria-label="Siguiente">›</button>
        </div>
        <h2 className="ca-rango">{titulo}</h2>
        <div className="ca-vistas" role="tablist" aria-label="Vista del calendario">
          {VISTAS.filter((v) => !(movil && v.soloGrande)).map((v) => (
            <button key={v.id} type="button" role="tab" aria-selected={vista === v.id} className={`ca-vista${vista === v.id ? ' activo' : ''}`} onClick={() => cambiarVista(v.id)}>{v.texto}</button>
          ))}
        </div>
      </div>

      <ul className="ca-leyenda" aria-label="Leyenda">
        <li><span className="ca-muestra sesion" aria-hidden="true" /> Sesión de mentoría</li>
        {esEstudiante && <li><span className="ca-muestra charla" aria-hidden="true" /> Charla virtual</li>}
      </ul>

      {error && <p className="ca-error" role="alert">{error}</p>}

      <div className="ca-fc">
        <FullCalendar
          ref={calendario}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView={vista}
          locale={esLocale}
          firstDay={1}
          headerToolbar={false}
          height="auto"
          contentHeight={movil ? 430 : 470}
          nowIndicator
          allDaySlot={false}
          slotMinTime="06:00:00"
          slotMaxTime="24:00:00"
          scrollTime="07:00:00"
          slotDuration="01:00:00"
          expandRows
          dayMaxEvents={3}
          eventDisplay="block"
          slotLabelFormat={{ hour: 'numeric', minute: '2-digit', hour12: false }}
          eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
          noEventsContent="No tienes sesiones ni charlas en este período."
          events={cargarEventos}
          datesSet={(arg) => setTitulo(mayuscula(arg.view.title))}
          eventContent={(info) => <ContenidoEvento info={info} />}
          eventClick={(info) => setSeleccionado(info.event.extendedProps.original)}
        />
      </div>

      {total === 0 && !error && (
        <p className="ca-vacio">
          No tienes {esEstudiante ? 'sesiones ni charlas' : 'sesiones'} en este período.
          {esEstudiante && ' Agenda una mentoría o inscríbete a una charla para verla aquí.'}
        </p>
      )}

      {seleccionado && <DetalleEvento evento={seleccionado} onCerrar={() => setSeleccionado(null)} />}
    </section>
  );
}
