# Tres Apache en Docker con Nginx nativo

Guía reproducible del laboratorio HTTP, Grupo 2. El responsable del laboratorio completó la instalación, el despliegue y las pruebas en Ubuntu; las [evidencias 16 a 25](../../evidencias/docker-proxy/README.md) documentan los resultados observables y sus límites. La auditoría inicial permanece como evidencia histórica independiente. Esta guía conserva los procedimientos para reproducir la instalación; no es un registro de ejecución de cada comando.

## Arquitectura y decisiones

| URL desde Windows | Backend local de Ubuntu | Identidad |
|---|---|---|
| `http://192.168.56.101/` | Página de Nginx | Enlaces a los tres servicios |
| `http://192.168.56.101/apache1/` | `127.0.0.1:8081` → contenedor:80 | Apache 1 |
| `http://192.168.56.101/apache2/` | `127.0.0.1:8082` → contenedor:80 | Apache 2 |
| `http://192.168.56.101/apache3/` | `127.0.0.1:8083` → contenedor:80 | Apache 3 |

- Un proyecto Compose (`rcd-http`), tres contenedores y contenido independiente. No hay balanceo: cada ruta selecciona un servidor concreto.
- Imagen oficial `httpd:2.4.71`, fijada al digest multiarquitectura `sha256:eef26a140e2817b6d9fa9b9eba883eb79b5a40032ca988503c8f7e40f90d0959`, consultado en el registro durante la preparación local. No se construyen imágenes propias.
- Contenido montado en `/usr/local/apache2/htdocs` como solo lectura. Compose falla si falta el directorio de origen, en lugar de crearlo vacío.
- `restart: unless-stopped` y Docker habilitado con systemd. Un contenedor detenido explícitamente permanece detenido; usar `compose start` para devolverlo al servicio antes de probar un reinicio.
- Nginx escucha en IPv4, puerto 80; retira `/apacheN/` al enviar la petición al backend. Las rutas sin barra final redirigen a su variante con barra. No se publica 443.
- Apache 1 conserva `/auditoria/ejemplo.txt`, sin índice, para comparar el listado de directorios antes y después del futuro hardening. Su acceso externo es `/apache1/auditoria/`. Es un recurso equivalente; no modifica `/var/www/html/auditoria/` del Apache nativo.
- Se conservan los valores predeterminados de seguridad de la imagen: esta entrega no aplica hardening. Docker administra sus reglas de red habituales; no se configuran políticas UFW, nftables ni iptables manuales.

## Dependencias y límites

Ubuntu: `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-compose-plugin`, `nginx`, `curl`, `ca-certificates`, Bash, systemd y `ss` (paquete `iproute2`). Docker Engine debe ser 28 o superior por el requisito de publicación exclusiva en localhost. Windows: PowerShell, OpenSSH, `curl.exe` y **Nmap obligatorio**. Git Bash permite revisar la sintaxis desde Windows.

La auditoría identifica Ubuntu 26.04.1 LTS amd64. Los 2.2 GiB de RAM y 22 GB disponibles proceden del contexto del usuario; no se han medido de nuevo. Se propone una carga estática pequeña, cuya utilización real debe comprobarse con `docker stats --no-stream` y `df -h` en Ubuntu.

El instalador usa APT firmado, no ejecuta scripts descargados y no elimina paquetes incompatibles automáticamente. Si encuentra conflictos, se detiene para revisión. Instala las versiones disponibles en los repositorios configurados; la imagen está fijada, pero los paquetes APT no constituyen una instantánea inmutable. Registrar sus versiones al desplegar. Instalar Nginx puede iniciar su sitio predeterminado antes de desplegar la configuración del proyecto.

Los scripts se ejecutan con `sudo bash`; no necesitan bit ejecutable, no guardan contraseñas, no cambian sudoers ni incorporan usuarios al grupo Docker. Todos los comandos Docker de los scripts seleccionan explícitamente el socket local de Ubuntu. Mantener el contenido en una ruta estable: los bind mounts dependen de ella.

