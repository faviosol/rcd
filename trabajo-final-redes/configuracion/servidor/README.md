# Tres Apache en Docker con Nginx HTTPS

Guía operativa vigente después de la etapa 3. El responsable aplicó manualmente el hardening en Ubuntu; las [evidencias 27–39](../../docs/trazabilidad-etapa-3.md) y configuraciones recuperadas documentan resultados y límites. El responsable revisó, transfirió por SCP y respaldó `comprobar-requisitos.sh` y `verificar.sh`; ambos superaron `bash -n` y ejecución funcional en Ubuntu. El verificador volvió a completar sus comprobaciones tras un reinicio real informado; su salida está en [39b-script](../../evidencias/firewall/39b-verificacion-consolidada-script.png). `instalar-dependencias.sh` y `desplegar.sh` siguen sin validación funcional en Ubuntu.

## Arquitectura y archivos

| Acceso desde Windows | Destino | Comportamiento |
|---|---|---|
| `http://192.168.56.10/` y rutas | Nginx80 | 301 hacia `https://192.168.56.10` conservando ruta. |
| `https://192.168.56.10/` | Nginx443 | Página de acceso a los tres servicios. |
| `https://192.168.56.10/apache1/` | `127.0.0.1:8081` → Apache1:80 | Backend HTTP interno. |
| `https://192.168.56.10/apache2/` | `127.0.0.1:8082` → Apache2:80 | Backend HTTP interno. |
| `https://192.168.56.10/apache3/` | `127.0.0.1:8083` → Apache3:80 | Backend HTTP interno. |

- [Nginx](nginx/rcd-http.conf): TLS1.2/1.3, cuatro encabezados, GET/HEAD y405 con Allow. `server_tokens off` en HTTP y HTTPS. No hay balanceo.
- [Compose](docker/compose.yaml): imagen `httpd:2.4.71` fijada al digest recuperado, `restart: unless-stopped` y puertos sólo en loopback.
- [Apache](docker/httpd.conf): sin listado Indexes, tokens Prod, firma Off y TRACE Off. Los tres contenedores montan la misma configuración.
- Cada contenedor tiene contenido y configuración Apache de sólo lectura. El contenido RO ya existía antes de esta etapa.
- `/apache1/auditoria/` devuelve403 sin listado; `/apache1/auditoria/ejemplo.txt` devuelve 200 en la prueba directa del backend 8081; deshabilitar el listado no bloquea los archivos conocidos.

La etapa HTTP anterior está conservada en el [informe histórico 16–26](../../evidencias/docker-proxy/README.md). Su IP `192.168.56.101` y sus expectativas de listado/443 cerrado no son instrucciones operativas actuales.

## Requisitos y responsabilidades

Ubuntu necesita Docker Engine28 o superior, Compose plugin, Nginx, curl, OpenSSL, UFW, Bash y systemd. No se instala sobre Apache nativo activo ni se eliminan paquetes incompatibles automáticamente. La imagen está fijada; los paquetes APT dependen de los repositorios configurados.

Antes del despliegue deben existir `/etc/nginx/ssl/server.crt` y `server.key`, con modos644 y600 respectivamente, y una CA pública para verificar. No se entregan certificados de instancia ni claves en Git. [SSH, usuarios, Netplan, CA y UFW](../../docs/hardening-firewall.md) son pasos manuales sensibles; los scripts no los configuran ni habilitan sudo sin contraseña.

Todos los comandos Docker de los scripts seleccionan el socket local de Ubuntu. Mantener una ruta estable para bind mounts. `unless-stopped` no vuelve a arrancar un contenedor detenido explícitamente.

## Interfaces de los scripts

Desde `~/rcd-http/servidor` en Ubuntu, consultar primero `bash scripts/instalar-dependencias.sh --help`, `bash scripts/desplegar.sh --help` y `bash scripts/verificar.sh --help`.

| Script | Invocación | Alcance |
|---|---|---|
| `instalar-dependencias.sh` | `sudo bash scripts/instalar-dependencias.sh --aplicar` | Dependencias autorizadas; no hace upgrade integral ni genera claves. |
| `comprobar-requisitos.sh` | `sudo bash scripts/comprobar-requisitos.sh --ca /home/favio/rcd-ca/ca.crt` | Consultas de requisitos/configuración instalada; `--ca` es opcional. |
| `desplegar.sh` | `sudo bash scripts/desplegar.sh --aplicar --ca /home/favio/rcd-ca/ca.crt` | Despliegue web con TLS preexistente e imagen Docker ya disponible. |
| `verificar.sh` | `sudo bash scripts/verificar.sh --ca /home/favio/rcd-ca/ca.crt` | Pruebas locales con CA pública, sin `-k`; no reinicia ni altera UFW. |

Instalador/desplegador sin argumentos muestran uso y no aplican cambios. Para reemplazar los archivos RCD de configuración o contenido activo diferente, desplegar exige además `--reemplazar-sitio`; revisar el diff y autorizarlo.

**Limitación del sitio `default`:** el desplegador admite el enlace convencional `/etc/nginx/sites-enabled/default` hacia `/etc/nginx/sites-available/default` y lo desactiva durante el despliegue. No comprueba si ese archivo fue personalizado para otro servicio ni exige `--reemplazar-sitio` para desactivar el enlace. Respalda el enlace, pero eso no evita la interrupción. Por tanto, no garantiza preservar un servicio ajeno alojado como `default`; revisar manualmente ese sitio antes de considerar su uso. Los scripts y configuraciones no se modifican en esta corrección documental.

