package com.techlink.repository;

import com.techlink.model.AgenteChatGuardado;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

// Conversaciones guardadas del agente, por estudiante.
public interface AgenteChatGuardadoRepository extends JpaRepository<AgenteChatGuardado, Integer> {

    List<AgenteChatGuardado> findByIdUsuarioOrderByActualizadoDesc(Integer idUsuario);

    Optional<AgenteChatGuardado> findByIdUsuarioAndIdChat(Integer idUsuario, String idChat);

    long deleteByIdUsuarioAndIdChat(Integer idUsuario, String idChat);

    long countByIdUsuario(Integer idUsuario);
}
