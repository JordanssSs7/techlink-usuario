package com.techlink.service;

import com.techlink.dto.CalificacionPendienteResponse;
import com.techlink.model.Calificacion;
import com.techlink.model.Sesion;
import com.techlink.model.Usuario;
import com.techlink.repository.CalificacionRepository;
import com.techlink.repository.SesionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

// Cuando termina la hora programada de una sesión, el estudiante tiene que calificar a su mentor. Esta clase dice cuáles le faltan.
// Una sesión solo cuenta cuando ya pasó su hora de fin: si alguien sale antes, todavía no se le pide calificar.
@Service
public class CalificacionMentorPendienteService {

    // Solo se le exigen las sesiones recientes: las muy antiguas no lo bloquean.
    static final int DIAS_PENDIENTES = 30;

    private final SesionRepository sesionRepository;
    private final CalificacionRepository calificacionRepository;
    private final Clock reloj;

    @Autowired
    public CalificacionMentorPendienteService(SesionRepository sesionRepository, CalificacionRepository calificacionRepository) {
        this(sesionRepository, calificacionRepository, Clock.systemDefaultZone());
    }

    // El reloj se puede cambiar solo en las pruebas automáticas.
    CalificacionMentorPendienteService(SesionRepository sesionRepository, CalificacionRepository calificacionRepository, Clock reloj) {
        this.sesionRepository = sesionRepository;
        this.calificacionRepository = calificacionRepository;
        this.reloj = reloj;
    }

    // Las sesiones recientes ya terminadas que el estudiante aún no calificó, de la más antigua a la más nueva.
    @Transactional(readOnly = true)
    public List<CalificacionPendienteResponse> pendientes(Integer usuarioId) {
        LocalDateTime ahora = LocalDateTime.now(reloj);
        List<Sesion> terminadas = sesionRepository.historialDeEstudiante(usuarioId).stream()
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
                .map(Calificacion::getSesion).map(Sesion::getId)
                .collect(Collectors.toSet());
        return terminadas.stream()
                .filter(s -> !calificadas.contains(s.getId()))
                .sorted((a, b) -> LocalDateTime.of(a.getFecha(), a.getHoraFin()).compareTo(LocalDateTime.of(b.getFecha(), b.getHoraFin())))
                .map(s -> new CalificacionPendienteResponse(s.getId(), s.getFecha(), s.getHoraInicio(), s.getHoraFin(),
                        s.getCurso() == null ? null : s.getCurso().getNombre(), nombreDe(s.getMentor().getUsuario())))
                .toList();
    }

    private static String nombreDe(Usuario u) {
        String apellidos = u.getApellidos() == null || "-".equals(u.getApellidos()) ? "" : u.getApellidos();
        return (u.getNombres() + " " + apellidos).trim();
    }
}
