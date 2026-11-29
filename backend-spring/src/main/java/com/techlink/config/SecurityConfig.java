package com.techlink.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

// Seguridad. HU-01: BCrypt y registro publico. HU-02: JWT, login publico y rutas por rol. Configuracion de seguridad: BCrypt, rutas publicas/protegidas por rol, validacion de JWT y CORS para React.
@Configuration
public class SecurityConfig {

    // Codificador BCrypt para cifrar contrasenas.
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // Reglas de acceso. Sin sesiones (stateless): cada peticion se valida con su token JWT.
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                // Cabeceras de seguridad: sin adivinar el tipo de archivo, sin incrustar en otros sitios, sin enviar la direccion
                // de origen a terceros, solo HTTPS (HSTS) y cámara/micrófono únicamente para esta aplicación.
                .headers(h -> h
                        .contentTypeOptions(Customizer.withDefaults())
                        .frameOptions(f -> f.deny())
                        .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .httpStrictTransportSecurity(hsts -> hsts.includeSubDomains(true).maxAgeInSeconds(31536000))
                        .permissionsPolicyHeader(p -> p.policy("camera=(self), microphone=(self), geolocation=()")))
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Publicas: login de administradores y login con Google (HU-02).
                        .requestMatchers("/api/auth/login", "/api/auth/google").permitAll()
                        // Salud del servidor para el balanceador; el resto de metricas (actuator) solo para administradores.
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/actuator/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        // HU-08: la conexion en tiempo real de la sala virtual no lleva token: entra con un ticket de un
                        // solo uso que se pide (con token) en /api/salas/{tipo}/{id}/ticket y se canjea al conectar.
                        .requestMatchers("/ws/**").permitAll()
                        .requestMatchers("/api/charlas/invitado/**").permitAll()
                        // Ver una grabación: el <video> no puede mandar el token, así que entra con un ticket temporal.
                        .requestMatchers(HttpMethod.GET, "/api/grabaciones/ver/**").permitAll()
                        // HU-27: cualquiera puede comprobar una constancia con su codigo (el del QR), sin iniciar sesion.
                        .requestMatchers(HttpMethod.GET, "/api/verificar/**").permitAll()
                        // HU-02 - Por rol: cada panel solo para su rol (las rutas se iran creando en las siguientes HU).
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/mentor/**").hasRole("MENTOR")
                        // HU-04: el agente de IA lo usan estudiantes y mentores (un mentor tambien puede necesitar ayuda).
                        .requestMatchers("/api/agente/**").hasAnyRole("ESTUDIANTE", "MENTOR")
                        // Todo lo demas (incluido /api/auth/me) exige un token valido.
                        .anyRequest().authenticated())
                // HU-02 - OAuth2 Resource Server: valida el JWT que llega en "Authorization: Bearer <token>".
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter())));
        return http.build();
    }

    // HU-02: convierte el claim "rol" del token en la autoridad ROLE_<ROL> que usa hasRole(...).
    private JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter authorities = new JwtGrantedAuthoritiesConverter();
        authorities.setAuthoritiesClaimName("rol");
        authorities.setAuthorityPrefix("ROLE_");
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authorities);
        return converter;
    }

    // Permite que el frontend React (localhost:5173 y :3000) llame a esta API.
    @Bean
    public CorsConfigurationSource corsConfigurationSource(@Value("${app.cors.origenes}") String origenes) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of(origenes.split("\\s*,\\s*")));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