## Comprobaciones desde Windows

Desde la raíz de `rcd`:

```powershell
docker compose -f trabajo-final-redes/configuracion/servidor/docker/compose.yaml config --quiet
Get-ChildItem trabajo-final-redes/configuracion/servidor/scripts/*.sh | ForEach-Object {
    if ([IO.File]::ReadAllBytes($_.FullName) -contains 13) { throw "CRLF detectado: $($_.Name)" }
    & 'C:\Program Files\Git\bin\bash.exe' -n $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Sintaxis inválida: $($_.Name)" }
}
git diff --check
```

`.gitattributes` fuerza LF para los scripts Bash de esta entrega, también en futuros checkouts. Estas comprobaciones no prueban el arranque de contenedores ni el comportamiento de Nginx en Ubuntu.

## Transferencia y despliegue en Ubuntu

**Procedimiento de referencia para una instalación nueva en `192.168.56.101`, usuario `favio`. La instalación existente ya fue realizada manualmente por el responsable del laboratorio. No volver a ejecutar estos pasos sobre ella como parte de la revisión documental; cualquier acceso o cambio remoto requiere autorización explícita.**

Desde Windows, en la raíz del repositorio, empaquetar los archivos locales (incluye archivos todavía sin commit) y, cuando se autorice, transferirlos:

```powershell
tar -czf "$env:TEMP\rcd-http.tar.gz" -C trabajo-final-redes/configuracion servidor
scp "$env:TEMP\rcd-http.tar.gz" favio@192.168.56.101:~/rcd-http.tar.gz
ssh favio@192.168.56.101
```

Dentro de Ubuntu, extraer en una carpeta nueva; no sobrescribir una instalación previa:

```bash
mkdir -p ~/rcd-http
test ! -e ~/rcd-http/servidor
tar -tzf ~/rcd-http.tar.gz
# Continuar solo si la comprobación anterior confirmó una carpeta nueva.
tar -xzf ~/rcd-http.tar.gz -C ~/rcd-http
cd ~/rcd-http/servidor
sudo ss -ltnp
systemctl is-active apache2
systemctl is-enabled apache2
sudo bash scripts/instalar-dependencias.sh
sudo bash scripts/comprobar-requisitos.sh
sudo bash scripts/desplegar.sh
sudo bash scripts/verificar.sh
```

Antes de instalar: confirmar que Apache nativo está detenido y deshabilitado, 80/443 están libres y 8081–8083 no están ocupados. `systemctl is-active apache2` debe indicar `inactive` y devolver un estado distinto de cero; esto es normal. No se detiene ni elimina Apache nativo automáticamente.

`desplegar.sh` rechaza otros sitios habilitados, respalda `/etc/nginx` y el contenido previo en `/var/backups/rcd-http.*`, descarga la imagen, levanta los contenedores, sustituye únicamente el sitio del laboratorio y el enlace al sitio predeterminado, valida y recarga Nginx. Si falla, detenerse y revisar la salida: no hay transacción ni reversión automática. Un error de sintaxis no recarga Nginx, pero deja los archivos instalados para corregirlos o restaurarlos desde el respaldo indicado. Revisar también `/etc/nginx/conf.d/` si existen configuraciones adicionales.

## Procedimientos de prueba y criterios de aceptación

**Esta sección describe procedimientos y criterios de aceptación, no resultados obtenidos.** Consultar el [registro de evidencias](../../evidencias/docker-proxy/README.md) para distinguir lo observado de las comprobaciones no documentadas. Guardar nuevas salidas en `trabajo-final-redes/evidencias/docker-proxy/`, con fecha y contexto. No modificar la evidencia inicial de `evidencias/auditoria/` ni `evidencias/wireshark/http-inicial.pcapng`.

En Ubuntu, antes y después del despliegue, registrar versiones, servicios y puertos:

