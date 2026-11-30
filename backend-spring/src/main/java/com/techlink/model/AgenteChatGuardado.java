package com.techlink.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// Una conversación del estudiante con LlamaLink, guardada para verla igual en la web y en la app móvil.
@Entity
@Table(name = "agente_chats")
public class AgenteChatGuardado {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_registro")
    private Integer id;

    @Column(name = "id_usuario", nullable = false)
    private Integer idUsuario;

    @Column(name = "id_chat", nullable = false, length = 64)
    private String idChat;

    @Column(nullable = false, columnDefinition = "LONGTEXT")
    private String contenido;

    @Column(nullable = false)
    private Long actualizado;

    protected AgenteChatGuardado() {
    }

    public AgenteChatGuardado(Integer idUsuario, String idChat, String contenido, Long actualizado) {
        this.idUsuario = idUsuario;
        this.idChat = idChat;
        this.contenido = contenido;
        this.actualizado = actualizado;
    }

    public Integer getId() { return id; }
    public Integer getIdUsuario() { return idUsuario; }
    public String getIdChat() { return idChat; }
    public String getContenido() { return contenido; }
    public void setContenido(String contenido) { this.contenido = contenido; }
    public Long getActualizado() { return actualizado; }
    public void setActualizado(Long actualizado) { this.actualizado = actualizado; }
}
