package com.techlink.controller;

import com.techlink.dto.PostulacionResponse;
import com.techlink.service.PostulacionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

// Un mentor que ya lo es postula para dictar otro curso (con la captura de sus notas de ese curso). Solo mentores: /api/mentor/** ya lo exige.
// Si el administrador la rechaza, sigue siendo mentor de los demás cursos.
@RestController
@RequestMapping("/api/mentor/postulaciones")
public class MentorPostulacionController {

    private final PostulacionService postulacionService;

    public MentorPostulacionController(PostulacionService postulacionService) {
        this.postulacionService = postulacionService;
    }

    // Su postulación de cursos más reciente y si puede enviar otra.
    @GetMapping("/mia")
    public ResponseEntity<PostulacionResponse> mia(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(postulacionService.estadoDeMentor(Integer.valueOf(jwt.getSubject())));
    }

    // Envía la postulación (multipart: "archivo" PDF, PNG o JPG de hasta 5 MB, "cursoIds" y un "comentario" opcional).
    @PostMapping
    public ResponseEntity<PostulacionResponse> postular(@AuthenticationPrincipal Jwt jwt,
                                                        @RequestParam("archivo") MultipartFile archivo,
                                                        @RequestParam(value = "comentario", required = false) String comentario,
                                                        @RequestParam(value = "cursoIds", required = false) List<Integer> cursoIds) {
        PostulacionResponse respuesta = postulacionService.postularCursos(Integer.valueOf(jwt.getSubject()), archivo, comentario, cursoIds);
        return ResponseEntity.status(HttpStatus.CREATED).body(respuesta);
    }
}
