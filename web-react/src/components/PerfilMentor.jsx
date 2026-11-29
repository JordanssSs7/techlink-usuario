import { useEffect, useState } from 'react';
import './LoginForm.css';
import './PerfilMentor.css';
import { useAuth } from '../auth/authContext';
import { hora12 } from './horas';
import SelectorHora from './SelectorHora';
import PostularCurso from './PostularCurso';
import Avatar from './Avatar';
import { useFotoPropia } from './fotoPerfil';
import './PerfilPostular.css';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// "09:00:00" -> "09:00" (lo que entiende <input type="time">)
const aHora = (valor) => (valor ? String(valor).slice(0, 5) : '');

// Lista de etiquetas: se escribe y se agrega con Enter o con el botón "Agregar".
function EtiquetasInput({ id, etiqueta, valores, onChange, placeholder, error }) {
  const [texto, setTexto] = useState('');

  const agregar = () => {
    const limpio = texto.trim();
    if (limpio.length < 2) return;
    if (!valores.some((v) => v.toLowerCase() === limpio.toLowerCase())) {
      onChange([...valores, limpio]);
    }
    setTexto('');
  };

  return (
    <div className="login-field">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="mentor-etiquetas-fila">
        <input
          id={id}
          type="text"
          value={texto}
          maxLength={100}
          placeholder={placeholder}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              agregar();
            }
          }}
        />
        <button type="button" className="mentor-boton-chico" onClick={agregar}>Agregar</button>
      </div>
      {valores.length > 0 && (
        <ul className="mentor-etiquetas">
          {valores.map((v) => (
            <li key={v} className="mentor-etiqueta">
              {v}
              <button
                type="button"
                aria-label={`Quitar ${v}`}
                onClick={() => onChange(valores.filter((x) => x !== v))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <span className="login-error">{error}</span>}
    </div>
  );
}

// Pantalla del mentor (HU-05): fortalezas, cursos dominados, áreas de conocimiento y disponibilidad semanal.
export default function PerfilMentor() {
  const { authFetch, usuario } = useAuth();
  const fotoPropia = useFotoPropia();
  const [recarga, setRecarga] = useState(0); // sube al cancelar los cambios, para volver a pedir el perfil guardado
  const [misCursos, setMisCursos] = useState([]); // los cursos que ya le aprobaron (no se agregan desde aquí)
  const [especialidad, setEspecialidad] = useState('');
  const [fortalezas, setFortalezas] = useState([]);
  const [areas, setAreas] = useState([]);
  const [cursoIds, setCursoIds] = useState([]);
  const [horarios, setHorarios] = useState([]);
  const [errors, setErrors] = useState({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [sinGuardar, setSinGuardar] = useState(false); // hay cambios (por ejemplo, un horario quitado) que aún no se guardaron

  // Al abrir: catálogo de cursos y perfil que ya tenía guardado.
  useEffect(() => {
    let activo = true;
    async function cargar() {
      try {
        const respPerfil = await authFetch('/api/mentor/perfil');
        if (!respPerfil.ok) throw new Error();
        const perfil = await respPerfil.json();
        if (!activo) return;
        setMisCursos(perfil.cursos);
        setEspecialidad(perfil.especialidad ?? '');
        setFortalezas(perfil.fortalezas);
        setAreas(perfil.areas);
        setCursoIds(perfil.cursos.map((c) => c.id));
        setHorarios(perfil.disponibilidad.map((h) => ({
          diaSemana: h.diaSemana,
          horaInicio: aHora(h.horaInicio),
          horaFin: aHora(h.horaFin),
          activo: h.activo
        })));
      } catch {
        if (activo) setErrors({ global: 'No se pudo cargar tu perfil. Revisa tu conexión e inténtalo de nuevo.' });
      } finally {
        if (activo) setCargando(false);
      }
    }
    cargar();
    return () => { activo = false; };
    // authFetch cambia con la sesión; solo se carga una vez al abrir la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recarga]);

  const cancelarCambios = () => { setSinGuardar(false); setGuardado(false); setErrors({}); setRecarga((v) => v + 1); };

  const marcarCambio = () => { setGuardado(false); setSinGuardar(true); setErrors({}); };

  const cambiarHorario = (indice, cambios) => {
    marcarCambio();
    setHorarios((actuales) => actuales.map((h, i) => (i === indice ? { ...h, ...cambios } : h)));
  };

  const agregarHorario = () => {
    marcarCambio();
    setHorarios((actuales) => [...actuales, { diaSemana: '', horaInicio: '', horaFin: '', activo: true }]);
  };

  const quitarHorario = (indice) => {
    marcarCambio();
    setHorarios((actuales) => actuales.filter((_, i) => i !== indice));
  };

  // Validación en el navegador; el backend vuelve a validar todo.
  const validar = () => {
    const nuevos = {};
    horarios.forEach((h, i) => {
      if (!h.diaSemana) nuevos[`disponibilidad[${i}].horaFin`] = 'Elige el día y las horas de este horario.';
      else if (!h.horaInicio || !h.horaFin) nuevos[`disponibilidad[${i}].horaFin`] = 'Indica la hora de inicio y de fin.';
      else if (h.horaFin <= h.horaInicio) nuevos[`disponibilidad[${i}].horaFin`] = 'La hora de fin debe ser posterior a la de inicio.';
    });
    return nuevos;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const invalidos = validar();
    if (Object.keys(invalidos).length > 0) {
      setErrors(invalidos);
      return;
    }

    setGuardando(true);
    setErrors({});
    setGuardado(false);
    try {
      const response = await authFetch('/api/mentor/perfil', {
        method: 'PUT',
        body: JSON.stringify({ especialidad, fortalezas, areas, cursoIds, disponibilidad: horarios })
      });
      if (response.ok) {
        setGuardado(true);
        setSinGuardar(false);
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (response.status === 400 && data.campos) setErrors(data.campos);
      else if (response.status === 403) setErrors({ global: 'Solo los mentores pueden editar este perfil.' });
      else setErrors({ global: data.error || 'No se pudo guardar tu perfil. Inténtalo nuevamente.' });
    } catch {
      setErrors({ global: 'Error al conectar con el servidor.' });
    } finally {
      setGuardando(false);
    }
  };

  // Errores de los elementos de una lista, por ejemplo "fortalezas[0]".
  const errorDeLista = (nombre) => {
    const clave = Object.keys(errors).find((k) => k === nombre || k.startsWith(`${nombre}[`));
    return clave ? errors[clave] : null;
  };

  const nombre = [usuario.nombres, usuario.apellidos && usuario.apellidos !== '-' ? usuario.apellidos : ''].filter(Boolean).join(' ');
  const iniciales = nombre.split(' ').filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const horariosActivos = horarios.filter((h) => h.activo && h.diaSemana).length;

  return (
    // El título y la barra lateral los pone el portal del mentor; aquí va la cabecera con tus cifras y el formulario en secciones.
    <div className="pmv">
      {cargando ? (
        <p className="pmv-vacio" role="status">Cargando tu perfil…</p>
      ) : (
        <>
          <section className="pmv-hero" aria-label="Resumen de tu perfil">
            <div className="pmv-hero-id">
              <Avatar idUsuario={fotoPropia.idUsuario} tieneFoto={fotoPropia.tieneFoto} version={fotoPropia.version} iniciales={iniciales} tamano={92} insignia />
              <div>
                <p className="pmv-etiqueta">Tu perfil de mentor</p>
                <h2>{nombre}</h2>
                <p>{especialidad.trim() || 'Agrega tu especialidad para que los estudiantes te encuentren.'}</p>
              </div>
            </div>
            <ul className="pmv-cifras">
              <li><b>{misCursos.length}</b><span>{misCursos.length === 1 ? 'curso' : 'cursos'}</span></li>
              <li><b>{fortalezas.length}</b><span>{fortalezas.length === 1 ? 'fortaleza' : 'fortalezas'}</span></li>
              <li><b>{horariosActivos}</b><span>{horariosActivos === 1 ? 'horario' : 'horarios'}</span></li>
            </ul>
          </section>

          <form onSubmit={handleSubmit} noValidate onChange={marcarCambio}>
            {errors.global && <div className="login-alert" role="alert">{errors.global}</div>}
            {guardado && <div className="login-success" role="status">Perfil guardado correctamente.</div>}

            <section className="pmv-seccion" style={{ animationDelay: '0.08s' }}>
              <h3 className="pmv-titulo">Sobre ti</h3>
              <p className="pmv-sub">Lo que registres aquí se usa para recomendarte a los estudiantes.</p>

              <div className="login-field">
                <label htmlFor="especialidad">Especialidad (opcional)</label>
                <input
                  id="especialidad"
                  type="text"
                  value={especialidad}
                  maxLength={150}
                  placeholder="Ej. Backend con Java y Spring"
                  onChange={(e) => setEspecialidad(e.target.value)}
                />
                {errors.especialidad && <span className="login-error">{errors.especialidad}</span>}
              </div>

              <EtiquetasInput
                id="fortalezas"
                etiqueta="Fortalezas técnicas"
                valores={fortalezas}
                onChange={(v) => { marcarCambio(); setFortalezas(v); }}
                placeholder="Ej. Java, React, MySQL"
                error={errorDeLista('fortalezas')}
              />

              <EtiquetasInput
                id="areas"
                etiqueta="Áreas de conocimiento"
                valores={areas}
                onChange={(v) => { marcarCambio(); setAreas(v); }}
                placeholder="Ej. Backend, Bases de datos"
                error={errorDeLista('areas')}
              />
            </section>

            <section className="pmv-seccion" style={{ animationDelay: '0.14s' }}>
              <h3 className="pmv-titulo">Tus cursos</h3>
              <p className="pmv-sub">Son los cursos que un administrador te aprobó con la captura de tus notas.</p>
              {misCursos.length === 0 && <p className="pmv-vacio">Todavía no tienes cursos aprobados. Postula a uno en la sección de abajo.</p>}
              <ul className="pmv-cursos">
                {misCursos.map((curso, i) => (
                  <li key={curso.id} style={{ '--i': i }}>
                    <span>{curso.nombre}</span>
                    <span className="pmv-visto" aria-hidden="true">✓</span>
                  </li>
                ))}
              </ul>
              {errors.cursoIds && <span className="login-error">{errors.cursoIds}</span>}
            </section>

            <PostularCurso cursosPropios={misCursos.map((c) => c.id)} />

            <section className="pmv-seccion" style={{ animationDelay: '0.2s' }}>
              <h3 className="pmv-titulo">Disponibilidad semanal</h3>
              <p className="pmv-sub">Solo los horarios marcados como activos se muestran a los estudiantes.</p>
              {horarios.length === 0 && (
                <p className="pmv-vacio">Aún no tienes horarios. Agrega los días y horas en que puedes dar mentoría.</p>
              )}
              {horarios.map((h, i) => (
                <div key={i} className="mentor-horario">
                  <select
                    aria-label={`Día del horario ${i + 1}`}
                    value={h.diaSemana}
                    onChange={(e) => cambiarHorario(i, { diaSemana: Number(e.target.value) })}
                  >
                    <option value="" disabled>Elige un día</option>
                    {DIAS.map((dia, d) => <option key={dia} value={d + 1}>{dia}</option>)}
                  </select>
                  <SelectorHora etiqueta={`Hora de inicio del horario ${i + 1}`} valor={h.horaInicio}
                    onChange={(v) => cambiarHorario(i, { horaInicio: v })} />
                  <SelectorHora etiqueta={`Hora de fin del horario ${i + 1}`} valor={h.horaFin}
                    onChange={(v) => cambiarHorario(i, { horaFin: v })} />
                  <label className="mentor-activo">
                    <input
                      type="checkbox"
                      checked={h.activo}
                      onChange={(e) => cambiarHorario(i, { activo: e.target.checked })}
                    />
                    Activo
                  </label>
                  <button type="button" className="mentor-boton-chico" onClick={() => quitarHorario(i)}>Quitar</button>
                  {h.diaSemana && h.horaInicio && h.horaFin && (
                    <span className="mentor-hora12">{DIAS[h.diaSemana - 1]}: de {hora12(h.horaInicio)} a {hora12(h.horaFin)}</span>
                  )}
                  {errors[`disponibilidad[${i}].horaFin`] && (
                    <span className="login-error mentor-horario-error">{errors[`disponibilidad[${i}].horaFin`]}</span>
                  )}
                </div>
              ))}
              {errors.disponibilidad && <span className="login-error">{errors.disponibilidad}</span>}
              <button type="button" className="mentor-boton-chico mentor-agregar" onClick={agregarHorario}>
                + Agregar horario
              </button>
            </section>

            <div className={`pmv-guardar${sinGuardar ? ' cambios' : ''}`}>
              <p role="status"><i aria-hidden="true" />{sinGuardar ? 'Tienes cambios sin guardar.' : 'Todo está guardado.'}</p>
              <div>
                <button type="button" className="cancelar" onClick={cancelarCambios} disabled={!sinGuardar || guardando}>Cancelar</button>
                <button type="submit" className="guardar" disabled={guardando || !sinGuardar}>{guardando ? 'Guardando…' : 'Guardar perfil'}</button>
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
