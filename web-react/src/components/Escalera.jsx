// Bloques que suben como escalera ("avanza"). Se arman con cuadros, como el logo, sin ilustraciones.
// Se usa en el banner del inicio del estudiante y del mentor; los estilos están en Inicio.css.
const ESCALON = [1, 2, 2, 3, 4, 4, 5];

export default function Escalera() {
  return (
    <div className="in-escalera" aria-hidden="true">
      {ESCALON.map((alto, c) => (
        <div key={c} className="in-col">
          {Array.from({ length: alto }, (_, f) => (
            <i key={f} style={{ '--d': `${c * 70 + f * 40}ms` }} className={f === alto - 1 && c === ESCALON.length - 1 ? 'cima' : ''} />
          ))}
        </div>
      ))}
    </div>
  );
}
