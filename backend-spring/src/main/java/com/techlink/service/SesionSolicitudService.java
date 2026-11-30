package com.techlink.service;

import com.techlink.exception.SesionException;
import com.techlink.model.Notificacion;
import com.techlink.model.Sesion;
import com.techlink.repository.SesionRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

// El mentor responde las solicitudes de sesión que le hacen los estudiantes: al aceptarla queda CONFIRMADA (aparece en su calendario y
// en su sala, y a ambos les llega el aviso con el enlace); al rechazarla queda CANCELADA y el estudiante lo sabe.
@Service
public class SesionSolicitudService {

    private final SesionRepository sesionRepository;
    private final SesionService sesionService;
    private final NotificacionService notificaciones;
    private final ApplicationEventPublisher eventos;
    private final com.techlink.repository.SesionMentorBloqueoRepository bloqueoRepository;

    // El mentor todavía puede aceptar una solicitud hasta este tiempo después de la hora de inicio.
    static final int MINUTOS_DE_GRACIA = 5;

    public SesionSolicitudService(SesionRepository sesionRepository, SesionService sesionService, NotificacionService notificaciones,
                                  ApplicationEventPublisher eventos, com.techlink.repository.SesionMentorBloqueoRepository bloqueoRepository) {
        this.bloqueoRepository = bloqueoRepository;
        this.sesionRepository = sesionRepository;
        this.sesionService = sesionService;
        this.notificaciones = notificaciones;
        this.eventos = eventos;
    }

    @Transactional
    public Sesion aceptar(Integer mentorUsuarioId, Integer sesionId) {
        Sesion sesion = pendienteDelMentor(mentorUsuarioId, sesionId);
        // Se bloquea al mentor mientras responde, para que dos aceptaciones a la vez no confirmen horarios que se cruzan.
        bloqueoRepository.buscarMentorConBloqueo(sesion.getMentor().getId());
        LocalDateTime limite = LocalDateTime.of(sesion.getFecha(), sesion.getHoraInicio()).plusMinutes(MINUTOS_DE_GRACIA);
        if (!limite.isAfter(LocalDateTime.now())) {
            throw new SesionException(HttpStatus.CONFLICT, "Ya pasaron más de " + MINUTOS_DE_GRACIA + " minutos desde la hora de inicio ("
                    + sesion.getHoraInicio().format(DateTimeFormatter.ofPattern("HH:mm")) + "), por eso no puedes aceptar esta sesión. "
                    + "Recházala o pídele al estudiante que agende otra hora.");
        }
        try {
            // Mientras estaba pendiente pudo confirmarse otra sesión en ese horario.
            sesionService.validarHorarioDisponible(sesion.getMentor().getId(), sesion.getFecha(), sesion.getHoraInicio(), sesion.getHoraFin());
        } catch (IllegalArgumentException e) {
            throw new SesionException(HttpStatus.CONFLICT, "Ya tienes otra sesión confirmada en ese horario.");
        }
        sesion.setEstado(Sesion.EstadoSesion.CONFIRMADA);
        Sesion guardada = sesionRepository.save(sesion);
        // Otras solicitudes pendientes que se cruzan con este horario ya no se pueden dar: se cancelan y se avisa a cada estudiante.
        for (Sesion otra : sesionRepository.pendientesSuperpuestas(guardada.getMentor().getId(), guardada.getFecha(),
                guardada.getHoraInicio(), guardada.getHoraFin(), guardada.getId())) {
            otra.setEstado(Sesion.EstadoSesion.CANCELADA);
            sesionRepository.save(otra);
            notificaciones.crear(otra.getEstudiante().getUsuario().getId(), Notificacion.Tipo.SESION, "Ese horario ya no está disponible",
                    "El mentor aceptó otra solicitud que se cruza con tu sesión del " + otra.getFecha() + " a las "
                            + otra.getHoraInicio().format(DateTimeFormatter.ofPattern("HH:mm")) + ". Elige otro horario.",
                    "seccion:sesiones", mentorUsuarioId);
        }
        eventos.publishEvent(new SesionConfirmadaEvent(guardada.getId(), guardada.getEstudiante().getUsuario().getCorreoInstitucional(),
                guardada.getMentor().getUsuario().getCorreoInstitucional(), guardada.getFecha(), guardada.getHoraInicio(),
                guardada.getHoraFin(), guardada.getEnlaceReunion()));
        return guardada;
    }

    @Transactional
    public Sesion rechazar(Integer mentorUsuarioId, Integer sesionId) {
        Sesion sesion = pendienteDelMentor(mentorUsuarioId, sesionId);
        sesion.setEstado(Sesion.EstadoSesion.CANCELADA);
        Sesion guardada = sesionRepository.save(sesion);
        notificaciones.crear(guardada.getEstudiante().getUsuario().getId(), Notificacion.Tipo.SESION, "Solicitud de sesión rechazada",
                SalaMensajeService.nombreDe(guardada.getMentor().getUsuario()) + " no pudo aceptar la sesión del "
                        + guardada.getFecha() + ". Puedes elegir otro horario.", "seccion:sesiones", mentorUsuarioId);
        return guardada;
    }

    private Sesion pendienteDelMentor(Integer mentorUsuarioId, Integer sesionId) {
        Sesion sesion = sesionRepository.findById(sesionId)
                .filter(s -> s.getMentor().getUsuario().getId().equals(mentorUsuarioId))
                .orElseThrow(() -> new SesionException(HttpStatus.NOT_FOUND, "La solicitud no existe."));
        if (sesion.getEstado() != Sesion.EstadoSesion.PENDIENTE) {
            throw new SesionException(HttpStatus.CONFLICT, "Esa solicitud ya fue respondida.");
        }
        return sesion;
    }
}
