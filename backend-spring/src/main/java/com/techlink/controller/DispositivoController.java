package com.techlink.controller;

import com.techlink.exception.DatosInvalidosException;
import com.techlink.service.PushService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

// HU-39: la app móvil registra el token de Firebase de su celular para recibir notificaciones push, y lo quita al cerrar sesión.
@RestController
@RequestMapping("/api/dispositivos")
public class DispositivoController {

    private final PushService push;

    public DispositivoController(PushService push) {
        this.push = push;
    }

    // Body: { "token": "...", "plataforma": "ANDROID" }
    @PostMapping
    public ResponseEntity<Void> registrar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, String> cuerpo) {
        push.registrar(Integer.valueOf(jwt.getSubject()), token(cuerpo), cuerpo.get("plataforma"));
        return ResponseEntity.noContent().build();
    }

    // Body: { "token": "..." }
    @DeleteMapping
    public ResponseEntity<Void> quitar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, String> cuerpo) {
        push.quitar(Integer.valueOf(jwt.getSubject()), token(cuerpo));
        return ResponseEntity.noContent().build();
    }

    private static String token(Map<String, String> cuerpo) {
        String token = cuerpo.get("token");
        if (token == null || token.isBlank() || token.length() > 512) {
            throw new DatosInvalidosException(Map.of("token", "El token del dispositivo no es válido."));
        }
        return token.trim();
    }
}
