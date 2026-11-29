package com.techlink.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

// Protección contra abuso y sobrecarga: limita cuántas peticiones puede hacer cada cliente por minuto (ventana fija en memoria).
//  - Con sesión iniciada, el límite es por persona (token): así 1000 estudiantes en la misma red del instituto no se estorban.
//  - Sin sesión (login, verificación de constancias, enlaces de invitado), es por dirección IP y más estricto.
// Al pasarse responde 429 con "Retry-After". Los límites se ajustan en application.properties (app.limite.*).
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class LimiteDePeticionesFilter extends OncePerRequestFilter {

    private static final long VENTANA_MS = 60_000;
    private static final int MAX_CLAVES = 100_000;

    private record Ventana(long inicio, AtomicInteger cuenta) {}

    private final ConcurrentHashMap<String, Ventana> ventanas = new ConcurrentHashMap<>();
    private final int porUsuario;
    private final int porIp;

    public LimiteDePeticionesFilter(@Value("${app.limite.por-minuto-usuario:600}") int porUsuario,
                                    @Value("${app.limite.por-minuto-ip:120}") int porIp) {
        this.porUsuario = porUsuario;
        this.porIp = porIp;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String ruta = request.getRequestURI();
        return !ruta.startsWith("/api/") || "OPTIONS".equals(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String cabecera = request.getHeader("Authorization");
        boolean conSesion = cabecera != null && cabecera.startsWith("Bearer ") && cabecera.length() > 40;
        String clave = conSesion ? "u:" + cabecera.hashCode() + ":" + cabecera.substring(cabecera.length() - 12) : "ip:" + request.getRemoteAddr();
        int limite = conSesion ? porUsuario : porIp;

        long ahora = System.currentTimeMillis();
        if (ventanas.size() > MAX_CLAVES) {
            ventanas.entrySet().removeIf(e -> ahora - e.getValue().inicio() > VENTANA_MS);
        }
        Ventana ventana = ventanas.compute(clave,
                (k, v) -> v == null || ahora - v.inicio() >= VENTANA_MS ? new Ventana(ahora, new AtomicInteger()) : v);
        int usadas = ventana.cuenta().incrementAndGet();
        if (usadas > limite) {
            long espera = Math.max(1, (VENTANA_MS - (ahora - ventana.inicio())) / 1000);
            response.setStatus(429);
            response.setHeader("Retry-After", String.valueOf(espera));
            response.setContentType("application/json;charset=UTF-8");
            response.getOutputStream().write(
                    ("{\"error\":\"Demasiadas peticiones. Espera " + espera + " segundos e intenta de nuevo.\"}").getBytes(StandardCharsets.UTF_8));
            return;
        }
        chain.doFilter(request, response);
    }
}
