-- La calificación del mentor al estudiante es una nota de 1 a 20 (como las notas de Tecsup), no estrellas.
-- Las que ya existieran (de 1 a 5) se convierten a la escala de 20.
-- DROP CONSTRAINT sirve tanto en MariaDB (XAMPP) como en MySQL 8; DROP CHECK solo existe en MySQL.
ALTER TABLE calificaciones_estudiante DROP CONSTRAINT chk_calificacion_estudiante_estrellas;
ALTER TABLE calificaciones_estudiante CHANGE COLUMN estrellas nota INT NOT NULL;
UPDATE calificaciones_estudiante SET nota = LEAST(nota * 4, 20);
ALTER TABLE calificaciones_estudiante ADD CONSTRAINT chk_calificacion_estudiante_nota CHECK (nota BETWEEN 1 AND 20);
