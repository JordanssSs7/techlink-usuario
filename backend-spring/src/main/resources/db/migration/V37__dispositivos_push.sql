-- HU-39: celulares donde cada persona tiene la app TechLink instalada, para enviarle notificaciones push (Firebase).
-- Un mismo token solo pertenece a una persona a la vez: si alguien más inicia sesión en ese celular, el token cambia de dueño.
CREATE TABLE dispositivos_push (
    id_dispositivo INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    token VARCHAR(512) NOT NULL,
    plataforma VARCHAR(20) NOT NULL DEFAULT 'ANDROID',
    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_dispositivo_token UNIQUE (token(255)),
    INDEX idx_dispositivo_usuario (id_usuario)
);
