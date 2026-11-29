package com.techlink.dto;

// Lo que el mentor manda al calificar a un estudiante: una nota de 1 a 20 y un comentario opcional.
public record NotaEstudianteRequest(Integer nota, String comentario) {
}
