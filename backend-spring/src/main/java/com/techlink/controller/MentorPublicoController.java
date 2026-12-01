package com.techlink.controller;

import com.techlink.dto.BusquedaMentoresResponse;
import com.techlink.dto.MentorEstadisticasDtos.ConstanciaPublica;
import com.techlink.dto.MentorPerfilPublico;
import com.techlink.dto.MentorRankingItem;
import com.techlink.service.ConstanciaService;
import com.techlink.service.MentorPublicoService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

// HU-14, HU-15 y HU-16: perfil público de los mentores, su ranking y la búsqueda con filtros. Requiere el token JWT (cualquier rol).
@RestController
@RequestMapping("/api/mentores")
public class MentorPublicoController {

    private final MentorPublicoService mentorPublicoService;
    private final ConstanciaService constanciaService;

    public MentorPublicoController(MentorPublicoService mentorPublicoService, ConstanciaService constanciaService) {
        this.mentorPublicoService = mentorPublicoService;
        this.constanciaService = constanciaService;
    }

    // Ranking de mentores por promedio de estrellas y horas dictadas, con sus insignias.
    @GetMapping("/ranking")
    public ResponseEntity<List<MentorRankingItem>> ranking() {
        return ResponseEntity.ok(mentorPublicoService.ranking());
    }

    // HU-16: busca mentores por curso (?cursoId=), horario (?dia=1..7, ?desde=HH:mm, ?hasta=HH:mm) y calificación mínima
    // (?calificacionMinima=0..5). Todos son opcionales y se combinan; sin filtros devuelve el ranking completo.
    // Sin resultados, la respuesta trae un mensaje y sugerencias de qué filtro ampliar. 400 con "campos" si un filtro es inválido.
    @GetMapping("/buscar")
    public ResponseEntity<BusquedaMentoresResponse> buscar(@RequestParam(required = false) Integer cursoId,
                                                           @RequestParam(required = false) Integer dia,
                                                           @RequestParam(required = false) String desde,
                                                           @RequestParam(required = false) String hasta,
                                                           @RequestParam(required = false) Double calificacionMinima) {
        return ResponseEntity.ok(mentorPublicoService.buscar(cursoId, dia, desde, hasta, calificacionMinima));
    }

    // Perfil público: cursos dominados, promedio de estrellas, últimos comentarios e insignias. 404 si no existe.
    @GetMapping("/{id}/perfil-publico")
    public ResponseEntity<MentorPerfilPublico> perfil(@PathVariable Integer id) {
        return ResponseEntity.ok(mentorPublicoService.perfil(id));
    }

    // HU-27: si el mentor ya tiene su constancia emitida (y sus datos básicos), para mostrarla en su perfil.
    @GetMapping("/{id}/constancia")
    public ResponseEntity<ConstanciaPublica> constancia(@PathVariable Integer id) {
        return ResponseEntity.ok(constanciaService.publica(id));
    }

    // HU-27: el certificado completo en PDF, solo para VERLO desde el perfil del mentor: siempre se abre en pantalla (inline),
    // nunca se ofrece como descarga. Descargarlo es exclusivo del mentor (GET /api/mentor/constancia/pdf?descargar=true).
    // 404 si todavía no está emitido.
    @GetMapping("/{id}/constancia/pdf")
    public ResponseEntity<byte[]> constanciaPdf(@PathVariable Integer id) {
        byte[] pdf = constanciaService.pdfPublico(id);
        ContentDisposition disposicion = ContentDisposition.inline().filename("certificado-mentoria-techlink.pdf").build();
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposicion.toString())
                .body(pdf);
    }
}
