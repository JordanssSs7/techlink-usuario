package com.techlink.service;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.AndroidConfig;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.MessagingErrorCode;
import com.techlink.model.DispositivoPush;
import com.techlink.repository.DispositivoPushRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.FileInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// HU-39: notificaciones push a la app móvil por Firebase Cloud Messaging. Cada aviso que se crea en el centro de notificaciones
// (confirmar, reprogramar o cancelar una sesión, recordatorios de 24 horas y 1 hora, foro, charlas...) también llega al celular.
// Si no hay clave de Firebase (archivo de la cuenta de servicio), el servicio queda apagado y el resto de la aplicación funciona igual.
@Service
public class PushService {

    private static final Logger logger = LoggerFactory.getLogger(PushService.class);

    private final DispositivoPushRepository dispositivos;
    private final ExecutorService envios = Executors.newSingleThreadExecutor(r -> {
        Thread hilo = new Thread(r, "push-fcm");
        hilo.setDaemon(true);
        return hilo;
    });
    private volatile FirebaseMessaging mensajeria;

    public PushService(DispositivoPushRepository dispositivos, @Value("${techlink.push.credenciales:}") String credenciales) {
        this.dispositivos = dispositivos;
        iniciar(credenciales);
    }

    private void iniciar(String ruta) {
        if (ruta == null || ruta.isBlank() || !Files.isRegularFile(Path.of(ruta))) {
            logger.info("Notificaciones push desactivadas: no se encontró la clave de Firebase ({}).", ruta);
            return;
        }
        try (FileInputStream clave = new FileInputStream(ruta)) {
            FirebaseApp app = FirebaseApp.getApps().isEmpty()
                    ? FirebaseApp.initializeApp(FirebaseOptions.builder().setCredentials(GoogleCredentials.fromStream(clave)).build())
                    : FirebaseApp.getInstance();
            mensajeria = FirebaseMessaging.getInstance(app);
            logger.info("Notificaciones push activadas.");
        } catch (IOException | RuntimeException e) {
            logger.error("No se pudo iniciar Firebase; las notificaciones push quedan desactivadas.", e);
        }
    }

    public boolean activo() {
        return mensajeria != null;
    }

    // Registra (o traslada a esta persona) el celular. Si otra persona había iniciado sesión en él, el token pasa a la nueva.
    @Transactional
    public void registrar(Integer usuarioId, String token, String plataforma) {
        String plat = plataforma == null || plataforma.isBlank() ? "ANDROID" : plataforma.trim().toUpperCase();
        DispositivoPush d = dispositivos.findByToken(token).orElseGet(() -> new DispositivoPush(usuarioId, token, plat));
        d.setIdUsuario(usuarioId);
        d.setPlataforma(plat);
        d.setFechaActualizacion(java.time.LocalDateTime.now());
        dispositivos.save(d);
    }

    // Al cerrar sesión en la app: ese celular deja de recibir avisos de esa persona.
    @Transactional
    public void quitar(Integer usuarioId, String token) {
        dispositivos.findByToken(token).filter(d -> d.getIdUsuario().equals(usuarioId)).ifPresent(dispositivos::delete);
    }

    // Envía el aviso a todos los celulares de la persona, cuando ya se guardó lo que lo originó (así nunca se avisa de algo que se deshace).
    public void enviar(Integer usuarioId, Integer idAviso, String tipo, String titulo, String mensaje, String enlace) {
        if (mensajeria == null) {
            return;
        }
        Runnable accion = () -> envios.execute(() -> enviarAhora(usuarioId, idAviso, tipo, titulo, mensaje, enlace));
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    accion.run();
                }
            });
        } else {
            accion.run();
        }
    }

    private void enviarAhora(Integer usuarioId, Integer idAviso, String tipo, String titulo, String mensaje, String enlace) {
        List<DispositivoPush> lista = dispositivos.findByIdUsuario(usuarioId);
        for (DispositivoPush d : lista) {
            try {
                Message.Builder m = Message.builder()
                        .setToken(d.getToken())
                        .setAndroidConfig(AndroidConfig.builder().setPriority(AndroidConfig.Priority.HIGH).build())
                        .putData("id", idAviso == null ? "0" : String.valueOf(idAviso))
                        .putData("titulo", titulo == null ? "" : titulo)
                        .putData("mensaje", mensaje == null ? "" : mensaje)
                        .putData("tipo", tipo == null ? "" : tipo)
                        .putData("enlace", enlace == null ? "" : enlace);
                mensajeria.send(m.build());
            } catch (FirebaseMessagingException e) {
                if (e.getMessagingErrorCode() == MessagingErrorCode.UNREGISTERED || e.getMessagingErrorCode() == MessagingErrorCode.INVALID_ARGUMENT) {
                    // La app se desinstaló o el token venció: se olvida ese celular.
                    dispositivos.deleteByToken(d.getToken());
                } else {
                    logger.warn("No se pudo enviar la notificación push a un celular de la persona {}: {}", usuarioId, e.getMessage());
                }
            } catch (RuntimeException e) {
                logger.warn("Fallo inesperado al enviar la notificación push a la persona {}", usuarioId, e);
            }
        }
    }
}
