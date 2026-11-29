-- Los cursos que se piden en cada postulación. Sirve para dos casos:
--  - la postulación inicial a mentor (el estudiante dice para qué cursos postula y adjunta la captura de sus notas);
--  - un mentor que ya lo es y quiere dictar otro curso: postula solo a ese curso, con su captura. Si el administrador la rechaza, sigue siendo
--    mentor de los demás cursos.
-- Al aprobar la postulación, el administrador agrega esos cursos a "mentor_cursos". Un mentor ya no puede agregarse cursos por su cuenta.
CREATE TABLE postulacion_cursos (
    id_postulacion INT NOT NULL,
    id_curso INT NOT NULL,
    PRIMARY KEY (id_postulacion, id_curso),
    FOREIGN KEY (id_postulacion) REFERENCES postulaciones(id_postulacion) ON DELETE CASCADE,
    FOREIGN KEY (id_curso) REFERENCES cursos(id_curso)
);
