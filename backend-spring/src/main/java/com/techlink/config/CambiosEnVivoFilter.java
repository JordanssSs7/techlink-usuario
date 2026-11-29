package com.techlink.config;

import com.techlink.service.EventosRegistro;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

// Tiempo real: cuando alguien guarda algo (crea, edita o borra) y la petición sale bien, se les avisa a los navegadores conectados
// {"t":"cambio","r":"foro"} para que las pantallas abiertas vuelvan a pedir sus datos sin recargar. "r" es la parte de la dirección
// (foro, sesiones, charlas...). Las rutas que no cambian datos que otros vean (sesión, ticket, asistente) no avisan.
@Component
public class CambiosEnVivoFilter extends OncePerRequestFilter {

    private static final Set<String> METODOS = Set.of("POST", "PUT", "PATCH", "DELETE");
    private static final Set<String> SIN_AVISO = Set.of("auth", "eventos", "agente", "salas", "verificar");

    private final EventosRegistro registro;

    public CambiosEnVivoFilter(EventosRegistro registro) {
        this.registro = registro;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !METODOS.contains(request.getMethod()) || !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        chain.doFilter(request, response);
        if (response.getStatus() < 200 || response.getStatus() >= 300) {
            return;
        }
        String recurso = request.getRequestURI().substring("/api/".length()).split("/")[0];
        if (recurso.isEmpty() || SIN_AVISO.contains(recurso) || !recurso.matches("[a-z-]+")) {
            return;
        }
        registro.difundir("{\"t\":\"cambio\",\"r\":\"" + recurso + "\"}");
    }
}
