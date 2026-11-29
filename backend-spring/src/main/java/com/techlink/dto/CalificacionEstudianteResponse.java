package com.techlink.dto;

// Lo que se devuelve cuando el mentor califica a un estudiante.
public record CalificacionEstudianteResponse(Integer nota, String comentario) {
}
