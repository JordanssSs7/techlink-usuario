package com.techlink.dto;

import java.time.LocalDate;
import java.time.LocalTime;

// Una sesión ya terminada que todavía no se calificó. contraparte: el estudiante (si quien consulta es mentor) o el mentor (si es estudiante).
public record CalificacionPendienteResponse(
        Integer id,
        LocalDate fecha,
        LocalTime horaInicio,
        LocalTime horaFin,
        String curso,
        String contraparte
) {
}
