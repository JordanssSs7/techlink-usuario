-- Quién genera el aviso (por ejemplo, el estudiante que pidió una sesión o la persona que respondió en el foro). Sirve para mostrar su foto de
-- perfil junto a la notificación. Es opcional: los avisos del sistema (recordatorios, anuncios) no tienen persona de origen.
ALTER TABLE notificaciones ADD COLUMN id_usuario_origen INT NULL;
