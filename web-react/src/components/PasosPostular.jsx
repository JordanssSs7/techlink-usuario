import './PerfilPostular.css';
import { NOTA_MINIMA } from './notaMinima';

const PASOS = [
  {
    titulo: 'Entra a tu cuenta de alumno',
    texto: <>Ingresa a <a href="https://sis.tecsup.edu.pe/Alumnos/Login" target="_blank" rel="noopener noreferrer">sis.tecsup.edu.pe</a> con tu usuario de Tecsup.</>
  },
  {
    titulo: 'Abre «Concentración de calificaciones»',
    texto: <>Ve a la sección <strong>Consultas</strong> y elige <strong>Concentración de calificaciones</strong>.</>
  },
  {
    titulo: 'Toma la captura o descarga el PDF',
    texto: <>Busca el período del curso que quieres enseñar. Basta con los cursos que vas a dictar, no todos. En cada uno tu nota final debe ser de <strong>{NOTA_MINIMA} o más</strong> (de 0 a 20).</>
  },
  {
    titulo: 'Súbelo aquí y envía',
    texto: <>Adjunta la imagen (JPG o PNG) o el PDF, añade un comentario si quieres y pulsa «Enviar postulación».</>
  }
];

// Las indicaciones de cómo postular, en una franja oscura de cuatro pasos (las mismas para el estudiante que postula a mentor y para el mentor
// que postula a otro curso). Cada paso reacciona al pasar el mouse.
export default function PasosPostular({ titulo = '¿Cómo postular?', compacto = false, variante = 'tarjetas' }) {
  return (
    <section className={`pp${compacto ? ' compacto' : ''}${variante === 'linea' ? ' linea' : ''}`} aria-label={titulo}>
      <h3 className="pp-titulo">{titulo}</h3>
      <ol className="pp-lista">
        {PASOS.map((p, n) => (
          <li key={p.titulo} style={{ '--i': n }}>
            <span className="pp-num" aria-hidden="true">{n + 1}</span>
            <strong>{p.titulo}</strong>
            <p>{p.texto}</p>
          </li>
        ))}
      </ol>
      <p className="pp-importante">
        <strong>Importante:</strong> solo puedes ser mentor de cursos aprobados con nota {NOTA_MINIMA} o más. La captura debe mostrar tu nombre, el período y la nota,
        y tiene que ser una imagen sin editar: un administrador la compara con tu cuenta.
      </p>
    </section>
  );
}
