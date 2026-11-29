-- La nota que el mentor le puso a un estudiante solo se ve en el perfil público del estudiante si él decide mostrarla («Agregar a mi perfil»).
ALTER TABLE calificaciones_estudiante ADD COLUMN visible_en_perfil TINYINT(1) NOT NULL DEFAULT 0;
