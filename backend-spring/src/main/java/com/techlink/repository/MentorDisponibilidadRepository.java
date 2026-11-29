package com.techlink.repository;

import com.techlink.model.MentorDisponibilidad;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

// HU-05: acceso a los horarios del mentor. Lo usan tambien HU-04 (emparejamiento) y HU-07 (agendar).
public interface MentorDisponibilidadRepository extends JpaRepository<MentorDisponibilidad, Integer> {

    // Solo los horarios activos, ordenados por dia y hora.
    List<MentorDisponibilidad> findByMentorIdAndActivoTrueOrderByDiaSemanaAscHoraInicioAsc(Integer idMentor);

    // Al quitar un horario, las sesiones ya agendadas en él se conservan pero sin franja (id_disponibilidad es nulo en las de seguimiento).
    // Sin esto la base rechaza borrar el horario porque las sesiones lo referencian.
    @Modifying(flushAutomatically = true, clearAutomatically = false)
    @Query("UPDATE Sesion s SET s.disponibilidad = null WHERE s.disponibilidad.id = :idDisponibilidad")
    void desvincularSesiones(@Param("idDisponibilidad") Integer idDisponibilidad);
}
