import { useEffect, useState } from 'react';

// Aviso en el navegador de que algo cambió en el servidor (lo guardó otra persona, o esta misma en otra pantalla).
export const EVENTO_CAMBIO = 'techlink:cambio';

// Tiempo real para una pantalla: devuelve un número que sube cada vez que cambian datos de esos recursos ("foro", "sesiones"...;
// sin lista, con cualquier cambio). Se agrega a las dependencias del efecto que pide los datos, y la pantalla se actualiza sola.
export default function useCambiosEnVivo(recursos) {
  const [cambios, setCambios] = useState(0);
  const clave = recursos ? recursos.join(',') : '';

  useEffect(() => {
    const lista = clave ? clave.split(',') : null;
    let temporizador = null;
    const alCambiar = (evento) => {
      const recurso = evento.detail?.r;
      if (lista && recurso && !lista.includes(recurso)) return;
      // Varios avisos seguidos se juntan en una sola actualización.
      clearTimeout(temporizador);
      temporizador = setTimeout(() => setCambios((n) => n + 1), 250);
    };
    window.addEventListener(EVENTO_CAMBIO, alCambiar);
    return () => {
      clearTimeout(temporizador);
      window.removeEventListener(EVENTO_CAMBIO, alCambiar);
    };
  }, [clave]);

  return cambios;
}
