import './MisSesiones.css';

// La nota que el mentor le pone al estudiante va de 1 a 20 (como las notas de Tecsup). El color ayuda a leerla de un vistazo:
// de 1 a 10 desaprobado (rojo), de 11 a 13 regular (ámbar) y de 14 a 20 bien (verde).
const bandaDeNota = (n) => (n <= 10 ? 'baja' : n <= 13 ? 'media' : 'alta');

// Los números del 1 al 20 como botones: se elige uno y queda marcado con el color de su banda.
export function SelectorNota({ valor, onChange }) {
  return (
    <div className="nota-selector" role="radiogroup" aria-label="Nota de 1 a 20">
      {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" role="radio" aria-checked={valor === n} aria-label={`Nota ${n}`}
          className={`nota-num ${bandaDeNota(n)}${valor === n ? ' elegida' : ''}`} onClick={() => onChange(n)}>{n}</button>
      ))}
    </div>
  );
}

// «17 / 20» con el color de su banda.
export function NotaPildora({ valor }) {
  return <span className={`nota-pildora ${bandaDeNota(valor)}`} aria-label={`Nota ${valor} de 20`}><b>{valor}</b> / 20</span>;
}
