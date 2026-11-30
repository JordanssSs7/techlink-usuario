package com.techlink.controller;

import com.techlink.exception.DatosInvalidosException;
import com.techlink.model.AgenteChatGuardado;
import com.techlink.repository.AgenteChatGuardadoRepository;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

// Conversaciones del estudiante con LlamaLink, guardadas en el servidor: la misma lista aparece en la web y en la app móvil.
// Cada conversación se guarda tal como la arma la aplicación (JSON con id, título, mensajes...). Solo para ESTUDIANTE (SecurityConfig).
@RestController
@RequestMapping("/api/agente/chats")
public class AgenteChatsController {

    private static final int MAX_CHATS = 50;
    private static final int MAX_BYTES = 300_000;
    private static final Pattern ID_VALIDO = Pattern.compile("[A-Za-z0-9_-]{1,64}");
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final AgenteChatGuardadoRepository repositorio;

    public AgenteChatsController(AgenteChatGuardadoRepository repositorio) {
        this.repositorio = repositorio;
    }

    // Todas las conversaciones, de la más reciente a la más antigua (un arreglo JSON).
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<String> listar(@AuthenticationPrincipal Jwt jwt) {
        List<AgenteChatGuardado> lista = repositorio.findByIdUsuarioOrderByActualizadoDesc(Integer.valueOf(jwt.getSubject()));
        return ResponseEntity.ok(lista.stream().map(AgenteChatGuardado::getContenido).collect(Collectors.joining(",", "[", "]")));
    }

    // Guarda (o reemplaza) una conversación. El cuerpo es el JSON de la conversación; su "id" debe coincidir con el de la dirección.
    @PutMapping(value = "/{idChat}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Transactional
    public ResponseEntity<Void> guardar(@AuthenticationPrincipal Jwt jwt, @PathVariable String idChat, @RequestBody String cuerpo) {
        if (!ID_VALIDO.matcher(idChat).matches() || cuerpo == null || cuerpo.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw new DatosInvalidosException(Map.of("chat", "La conversación no es válida."));
        }
        JsonNode nodo;
        try {
            nodo = JSON.readTree(cuerpo);
        } catch (RuntimeException e) {
            throw new DatosInvalidosException(Map.of("chat", "La conversación no es válida."));
        }
        if (!nodo.isObject() || !idChat.equals(nodo.path("id").asString(""))) {
            throw new DatosInvalidosException(Map.of("chat", "La conversación no es válida."));
        }
        long actualizado = nodo.path("actualizado").asLong(System.currentTimeMillis());
        Integer usuario = Integer.valueOf(jwt.getSubject());
        AgenteChatGuardado existente = repositorio.findByIdUsuarioAndIdChat(usuario, idChat).orElse(null);
        if (existente == null) {
            repositorio.save(new AgenteChatGuardado(usuario, idChat, cuerpo, actualizado));
            // Se conservan las más recientes: pasado el límite, se borran las más antiguas.
            List<AgenteChatGuardado> todas = repositorio.findByIdUsuarioOrderByActualizadoDesc(usuario);
            if (todas.size() > MAX_CHATS) {
                repositorio.deleteAll(todas.subList(MAX_CHATS, todas.size()));
            }
        } else {
            existente.setContenido(cuerpo);
            existente.setActualizado(actualizado);
            repositorio.save(existente);
        }
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{idChat}")
    @Transactional
    public ResponseEntity<Void> borrar(@AuthenticationPrincipal Jwt jwt, @PathVariable String idChat) {
        repositorio.deleteByIdUsuarioAndIdChat(Integer.valueOf(jwt.getSubject()), idChat);
        return ResponseEntity.noContent().build();
    }
}