```bash
date --iso-8601=seconds
sudo ss -ltnp
sudo docker --host unix:///var/run/docker.sock version
sudo docker --host unix:///var/run/docker.sock compose version
nginx -v
sudo docker --host unix:///var/run/docker.sock compose -f docker/compose.yaml ps
sudo bash scripts/verificar.sh
sudo docker --host unix:///var/run/docker.sock stats --no-stream
df -h
```

En Windows ejecutar **el mismo escaneo antes y después**; conservar ambos archivos nuevos. Comparar también con la captura 07 de la auditoría inicial, cuyo comando fue `nmap -sV -p- 192.168.56.101`:

```powershell
$evidence = 'trabajo-final-redes/evidencias/docker-proxy'
nmap -sV -p- 192.168.56.101 -oN "$evidence/nmap-antes.txt"
# Ejecutar esta segunda línea después del despliegue autorizado.
nmap -sV -p- 192.168.56.101 -oN "$evidence/nmap-despues.txt"
curl.exe --fail http://192.168.56.101/
1..3 | ForEach-Object { curl.exe --fail "http://192.168.56.101/apache$_/" }
curl.exe --fail http://192.168.56.101/apache1/auditoria/
curl.exe --fail http://192.168.56.101/apache1/auditoria/ejemplo.txt
```

Criterios: puerto 80 accesible mediante Nginx; SSH 22 conservado; 443 y 8081–8083 no accesibles desde Windows. No inferir el enlace local únicamente de Nmap: correlacionar con la inspección Docker de `verificar.sh` y `ss`. Registrar cualquier puerto adicional en lugar de atribuirlo automáticamente a esta entrega. Los escaneos completos pueden tardar varios minutos.

Prueba controlada de independencia en Ubuntu, desde `~/rcd-http/servidor`:

```bash
sudo docker --host unix:///var/run/docker.sock compose -f docker/compose.yaml stop apache2
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1/apache2/
curl --fail http://127.0.0.1/apache1/
curl --fail http://127.0.0.1/apache3/
# Restaurar apache2 incluso si una comprobación anterior falla.
sudo docker --host unix:///var/run/docker.sock compose -f docker/compose.yaml start apache2
sudo bash scripts/verificar.sh
```

Criterios: `/apache2/` devuelve 502 durante la detención; las otras dos rutas mantienen su identidad y HTTP 200. No utilizar `curl --fail` para interpretar la respuesta 502 esperada.

Prueba de persistencia: con los tres contenedores activos, y solo tras autorizar el reinicio, ejecutar `sudo reboot`. Reconectar, ejecutar `sudo bash ~/rcd-http/servidor/scripts/verificar.sh` y repetir las peticiones y Nmap desde Windows con otro nombre de evidencia. La política de reinicio configurada no sustituye esta prueba real.

## Operación y reversión

Desde la carpeta `servidor`, consultar registros con `sudo docker --host unix:///var/run/docker.sock compose -f docker/compose.yaml logs --tail 30` y `sudo tail -n 30 /var/log/nginx/rcd-http.access.log`. Detener el proyecto con `sudo docker --host unix:///var/run/docker.sock compose -f docker/compose.yaml down`; esto no elimina las páginas del host ni restaura Nginx.

Para revertir Nginx, identificar el respaldo impreso por el despliegue, restaurar su archivo previo de `sites-available/rcd-http` si existía y sus enlaces de `sites-enabled/`. Si no existían, retirar solo los elementos agregados por esta entrega; restaurar el enlace `default` desde el respaldo si estaba presente. Restaurar el contenido previo si corresponde; ejecutar `sudo nginx -t` antes de recargar. Revisar manualmente los cambios posteriores para no sobrescribir trabajo ajeno. No desinstalar Docker ni reactivar Apache nativo automáticamente.

## Referencias

- [Instalación oficial de Docker en Ubuntu](https://docs.docker.com/engine/install/ubuntu/).
- [Publicación de puertos y restricción a localhost](https://docs.docker.com/engine/network/port-publishing/).
- [Políticas de reinicio de contenedores](https://docs.docker.com/engine/containers/start-containers-automatically/).
- [Semántica de proxy_pass en Nginx](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass).
