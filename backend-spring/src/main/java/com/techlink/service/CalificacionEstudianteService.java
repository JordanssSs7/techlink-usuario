package com.techlink.service;

import com.techlink.dto.CalificacionEstudianteResponse;
import com.techlink.dto.CalificacionPendienteResponse;
import com.techlink.exception.SesionException;
import com.techlink.model.CalificacionEstudiante;
import com.techlink.model.Sesion;
import com.techlink.model.Usuario;
import com.techlink.repository.CalificacionEstudianteRepository;
import com.techlink.repository.SesionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

// Al terminar una sesión, el mentor califica al estudiante (una nota de 1 a 20, con un comentario opcional). La pantalla le pide hacerlo
// sí o sí: mientras tenga sesiones terminadas sin calificar, se le muestra la calificación pendiente hasta que la complete.
@Service
public class CalificacionEstudianteService {

    static final int MAX_COMENTARIO = 500;
    // Solo se le exigen las sesiones recientes: las muy antiguas no lo bloquean.
    static final int DIAS_PENDIENTES = 30;

    private final SesionRepository sesionRepository;
    private final CalificacionEstudianteRepository calificacionRepository;
    private final Clock reloj;

    @Autowired
    public CalificacionEstudianteService(SesionRepository sesionRepository, CalificacionEstudianteRepository calificacionRepository) {
        this(sesionRepository, calificacionRepository, Clock.systemDefaultZone());
    }

    // El reloj se puede cambiar solo en las pruebas automáticas.
    CalificacionEstudianteService(SesionRepository sesionRepository, CalificacionEstudianteRepository calificacionRepository, Clock reloj) {
        this.sesionRepository = sesionRepository;
        this.calificacionRepository = calificacionRepository;
        this.reloj = reloj;
    }

    @Transactional
    public CalificacionEstudianteResponse calificar(Integer usuarioId, Integer sesionId, Integer nota, String comentario) {
        if (nota == null || nota < 1 || nota > 20) {
            throw new SesionException(HttpStatus.BAD_REQUEST, "Pon una nota de 1 a 20.");
        }
        String texto = comentario == null ? "" : comentario.trim();
        if (texto.length() > MAX_COMENTARIO) {
            throw new SesionException(HttpStatus.BAD_REQUEST, "El comentario no puede superar los " + MAX_COMENTARIO + " caracteres.");
        }

        Sesion sesion = sesionRepository.findById(sesionId)
                .filter(s -> s.getMentor().getUsuario().getId().equals(usuarioId))
                .orElseThrow(() -> new SesionException(HttpStatus.NOT_FOUND, "La sesión no existe."));

        if (sesion.getEstado() != Sesion.EstadoSesion.CONFIRMADA) {
            throw new SesionException(HttpStatus.CONFLICT, "No se puede calificar una sesión cancelada o sin aceptar.");
        }
        if (LocalDateTime.now(reloj).isBefore(LocalDateTime.of(sesion.getFecha(), sesion.getHoraFin()))) {
            throw new SesionException(HttpStatus.CONFLICT, "Podrás calificar cuando termine la sesión.");
        }
        if (calificacionRepository.findBySesionId(sesionId).isPresent()) {
            throw new SesionException(HttpStatus.CONFLICT, "Ya calificaste a este estudiante en esta sesión.");
        }

        CalificacionEstudiante calificacion = new CalificacionEstudiante();
        calificacion.setSesion(sesion);
        calificacion.setNota(nota);
        calificacion.setComentario(texto.isEmpty() ? null : texto);
        calificacionRepository.save(calificacion);
        return new CalificacionEstudianteResponse(nota, calificacion.getComentario());
    }

    // El estudiante elige si la nota que le puso su mentor se ve en su perfil público.
    @Transactional
    public void mostrarEnPerfil(Integer usuarioId, Integer sesionId, boolean visible) {
        Sesion sesion = sesionRepository.findById(sesionId)
                .filter(s -> s.getEstudiante().getUsuario().getId().equals(usuarioId))
                .orElseThrow(() -> new SesionException(HttpStatus.NOT_FOUND, "La sesión no existe."));
        CalificacionEstudiante nota = calificacionRepository.findBySesionId(sesion.getId())
                .orElseThrow(() -> new SesionException(HttpStatus.NOT_FOUND, "Tu mentor todavía no puso la nota de esta sesión."));
        nota.setVisibleEnPerfil(visible);
        calificacionRepository.save(nota);
    }

    // Las sesiones recientes ya terminadas que el mentor aún no calificó, de la más antigua a la más nueva.
    @Transactional(readOnly = true)
    public List<CalificacionPendienteResponse> pendientes(Integer usuarioId) {
        LocalDateTime ahora = LocalDateTime.now(reloj);
        List<Sesion> terminadas = sesionRepository.historialDeMentor(usuarioId).stream()
                .filter(s -> s.getEstado() == Sesion.EstadoSesion.CONFIRMADA)
                .filter(s -> {
                    LocalDateTime fin = LocalDateTime.of(s.getFecha(), s.getHoraFin());
                    return !fin.isAfter(ahora) && fin.isAfter(ahora.minusDays(DIAS_PENDIENTES));
                })
                .toList();
        if (terminadas.isEmpty()) {
            return List.of();
        }
        Set<Integer> calificadas = calificacionRepository.buscarPorSesiones(terminadas.stream().map(Sesion::getId).toList()).stream()
                .map(c -> c.getSesion().getId())
                .collect(Collectors.toSet());
        return terminadas.stream()
                .filter(s -> !calificadas.contains(s.getId()))
                .sorted((a, b) -> LocalDateTime.of(a.getFecha(), a.getHoraFin()).compareTo(LocalDateTime.of(b.getFecha(), b.getHoraFin())))
                .map(s -> new CalificacionPendienteResponse(s.getId(), s.getFecha(), s.getHoraInicio(), s.getHoraFin(),
                        s.getCurso() == null ? null : s.getCurso().getNombre(), nombreDe(s.getEstudiante().getUsuario())))
                .toList();
    }

    private static String nombreDe(Usuario u) {
        String apellidos = u.getApellidos() == null || "-".equals(u.getApellidos()) ? "" : u.getApellidos();
        return (u.getNombres() + " " + apellidos).trim();
    }
}
