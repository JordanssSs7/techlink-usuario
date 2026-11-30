-- Conversaciones del estudiante con el agente LlamaLink, guardadas en el servidor para que la misma lista aparezca en la web y en la app móvil.
-- "contenido" es la conversación completa en JSON (título, mensajes, si está fijada...), tal como la arma cada aplicación.
CREATE TABLE agente_chats (
    id_registro INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_chat VARCHAR(64) NOT NULL,
    contenido LONGTEXT NOT NULL,
    actualizado BIGINT NOT NULL,
    CONSTRAINT uq_agente_chat UNIQUE (id_usuario, id_chat),
    INDEX idx_agente_chat_usuario (id_usuario, actualizado)
);