**Validación incompleta:** la instalación manual y las salidas de requisitos/verificador no prueban un despliegue automatizado completo. `instalar-dependencias.sh` y `desplegar.sh` siguen sin validación funcional en Ubuntu; las comprobaciones de sintaxis tampoco la sustituyen. No se declara el proceso automatizado como probado de extremo a extremo.

## Comprobaciones locales desde Windows

Desde la raíz del repositorio, sin iniciar Docker Desktop:

```powershell
docker compose -f trabajo-final-redes/configuracion/servidor/docker/compose.yaml config --quiet
Get-ChildItem trabajo-final-redes/configuracion/servidor/scripts/*.sh | ForEach-Object {
    if ([IO.File]::ReadAllBytes($_.FullName) -contains 13) { throw "CRLF detectado: $($_.Name)" }
    & 'C:\Program Files\Git\bin\bash.exe' -n $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Sintaxis inválida: $($_.Name)" }
}
git diff --check
```

Las reglas LF locales cubren configuraciones y scripts. Consultar el [informe de validación](../../docs/validacion-etapa-3.md) para resultados observados. Ni `compose config` ni `bash -n` prueban ejecución de Apache/Nginx en Ubuntu.

## Despliegue futuro autorizado

Esta integración no ejecuta transferencias ni comandos remotos. Para otra instalación, transferir sólo archivos públicos revisados a una carpeta nueva y estable. No empaquetar carpetas de certificados, `.ssh`, respaldos o material privado ni extraer indiscriminadamente sobre una instalación previa.

Con el proyecto público ya disponible como `~/rcd-http/servidor`, desde consola Ubuntu:

```bash
cd ~/rcd-http/servidor
sudo ss -ltnp
systemctl is-active apache2
systemctl is-enabled apache2
# Sólo en instalación nueva, después de autorizar dependencias:
sudo bash scripts/instalar-dependencias.sh --aplicar
# Aplicar antes los procedimientos manuales, incluidos certificados.
sudo bash scripts/comprobar-requisitos.sh --ca /home/favio/rcd-ca/ca.crt
# Descargar la imagen sólo tras autorizar esa operación:
sudo docker --host unix:///var/run/docker.sock compose -f docker/compose.yaml pull
sudo bash scripts/desplegar.sh --aplicar --ca /home/favio/rcd-ca/ca.crt
sudo bash scripts/verificar.sh --ca /home/favio/rcd-ca/ca.crt
```

Apache nativo debe estar detenido y los puertos no deben pertenecer a servicios ajenos. `inactive` con estado no cero de systemctl es esperado en ese caso. No se detienen servicios ajenos automáticamente. Para un reemplazo autorizado de un sitio/contenido diferente, añadir `--reemplazar-sitio` al despliegue.

El despliegue valida Nginx candidato aisladamente y Apache antes de recrear. No descarga imágenes: exige la fijada ya presente. Rechaza entradas de sitios distintos de los nombres admitidos y diferencias no autorizadas en archivos RCD; el contenido del sitio `default` queda fuera de esa protección, según la limitación descrita arriba. Conserva respaldos selectivos públicos protegidos e informa su ubicación. No respalda indiscriminadamente `/etc/nginx`, que podría contener claves. Valida Nginx instalado antes de recargar; no hay reversión automática ni una transacción entre Docker, archivos y Nginx.

## Verificación y recuperación

El verificador comprueba identidades de tres sitios, rutas, loopback, `unless-stopped`, ambos montajes RO, HTTP301, HTTPS con CA/SAN, encabezados, métodos y protección del listado. La resolución local lleva la IP certificada a loopback sin cambiar la identidad TLS validada.

Desde Windows:

```powershell
curl.exe -I http://192.168.56.10/apache1/
curl.exe --ssl-no-revoke -I https://192.168.56.10/apache1/
nmap -sT -Pn -p 22,80,443,8081-8083 192.168.56.10
```

Expectativas: HTTP301 con Location HTTPS, HTTPS200;22/80/443 accesibles desde el anfitrión permitido y8081–8083 sin acceso externo. La excepción Windows omite revocación en curl7.55.1/Schannel; no equivale a `-k` ni se usa en Linux.

Ante fallo, identificar el respaldo impreso, revisar cambios posteriores, restaurar sólo sitio/enlaces/contenido afectados y ejecutar `sudo nginx -t` antes de recargar. Revisar Compose separadamente: restaurar Nginx no revierte contenedores. No cambiar CA, SSH, red o firewall para resolver un fallo web sin diagnóstico y autorización propios.

El reinicio requiere autorización distinta. Ver [persistencia](../../docs/hardening-firewall.md#9-persistencia-instantánea-y-límites) y [registro de capturas](../../docs/capturas-pendientes-etapa-3.md).

## Referencias

- [Procedencia de los originales](../../docs/procedencia-configuraciones.md).
- [Política UFW y límites Docker](../firewall/README.md).
- [Publicación de puertos Docker](https://docs.docker.com/engine/network/port-publishing/).
- [Docker y firewall](https://docs.docker.com/engine/network/packet-filtering-firewalls/).
- [proxy_pass de Nginx](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass).
