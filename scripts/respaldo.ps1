# Respaldo de la base de datos de TechLink. Guarda un archivo .sql comprimido con la fecha y borra los de más de N días.
# Uso:   .\scripts\respaldo.ps1
# Variables (opcionales): DB_RESPALDO_USUARIO, DB_RESPALDO_CLAVE, DB_HOST, DB_NOMBRE, CARPETA_RESPALDOS, DIAS_A_GUARDAR
# Para que se haga solo cada noche: Programador de tareas de Windows -> acción "powershell -File <ruta>\scripts\respaldo.ps1".
# Importante: copia también la carpeta de respaldos a otro lugar (otro disco o la nube); un respaldo en el mismo equipo no sirve
# si el equipo falla.

$usuario = if ($env:DB_RESPALDO_USUARIO) { $env:DB_RESPALDO_USUARIO } else { 'techlink_respaldo' }
$servidor = if ($env:DB_HOST) { $env:DB_HOST } else { '127.0.0.1' }
$base = if ($env:DB_NOMBRE) { $env:DB_NOMBRE } else { 'techlink' }
$carpeta = if ($env:CARPETA_RESPALDOS) { $env:CARPETA_RESPALDOS } else { Join-Path $PSScriptRoot '..\respaldos' }
$dias = if ($env:DIAS_A_GUARDAR) { [int]$env:DIAS_A_GUARDAR } else { 14 }

New-Item -ItemType Directory -Force -Path $carpeta | Out-Null
$archivo = Join-Path $carpeta ("techlink_{0:yyyy-MM-dd_HHmm}.sql" -f (Get-Date))

# La clave va por variable de entorno para que no quede en el historial ni en la lista de procesos.
$env:MYSQL_PWD = $env:DB_RESPALDO_CLAVE
mysqldump --host=$servidor --user=$usuario --single-transaction --routines --events --default-character-set=utf8mb4 $base | Out-File -Encoding utf8 $archivo
if ($LASTEXITCODE -ne 0) { Write-Error 'El respaldo falló.'; exit 1 }

Compress-Archive -Path $archivo -DestinationPath "$archivo.zip" -Force
Remove-Item $archivo
Get-ChildItem $carpeta -Filter 'techlink_*.zip' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$dias) } | Remove-Item
Write-Output "Respaldo listo: $archivo.zip"
