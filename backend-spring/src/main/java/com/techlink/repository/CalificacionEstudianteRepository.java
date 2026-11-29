package com.techlink.repository;

import com.techlink.model.CalificacionEstudiante;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

// Calificaciones que los mentores dejan a los estudiantes.
public interface CalificacionEstudianteRepository extends JpaRepository<CalificacionEstudiante, Integer> {

    Optional<CalificacionEstudiante> findBySesionId(Integer sesionId);

    // Las notas que el estudiante eligió mostrar en su perfil, de la más reciente a la más antigua.
    @Query("SELECT c FROM CalificacionEstudiante c WHERE c.sesion.estudiante.usuario.id = :usuarioId AND c.visibleEnPerfil = true "
            + "ORDER BY c.sesion.fecha DESC, c.id DESC")
    List<CalificacionEstudiante> visiblesDe(@Param("usuarioId") Integer usuarioId);

    @Query("SELECT c FROM CalificacionEstudiante c WHERE c.sesion.id IN :ids")
    List<CalificacionEstudiante> buscarPorSesiones(@Param("ids") Collection<Integer> ids);
}
