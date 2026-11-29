package com.techlink.service;

import com.techlink.dto.CalificacionPendienteResponse;
import com.techlink.model.Calificacion;
import com.techlink.model.Sesion;
import com.techlink.repository.CalificacionRepository;
import com.techlink.repository.SesionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.time.LocalDateTime;
import java.util.List;

import static com.techlink.service.PruebaSesiones.USUARIO_ESTUDIANTE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

// El estudiante califica a su mentor cuando termina la hora programada; antes de eso todavía no se le pide.
class CalificacionMentorPendienteServiceTest {

    private SesionRepository sesionRepository;
    private CalificacionRepository calificacionRepository;
    private CalificacionMentorPendienteService servicio;

    @BeforeEach
    void preparar() {
        sesionRepository = Mockito.mock(SesionRepository.class);
        calificacionRepository = Mockito.mock(CalificacionRepository.class);
        servicio = new CalificacionMentorPendienteService(sesionRepository, calificacionRepository);
        when(calificacionRepository.buscarPorSesiones(any())).thenReturn(List.of());
    }

    @Test
    void laPendienteEsLaSesionQueYaTerminoSinCalificar() {
        Sesion terminada = PruebaSesiones.sesion(1, LocalDateTime.now().minusHours(3), 30, Sesion.EstadoSesion.CONFIRMADA);
        Sesion enCurso = PruebaSesiones.sesion(2, LocalDateTime.now().minusMinutes(10), 60, Sesion.EstadoSesion.CONFIRMADA);
        Sesion futura = PruebaSesiones.sesion(3, LocalDateTime.now().plusHours(3), 30, Sesion.EstadoSesion.CONFIRMADA);
        Sesion cancelada = PruebaSesiones.sesion(4, LocalDateTime.now().minusHours(5), 30, Sesion.EstadoSesion.CANCELADA);
        Sesion muyAntigua = PruebaSesiones.sesion(5, LocalDateTime.now().minusDays(45), 30, Sesion.EstadoSesion.CONFIRMADA);
        when(sesionRepository.historialDeEstudiante(USUARIO_ESTUDIANTE)).thenReturn(List.of(terminada, enCurso, futura, cancelada, muyAntigua));

        List<CalificacionPendienteResponse> pendientes = servicio.pendientes(USUARIO_ESTUDIANTE);

        // La que sigue en curso (todavía no pasó su hora de fin) no se pide aún.
        assertEquals(1, pendientes.size());
        assertEquals(1, pendientes.get(0).id());
    }

    @Test
    void siYaLaCalificoYaNoEsPendiente() {
        Sesion terminada = PruebaSesiones.sesion(1, LocalDateTime.now().minusHours(3), 30, Sesion.EstadoSesion.CONFIRMADA);
        when(sesionRepository.historialDeEstudiante(USUARIO_ESTUDIANTE)).thenReturn(List.of(terminada));
        Calificacion hecha = new Calificacion();
        hecha.setSesion(terminada);
        when(calificacionRepository.buscarPorSesiones(any())).thenReturn(List.of(hecha));

        assertTrue(servicio.pendientes(USUARIO_ESTUDIANTE).isEmpty());
    }
}
