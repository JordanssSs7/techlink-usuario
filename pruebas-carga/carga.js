// Prueba de carga con k6 (https://k6.io): simula estudiantes usando la aplicación a la vez.
// Instalar k6 (Windows):  winget install k6
// Ejecutar (con el backend encendido y un token de un estudiante de prueba):
//   k6 run -e API=http://localhost:8080 -e TOKEN=<token> pruebas-carga/carga.js
// Por defecto sube de 0 a 1000 personas en 2 minutos, se mantiene 3 minutos y baja. Cada persona hace lo que haría un
// estudiante: abrir el inicio, el foro, sus sesiones y las notificaciones, con pausas entre pantallas.
// Qué mirar al terminar: http_req_failed (errores, debe ser < 1 %), http_req_duration p(95) (< 800 ms) y
// que el servidor no responda 429 (si responde, sube app.limite.* o revisa que el token sea de una sola persona).
// Mientras corre, abre /actuator/metrics (como administrador) para ver hikaricp.connections.active y jvm.memory.used.
// Nota: con un solo TOKEN todas las personas simuladas comparten el límite por usuario; para una prueba realista usa varios
// tokens o sube temporalmente LIMITE_USUARIO_MIN.
import http from 'k6/http';
import { check, sleep } from 'k6';

const API = __ENV.API || 'http://localhost:8080';
const TOKEN = __ENV.TOKEN || '';
const OBJETIVO = Number(__ENV.USUARIOS || 1000);

export const options = {
  stages: [
    { duration: '2m', target: OBJETIVO },
    { duration: '3m', target: OBJETIVO },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
  },
};

const cabeceras = { headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } };

export default function () {
  const rutas = ['/api/auth/me', '/api/notificaciones/resumen', '/api/foro/consultas', '/api/sesiones/historial', '/api/charlas/recomendadas', '/api/metas'];
  for (const ruta of rutas) {
    const r = http.get(`${API}${ruta}`, cabeceras);
    check(r, { [`${ruta} responde`]: (x) => x.status === 200 });
    sleep(1 + Math.random() * 3);
  }
}
