-- El mentor también califica al estudiante al terminar cada sesión (de 1 a 5 estrellas, con un comentario opcional).
-- Es independiente de "calificaciones" (la que el estudiante le deja al mentor y que arma su reputación): una calificación por sesión.
CREATE TABLE calificaciones_estudiante (
    id_calificacion_estudiante INT AUTO_INCREMENT PRIMARY KEY,
    id_sesion INT NOT NULL UNIQUE,
    estrellas INT NOT NULL,
    comentario VARCHAR(500) NULL,
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_calificacion_estudiante_sesion
        FOREIGN KEY (id_sesion) REFERENCES sesiones(id_sesion) ON DELETE CASCADE,
    CONSTRAINT chk_calificacion_estudiante_estrellas CHECK (estrellas BETWEEN 1 AND 5)
);
