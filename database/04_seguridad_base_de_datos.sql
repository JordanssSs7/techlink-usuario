-- Protección de la base de datos para cuando la aplicación salga de desarrollo.
-- En desarrollo se usa "root" sin contraseña; en producción NUNCA. Este script crea dos usuarios con lo mínimo necesario.
-- Se ejecuta UNA vez, como administrador de MySQL, cambiando las dos contraseñas por claves largas y distintas:
--   mysql -u root -p < database/04_seguridad_base_de_datos.sql
--
-- Después, los servidores se configuran con variables de entorno (nunca en el repositorio):
--   Spring Boot:  DB_USER=techlink_app  DB_PASSWORD=...  (y DB_URL si el servidor no es localhost)
--   Django:       DB_USER=techlink_app  DB_PASSWORD=...  DB_HOST=...
--   Migraciones (Flyway, solo al desplegar una versión nueva): DB_USER=techlink_migraciones  DB_PASSWORD=...

-- 1) Usuario de la aplicación: lee y escribe datos, pero NO puede borrar tablas, crear usuarios ni cambiar la estructura.
--    Si el servidor de la base de datos es otro equipo, cambia 'localhost' por la dirección de los servidores de la aplicación.
CREATE USER IF NOT EXISTS 'techlink_app'@'localhost' IDENTIFIED BY 'CAMBIAR-clave-larga-1';
GRANT SELECT, INSERT, UPDATE, DELETE ON techlink.* TO 'techlink_app'@'localhost';

-- 2) Usuario de migraciones: puede cambiar la estructura de la base (solo se usa al instalar una versión nueva).
CREATE USER IF NOT EXISTS 'techlink_migraciones'@'localhost' IDENTIFIED BY 'CAMBIAR-clave-larga-2';
GRANT ALL PRIVILEGES ON techlink.* TO 'techlink_migraciones'@'localhost';

-- 3) Usuario de respaldos: solo puede leer (lo usa el script scripts/respaldo.ps1).
CREATE USER IF NOT EXISTS 'techlink_respaldo'@'localhost' IDENTIFIED BY 'CAMBIAR-clave-larga-3';
GRANT SELECT, SHOW VIEW, LOCK TABLES, TRIGGER, EVENT ON techlink.* TO 'techlink_respaldo'@'localhost';

-- 4) Quitar el acceso de "root" sin contraseña (descomenta cuando ya tengas root con contraseña):
-- ALTER USER 'root'@'localhost' IDENTIFIED BY 'CAMBIAR-clave-root';
-- DELETE FROM mysql.user WHERE User = '';

FLUSH PRIVILEGES;

-- Muchos usuarios a la vez: cada servidor abre hasta 30 conexiones (DB_POOL en Spring, más las de Django).
-- Conviene que MySQL acepte bastantes más. En my.ini / my.cnf, sección [mysqld]:
--   max_connections = 300
--   innodb_buffer_pool_size = 1G        (aprox. la mitad de la memoria del equipo si es solo para MySQL)
--   bind-address = 127.0.0.1            (la base de datos no se expone a internet; solo la ven los servidores de la aplicación)
--   require_secure_transport = ON       (si la base está en otro equipo: conexiones cifradas)
