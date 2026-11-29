package com.techlink.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

// La calificación (una nota de 1 a 20 y un comentario opcional) que el mentor deja al estudiante al terminar una sesión.
@Entity
@Table(name = "calificaciones_estudiante")
public class CalificacionEstudiante {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_calificacion_estudiante")
    private Integer id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_sesion", nullable = false, unique = true)
    private Sesion sesion;

    @Column(nullable = false)
    private Integer nota;

    @Column(length = 500)
    private String comentario;

    // El estudiante decide si esta nota se ve en su perfil público.
    @Column(name = "visible_en_perfil", nullable = false)
    private boolean visibleEnPerfil;

    @Column(name = "fecha_creacion", nullable = false, insertable = false, updatable = false)
    private LocalDateTime fechaCreacion;

    public CalificacionEstudiante() {
    }

    public Integer getId() { return id; }

    public Sesion getSesion() { return sesion; }
    public void setSesion(Sesion sesion) { this.sesion = sesion; }

    public Integer getNota() { return nota; }
    public void setNota(Integer nota) { this.nota = nota; }

    public String getComentario() { return comentario; }
    public void setComentario(String comentario) { this.comentario = comentario; }

    public boolean isVisibleEnPerfil() { return visibleEnPerfil; }
    public void setVisibleEnPerfil(boolean visibleEnPerfil) { this.visibleEnPerfil = visibleEnPerfil; }

    public LocalDateTime getFechaCreacion() { return fechaCreacion; }
}
