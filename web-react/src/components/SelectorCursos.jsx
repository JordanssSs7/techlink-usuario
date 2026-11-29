import { useEffect, useMemo, useState } from 'react';
import './SelectorCursos.css';
import { useAuth } from '../auth/authContext';

const limpiar = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Elegir cursos del catálogo sin mostrarlos todos de golpe: arriba van los que ya elegiste (con una ×), luego un buscador y una lista con su propio scroll.
// «excluir» son los que no se pueden elegir (por ejemplo, los que el mentor ya dicta).
export default function SelectorCursos({ elegidos, onChange, excluir = [], etiqueta = 'Cursos' }) {
  const { authFetch } = useAuth();
  const [catalogo, setCatalogo] = useState(null);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const response = await authFetch('/api/cursos');
        const data = await response.json().catch(() => []);
        if (activo) setCatalogo(response.ok && Array.isArray(data) ? data : []);
      } catch {
        if (activo) setCatalogo([]);
      }
    })();
    return () => { activo = false; };
  }, [authFetch]);

  const disponibles = useMemo(() => (catalogo ?? []).filter((c) => !excluir.includes(c.id)), [catalogo, excluir]);
  const visibles = useMemo(() => {
    const q = limpiar(busqueda.trim());
    return q ? disponibles.filter((c) => limpiar(c.nombre).includes(q)) : disponibles;
  }, [disponibles, busqueda]);
  const porId = (id) => disponibles.find((c) => c.id === id);

  const alternar = (id) => onChange(elegidos.includes(id) ? elegidos.filter((c) => c !== id) : [...elegidos, id]);

  return (
    <fieldset className="sc">
      <legend>{etiqueta}</legend>

      {elegidos.length > 0 && (
        <ul className="sc-elegidos" aria-label="Cursos elegidos">
          {elegidos.map((id) => porId(id) && (
            <li key={id}>
              {porId(id).nombre}
              <button type="button" onClick={() => alternar(id)} aria-label={`Quitar ${porId(id).nombre}`}>×</button>
            </li>
          ))}
        </ul>
      )}

      <label className="sc-buscar">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Busca un curso…" aria-label="Buscar un curso" />
      </label>

      <ul className="sc-lista" role="listbox" aria-multiselectable="true" aria-label={etiqueta}>
        {catalogo === null && <li className="sc-vacio">Cargando cursos…</li>}
        {catalogo && visibles.length === 0 && <li className="sc-vacio">{busqueda ? 'Ningún curso coincide con tu búsqueda.' : 'No hay más cursos disponibles.'}</li>}
        {visibles.map((curso) => {
          const marcado = elegidos.includes(curso.id);
          return (
            <li key={curso.id} role="option" aria-selected={marcado}>
              <button type="button" className={marcado ? 'marcado' : ''} onClick={() => alternar(curso.id)}>
                <span>{curso.nombre}</span>
                <i aria-hidden="true">{marcado ? '✓' : '+'}</i>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="sc-pie">{elegidos.length === 0 ? 'Aún no elegiste ningún curso.' : `${elegidos.length} ${elegidos.length === 1 ? 'curso elegido' : 'cursos elegidos'}.`} Desliza la lista para ver más.</p>
    </fieldset>
  );
}
