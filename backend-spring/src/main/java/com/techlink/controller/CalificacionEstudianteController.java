package com.techlink.controller;

import com.techlink.dto.CalificacionEstudianteResponse;
import com.techlink.dto.CalificacionPendienteResponse;
import com.techlink.dto.NotaEstudianteRequest;
import com.techlink.exception.SesionException;
import com.techlink.service.CalificacionEstudianteService;
import com.techlink.service.CalificacionMentorPendienteService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

// El mentor califica al estudiante cuando termina una sesión. Solo para mentores (403 si no).
@RestController
@RequestMapping("/api/sesiones")
public class CalificacionEstudianteController {

    private final CalificacionEstudianteService servicio;
    private final CalificacionMentorPendienteService pendientesDelEstudiante;

    public CalificacionEstudianteController(CalificacionEstudianteService servicio, CalificacionMentorPendienteService pendientesDelEstudiante) {
        this.servicio = servicio;
        this.pendientesDelEstudiante = pendientesDelEstudiante;
    }

    // Las sesiones terminadas que el mentor aún no calificó (la pantalla se las exige).
    @GetMapping("/pendientes-calificacion")
    public ResponseEntity<List<CalificacionPendienteResponse>> pendientes(@AuthenticationPrincipal Jwt jwt) {
        soloMentor(jwt);
        return ResponseEntity.ok(servicio.pendientes(Integer.valueOf(jwt.getSubject())));
    }

    // Las sesiones terminadas que el estudiante aún no calificó (a su mentor): la pantalla se las exige cuando termina la hora programada.
    @GetMapping("/pendientes-calificacion-mentor")
    public ResponseEntity<List<CalificacionPendienteResponse>> pendientesDelMentor(@AuthenticationPrincipal Jwt jwt) {
        if (!"ESTUDIANTE".equals(jwt.getClaimAsString("rol"))) {
            throw new SesionException(HttpStatus.FORBIDDEN, "No tienes permiso para esta acción.");
        }
        return ResponseEntity.ok(pendientesDelEstudiante.pendientes(Integer.valueOf(jwt.getSubject())));
    }

    // El estudiante decide si la nota que le puso su mentor se muestra en su perfil público.
    @PutMapping("/{id}/nota-en-perfil")
    public ResponseEntity<Void> notaEnPerfil(@AuthenticationPrincipal Jwt jwt, @PathVariable Integer id, @RequestBody MostrarNotaRequest request) {
        if (!"ESTUDIANTE".equals(jwt.getClaimAsString("rol"))) {
            throw new SesionException(HttpStatus.FORBIDDEN, "No tienes permiso para esta acción.");
        }
        servicio.mostrarEnPerfil(Integer.valueOf(jwt.getSubject()), id, Boolean.TRUE.equals(request.visible()));
        return ResponseEntity.noContent().build();
    }

    // Lo que manda el estudiante al elegir si muestra una nota en su perfil.
    public record MostrarNotaRequest(Boolean visible) {
    }

    @PostMapping("/{id}/calificacion-estudiante")
    public ResponseEntity<CalificacionEstudianteResponse> calificar(@AuthenticationPrincipal Jwt jwt, @PathVariable Integer id,
                                                                     @RequestBody NotaEstudianteRequest request) {
        soloMentor(jwt);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(servicio.calificar(Integer.valueOf(jwt.getSubject()), id, request.nota(), request.comentario()));
    }

    private static void soloMentor(Jwt jwt) {
        if (!"MENTOR".equals(jwt.getClaimAsString("rol"))) {
            throw new SesionException(HttpStatus.FORBIDDEN, "No tienes permiso para esta acción.");
        }
    }
}
