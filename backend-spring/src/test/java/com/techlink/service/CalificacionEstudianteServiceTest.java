package com.techlink.service;

import com.techlink.dto.CalificacionEstudianteResponse;
import com.techlink.dto.CalificacionPendienteResponse;
import com.techlink.exception.SesionException;
import com.techlink.model.CalificacionEstudiante;
import com.techlink.model.Sesion;
import com.techlink.repository.CalificacionEstudianteRepository;
import com.techlink.repository.SesionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static com.techlink.service.PruebaSesiones.USUARIO_ESTUDIANTE;
import static com.techlink.service.PruebaSesiones.USUARIO_MENTOR;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// El mentor califica al estudiante al terminar una sesión, y la pantalla le exige las que le faltan.
class CalificacionEstudianteServiceTest {

    private SesionRepository sesionRepository;
    private CalificacionEstudianteRepository calificacionRepository;
    private CalificacionEstudianteService servicio;

    @BeforeEach
    void preparar() {
        sesionRepository = Mockito.mock(SesionRepository.class);
        calificacionRepository = Mockito.mock(CalificacionEstudianteRepository.class);
        servicio = new CalificacionEstudianteService(sesionRepository, calificacionRepository);
        when(calificacionRepository.findBySesionId(1)).thenReturn(Optional.empty());
    }

    // Una sesión que empezó hace "horasAtras" horas y duró una hora.
    private Sesion sesion(int id, long horasAtras, Sesion.EstadoSesion estado) {
        Sesion s = PruebaSesiones.sesion(id, LocalDateTime.now().minusHours(horasAtras), 30, estado);
        when(sesionRepository.findById(id)).thenReturn(Optional.of(s));
        return s;
    }

    private static SesionException error(Runnable accion) {
        return assertThrows(SesionException.class, accion::run);
    }

    @Test
    void elMentorCalificaAlEstudianteDeUnaSesionTerminada() {
        sesion(1, 3, Sesion.EstadoSesion.CONFIRMADA);

        CalificacionEstudianteResponse r = servicio.calificar(USUARIO_MENTOR, 1, 17, "  Llegó preparado  ");

        ArgumentCaptor<CalificacionEstudiante> guardada = ArgumentCaptor.forClass(CalificacionEstudiante.class);
        verify(calificacionRepository).save(guardada.capture());
        assertEquals(17, guardada.getValue().getNota());
        assertEquals("Llegó preparado", guardada.getValue().getComentario());
        assertEquals("Llegó preparado", r.comentario());
    }

    @Test
    void elComentarioEsOpcional() {
        sesion(1, 3, Sesion.EstadoSesion.CONFIRMADA);

        assertNull(servicio.calificar(USUARIO_MENTOR, 1, 4, "   ").comentario());
    }

    @Test
    void laNotaDebeSerDe1a20() {
        for (Integer invalido : new Integer[]{null, 0, 21, -1}) {
            assertEquals(HttpStatus.BAD_REQUEST, error(() -> servicio.calificar(USUARIO_MENTOR, 1, invalido, null)).getEstado());
        }
        verify(calificacionRepository, never()).save(any());
    }

    @Test
    void noPuedeCalificarUnaSesionQueNoEsSuya() {
        sesion(1, 3, Sesion.EstadoSesion.CONFIRMADA);

        assertEquals(HttpStatus.NOT_FOUND, error(() -> servicio.calificar(USUARIO_ESTUDIANTE, 1, 5, null)).getEstado());
    }

    @Test
    void noPuedeCalificarAntesDeQueTermine() {
        sesion(1, 0, Sesion.EstadoSesion.CONFIRMADA);
        when(sesionRepository.findById(1)).thenReturn(Optional.of(
                PruebaSesiones.sesion(1, LocalDateTime.now().plusHours(2), 30, Sesion.EstadoSesion.CONFIRMADA)));

        assertEquals(HttpStatus.CONFLICT, error(() -> servicio.calificar(USUARIO_MENTOR, 1, 5, null)).getEstado());
    }

    @Test
    void noPuedeCalificarUnaSesionCancelada() {
        sesion(1, 3, Sesion.EstadoSesion.CANCELADA);

        assertEquals(HttpStatus.CONFLICT, error(() -> servicio.calificar(USUARIO_MENTOR, 1, 5, null)).getEstado());
    }

    @Test
    void noPuedeCalificarDosVeces() {
        sesion(1, 3, Sesion.EstadoSesion.CONFIRMADA);
        when(calificacionRepository.findBySesionId(1)).thenReturn(Optional.of(new CalificacionEstudiante()));

        assertEquals(HttpStatus.CONFLICT, error(() -> servicio.calificar(USUARIO_MENTOR, 1, 5, null)).getEstado());
        verify(calificacionRepository, never()).save(any());
    }

    @Test
    void laPendienteEsLaSesionTerminadaSinCalificar() {
        Sesion terminada = PruebaSesiones.sesion(1, LocalDateTime.now().minusHours(3), 30, Sesion.EstadoSesion.CONFIRMADA);
        Sesion futura = PruebaSesiones.sesion(2, LocalDateTime.now().plusHours(3), 30, Sesion.EstadoSesion.CONFIRMADA);
        Sesion cancelada = PruebaSesiones.sesion(3, LocalDateTime.now().minusHours(5), 30, Sesion.EstadoSesion.CANCELADA);
        Sesion muyAntigua = PruebaSesiones.sesion(4, LocalDateTime.now().minusDays(45), 30, Sesion.EstadoSesion.CONFIRMADA);
        when(sesionRepository.historialDeMentor(USUARIO_MENTOR)).thenReturn(List.of(terminada, futura, cancelada, muyAntigua));
        when(calificacionRepository.buscarPorSesiones(any())).thenReturn(List.of());

        List<CalificacionPendienteResponse> pendientes = servicio.pendientes(USUARIO_MENTOR);

        assertEquals(1, pendientes.size());
        assertEquals(1, pendientes.get(0).id());
    }

    @Test
    void siYaLaCalificoYaNoEsPendiente() {
        Sesion terminada = PruebaSesiones.sesion(1, LocalDateTime.now().minusHours(3), 30, Sesion.EstadoSesion.CONFIRMADA);
        when(sesionRepository.historialDeMentor(USUARIO_MENTOR)).thenReturn(List.of(terminada));
        CalificacionEstudiante hecha = new CalificacionEstudiante();
        hecha.setSesion(terminada);
        when(calificacionRepository.buscarPorSesiones(any())).thenReturn(List.of(hecha));

        assertTrue(servicio.pendientes(USUARIO_MENTOR).isEmpty());
    }
}
