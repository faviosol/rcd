# Etapa 3: Hardening y Firewall

La etapa se ejecutó manualmente en Ubuntu Server sobre VirtualBox y finalizó con la instantánea `03-Hardening-Firewall-completado`, creada con la VM apagada. Esta guía conserva el procedimiento reproducible, separa los resultados informados por el responsable de lo visible en las capturas y utiliza las configuraciones originales recuperadas como fuente de verdad.

## 1. Alcance y orden seguro

| Entorno | Uso |
|---|---|
| Windows, `192.168.56.1` | Cliente SSH, navegador, curl y Nmap. |
| Ubuntu, `enp0s8`, `192.168.56.10/24` | Red solo-anfitrión y acceso al laboratorio. |
| Ubuntu, `enp0s3`, DHCP | NAT y salida a Internet. |
| Nginx nativo | HTTP/80 → HTTPS/443; TLS 1.2/1.3; proxy a backends HTTP. |
| Apache en Docker | Tres servicios en `127.0.0.1:8081–8083`, dos montajes de solo lectura por contenedor. |

**Los comandos siguientes son instrucciones para ejecución futura autorizada por el responsable; no fueron ejecutados durante esta integración local.** No repetirlos indiscriminadamente sobre la VM terminada.

Orden para una instalación nueva: actualización → clave cliente y acceso probado → SSH → usuarios → Netplan desde consola → CA y certificados → Apache/Compose y Nginx → UFW desde consola → validación y reinicio autorizado. Mantener la consola de VirtualBox disponible antes de cambiar SSH, red o firewall y conservar una sesión administrativa mientras se prueba otra nueva. Nunca habilitar sudo sin contraseña.

Los scripts sólo automatizan dependencias y despliegue web con autorización explícita; no generan una CA, no instalan claves ni cambian SSH, usuarios, Netplan o UFW. Los controles sensibles se aplican manualmente. En la VM ya finalizada, empezar por consultas y validaciones, no por reinstalar.

Fuentes: [procedencia e integridad](procedencia-configuraciones.md), [matriz PDF–repositorio–infraestructura](trazabilidad-etapa-3.md), [evidencias de hardening](../evidencias/pruebas/README.md) y [firewall](../evidencias/firewall/README.md). Los registros 01–26 conservan la IP histórica `192.168.56.101` y no se reescriben.

## 2. Actualización de Ubuntu

En Ubuntu, revisar las operaciones antes de confirmarlas:

```bash
date --iso-8601=seconds
uname -r
sudo apt update
apt list --upgradable
sudo apt upgrade --simulate
sudo apt upgrade
apt list --upgradable
systemctl is-active nginx docker ssh
sudo docker --host unix:///var/run/docker.sock ps
```

**Resultado informado:** había 53 paquetes actualizables; se actualizaron 50. Los tres `libdrm` restantes estaban sujetos a phasing. No se ejecutó `apt autoremove`. El kernel utilizado fue `7.0.0-44-generic`; el responsable comprobó continuidad de Nginx, Docker, SSH y Apache.

**Límite visual:** la captura 27 muestra los tres paquetes pendientes y los contenedores, pero el intento `ystemctl` falla. No demuestra por sí sola el estado de los servicios ni un sistema sin actualizaciones pendientes. No forzar phasing para hacer coincidir la imagen con una afirmación más amplia.

## 3. Autenticación SSH y recuperación de acceso

### Preparación de la clave cliente

En una instalación nueva, generar la identidad desde PowerShell sólo si no existe. Si ya existe, no regenerarla ni sobrescribirla:

```powershell
$identity = Join-Path $env:USERPROFILE '.ssh\id_ed25519'
if (Test-Path -LiteralPath $identity) {
    throw 'La identidad ya existe. Utilizar la identidad autorizada; no sobrescribirla.'
}
ssh-keygen -t ed25519 -f $identity -C 'favio@rcd-laboratorio'
```

Introducir una passphrase cuando se solicite. El responsable instala **únicamente la clave pública** mediante el mecanismo manual autorizado de su cuenta. No se incorpora al repositorio ni se consulta aquí el contenido de `authorized_keys`. Antes de restringir el servidor, probar una conexión nueva con la clave y mantener disponible la consola de VirtualBox.

### Aplicación manual y pruebas

Desde una copia de `trabajo-final-redes/` en Ubuntu, respaldar únicamente el archivo de configuración público si ya existe. Revisar otras inclusiones y posibles bloques `Match`; el nombre `00-hardening.conf` no sustituye la validación efectiva.

```bash
sudo install -d -m 0700 /var/backups/rcd-etapa3
if sudo test -e /etc/ssh/sshd_config.d/00-hardening.conf; then
    sudo cp -a /etc/ssh/sshd_config.d/00-hardening.conf \
        "/var/backups/rcd-etapa3/00-hardening.conf.$(date +%Y%m%d-%H%M%S)"
fi
sudo install -m 0644 configuracion/seguridad/ssh/00-hardening.conf \
    /etc/ssh/sshd_config.d/00-hardening.conf
sudo sshd -t
sudo sshd -T | grep -E '^(pubkeyauthentication|passwordauthentication|kbdinteractiveauthentication|permitrootlogin|authenticationmethods) '
```

Continuar con la recarga sólo si la sintaxis es válida y la salida coincide con:

```text
permitrootlogin no
pubkeyauthentication yes
passwordauthentication no
kbdinteractiveauthentication no
authenticationmethods publickey
```

```bash
sudo systemctl reload ssh
```

Desde PowerShell, probar una sesión nueva permitida y un intento de contraseña que debe fallar:

```powershell
ssh -o PreferredAuthentications=publickey favio@192.168.56.10
ssh -o PubkeyAuthentication=no -o PreferredAuthentications=password favio@192.168.56.10
```

La contraseña del usuario se conserva para sudo y consola. **Ed25519 es el algoritmo de la clave utilizada por el cliente; no se afirma exclusividad de ese algoritmo en el servidor.** La captura 28 aún usa `.101`, porque es anterior al cambio de dirección.

Si una prueba nueva falla, mantener la sesión previa, recuperar desde consola el archivo público respaldado, ejecutar `sshd -t` y sólo entonces recargar. No deshabilitar la comprobación de identidad del host ni regenerar sus claves para resolver el cambio de IP.

### Identidad del servidor tras el cambio de IP

En la consola Ubuntu, consultar únicamente la huella pública:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Comparar el mismo algoritmo con la huella ofrecida por Windows para `192.168.56.10`. No aceptar una huella discrepante ni borrar entradas de confianza automáticamente. La identidad SSH y los certificados TLS son mecanismos diferentes.

## 4. Usuarios, grupos y permisos

`favio` continúa como administrador. En una instalación nueva, comprobar primero que los nombres no corresponden a cuentas o grupos ajenos; si ya existen, revisar su estado antes de continuar:

```bash
id favio
getent passwd operador
getent group webops
# Crear sólo si se confirmó que no existen.
sudo adduser operador
sudo groupadd webops
sudo usermod -aG webops favio
sudo usermod -aG webops operador
sudo install -d -o root -g webops -m 2770 /srv/webops
```

No agregar `operador` a sudo ni al grupo Docker. `-aG` añade la pertenencia sin reemplazar grupos existentes. Abrir una sesión nueva de `operador` para recibir sus grupos; no alterar grupos preexistentes de `favio` como parte de este procedimiento.

En la consola de esa cuenta:

```bash
id
ls -ld /srv/webops
printf 'Prueba de permisos del operador\n' > /srv/webops/prueba.txt
ls -l /srv/webops/prueba.txt
cat /srv/webops/prueba.txt
sudo whoami
touch /etc/prueba-operador.txt
```

Se espera propietario del directorio `root:webops`, modo `2770`, herencia del grupo `webops`, lectura del archivo, sudo denegado y escritura en `/etc` denegada. El modo del archivo nuevo depende también de umask: setgid hereda grupo, no establece por sí solo todos los permisos del archivo. La captura 29 respalda esas operaciones concretas y no una auditoría general de privilegios.

## 5. IP estática mediante Netplan

La configuración recuperada conserva DHCP IPv4/IPv6 en `enp0s3` y fija `192.168.56.10/24` en `enp0s8`, sin DHCP ni aceptación de RA en esta última. La dirección está fuera del pool DHCP de VirtualBox `192.168.56.101–254`. No asumir que una IP libre de DHCP está libre de otros usos: comprobar el diseño de la red.

**La MAC `08:00:27:88:2c:f4` pertenece a esta VM.** Para otra máquina, identificar la MAC y adaptar `match.macaddress`, nombres de interfaces y direccionamiento en una copia del archivo; no cambiar el original recuperado ni aplicarlo a ciegas.

Desde la consola VirtualBox, con respaldo y autorización, y desde una copia de `trabajo-final-redes/`:

```bash
ip -br link
ip -br address
ip route
sudo install -d -m 0700 /var/backups/rcd-etapa3
sudo cp -a /etc/netplan/00-installer-config.yaml \
    "/var/backups/rcd-etapa3/00-installer-config.yaml.$(date +%Y%m%d-%H%M%S)"
# Revisar antes si otros YAML de Netplan aportan configuración que se combine.
sudo install -m 0600 configuracion/seguridad/netplan/00-installer-config.yaml \
    /etc/netplan/00-installer-config.yaml
sudo netplan generate
sudo netplan try
```

Confirmar `netplan try` sólo tras comprobar la nueva conectividad. Si falla, no confirmar; revisar desde consola y comprobar que la reversión ocurrió efectivamente, porque un timeout no garantiza por sí solo que se haya recuperado toda la configuración. Restaurar el archivo público respaldado cuando corresponda. No ejecutar cambios de red exclusivamente por la sesión SSH que podría perderse. Ver [advertencias de netplan try](https://manpages.ubuntu.com/manpages/noble/man8/netplan-try.8.html).

```bash
ip -br address show enp0s3
ip -br address show enp0s8
ip route
ping -c 2 1.1.1.1
```

Desde Windows, abrir una conexión nueva `ssh favio@192.168.56.10`. En el momento histórico de la captura 30, HTTP aún respondía 200; el estado final redirige HTTP a HTTPS. No reutilizar el 200 de esa captura como expectativa HTTP actual.

## 6. CA local y certificados TLS

### Generación exclusiva para una instalación nueva

**No ejecutar este bloque en la VM terminada:** ya tiene su CA y sus certificados. Su propósito es reproducir una instalación nueva autorizada; no rotar ni sustituir una identidad existente. La guarda detiene la secuencia si existe `~/rcd-ca` o si ya hay material TLS en el destino Nginx. No copiar al repositorio los archivos generados.

Desde la raíz de una copia de `trabajo-final-redes/` en Ubuntu:

```bash
(
    set -euo pipefail
    umask 077
    project_root=$PWD
    [[ ! -e "$HOME/rcd-ca" ]] || { echo 'CA existente: detenerse.' >&2; exit 1; }
    if sudo test -e /etc/nginx/ssl/server.key || sudo test -e /etc/nginx/ssl/server.crt; then
        echo 'Material TLS existente: detenerse.' >&2
        exit 1
    fi
    mkdir -m 0700 "$HOME/rcd-ca"
    cd "$HOME/rcd-ca"
    openssl genrsa -aes256 -out ca.key 4096
    openssl req -x509 -new -key ca.key -sha256 -days 365 \
        -out ca.crt -subj '/C=PE/O=RCD Laboratorio/CN=RCD Root CA' \
        -addext 'basicConstraints=critical,CA:TRUE' \
        -addext 'keyUsage=critical,keyCertSign,cRLSign'
    openssl genrsa -out server.key 2048
    chmod 0600 server.key
    openssl req -new -key server.key -out server.csr \
        -subj '/C=PE/O=RCD Laboratorio/CN=http-server'
    install -m 0600 "$project_root/configuracion/seguridad/openssl/server.ext" server.ext
    openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
        -out server.crt -days 180 -sha256 -extfile server.ext
    openssl verify -CAfile ca.crt -purpose sslserver -verify_ip 192.168.56.10 server.crt
)
```

La CA tiene RSA 4096 y clave cifrada AES-256, con passphrase introducida manualmente. La raíz dura 365 días. La clave RSA 2048 del servidor no tiene passphrase para permitir arranque automático de Nginx; se protege por permisos. El certificado del servidor dura 180 días y contiene SAN `IP:192.168.56.10,DNS:http-server`. Usar el DNS requiere que el cliente lo resuelva correctamente.

Estos parámetros proceden del contexto del responsable y del PDF; `server.ext` sí fue recuperado. No se recuperaron las claves ni los certificados de esta instancia. No utilizar comandos que impriman claves privadas.

### Instalación manual del certificado y la clave en Ubuntu

Sólo después de la generación autorizada anterior y de confirmar que los destinos no existen:

```bash
if sudo test -e /etc/nginx/ssl/server.key || sudo test -e /etc/nginx/ssl/server.crt; then
    echo 'Destino existente: no sobrescribir; requiere revisión manual.' >&2
else
    sudo install -d -m 0700 /etc/nginx/ssl
    sudo install -o root -g root -m 0644 ~/rcd-ca/server.crt /etc/nginx/ssl/server.crt
    sudo install -o root -g root -m 0600 ~/rcd-ca/server.key /etc/nginx/ssl/server.key
fi
```

La operación manual utiliza la clave para instalarla en su destino protegido; no la muestra ni la exporta. En la integración local sólo se documenta este paso. No respaldar indiscriminadamente `/etc/nginx` ni transferir `server.key` o `ca.key` a Windows o Git.

### Confianza del usuario Windows y revocación

Transferir **únicamente el certificado público** de la CA cuando se autorice esa operación. Desde PowerShell, usar una ruta inequívoca y no sobrescribir una copia previa sin revisión:

```powershell
$rootCertificate = Join-Path $env:USERPROFILE 'Downloads\rcd-ca.crt'
if (Test-Path -LiteralPath $rootCertificate) { throw 'Revisar la copia pública existente.' }
scp favio@192.168.56.10:/home/favio/rcd-ca/ca.crt $rootCertificate
Get-FileHash -LiteralPath $rootCertificate -Algorithm SHA256
certutil -dump $rootCertificate
```

Cotejar desde consola Ubuntu el hash del archivo público y la huella del certificado:

```bash
sha256sum ~/rcd-ca/ca.crt
openssl x509 -in ~/rcd-ca/ca.crt -noout -subject -issuer -dates -fingerprint -sha256
openssl x509 -in ~/rcd-ca/ca.crt -noout -fingerprint -sha1
```

SHA-256 del archivo y huella del certificado son identificadores diferentes. La huella SHA-1 se utiliza sólo para cotejar la interfaz de Windows; no es el algoritmo de firma del certificado. Después de confirmar identidad, importar sólo al almacén del usuario:

```powershell
certutil -user -addstore Root $rootCertificate
curl.exe --version
curl.exe --ssl-no-revoke -I https://192.168.56.10/apache1/
```

El cliente utilizado fue curl 7.55.1 con WinSSL/Schannel. Primero hubo error de raíz no confiable y después de revocación; esa versión no dispone de `--ssl-revoke-best-effort`. En las capturas posteriores se utilizó `--ssl-no-revoke`: conserva identidad y confianza, pero omite revocación. No hay CRL/OCSP en este laboratorio. No usar `-k` como criterio de aceptación final ni extrapolar esta excepción a un entorno productivo.

Al terminar el laboratorio, retirar únicamente la raíz comprobada. Identificar por huella, no sólo por nombre:

```powershell
certutil -user -store Root
$rootThumbprint = Read-Host 'Huella SHA-1 exacta de la raíz RCD comprobada'
$rootThumbprint = $rootThumbprint.Replace(' ', '')
if ($rootThumbprint -notmatch '^[0-9a-fA-F]{40}$') { throw 'Huella no válida.' }
certutil -user -store Root $rootThumbprint
# Ejecutar la línea siguiente sólo tras revisar que identifica esa raíz.
certutil -user -delstore Root $rootThumbprint
```

## 7. Nginx, Apache y Docker

La [guía de despliegue](../configuracion/servidor/README.md) describe las interfaces de los scripts y los pasos que sí automatizan. El sitio recuperado permanece como [fuente de configuración Nginx](../configuracion/servidor/nginx/rcd-http.conf): HTTP devuelve 301 hacia la IP vigente, HTTPS termina TLS, mantiene HTTP interno y restringe métodos a GET/HEAD. `server_tokens off` está en ambos bloques. La ubicación de error 405 repite los cuatro encabezados y agrega `Allow: GET, HEAD` para conservarlos en esa respuesta.

El [Apache recuperado](../configuracion/servidor/docker/httpd.conf) conserva `Options FollowSymLinks` sin `Indexes`, `ServerTokens Prod`, `ServerSignature Off` y `TraceEnable Off`. No se reconstruye a partir de un archivo abreviado. Antes del hardening se extrajo con `docker cp`; los tres servicios pasan a montar el mismo archivo mediante `./httpd.conf:/usr/local/apache2/conf/httpd.conf:ro`.

El [Compose recuperado](../configuracion/servidor/docker/compose.yaml) conserva imagen fijada por digest, contenidos de sólo lectura, dos montajes por servicio y puertos en loopback. La política `unless-stopped` no arranca un contenedor detenido explícitamente; no sustituye una prueba real de persistencia.

Antes de recrear, desde `~/rcd-http/servidor`, validar Compose y Apache usando la imagen ya disponible, sin publicación de puertos:

```bash
sudo docker --host unix:///var/run/docker.sock compose -f docker/compose.yaml config --quiet
sudo docker --host unix:///var/run/docker.sock compose -f docker/compose.yaml \
    run --rm --no-deps --pull never apache1 httpd -t
```

Un contenedor de validación temporal es una operación Docker local de Ubuntu que requiere autorización; no se ejecutó aquí. Si falta la imagen, no descargarla sin la autorización de instalación/despliegue correspondiente.

Después del despliegue autorizado, comprobar desde Ubuntu tanto backend como proxy:

```bash
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8081/auditoria/
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8081/auditoria/ejemplo.txt
curl -sS -I http://127.0.0.1:8081/
curl -sS -o /dev/null -w '%{http_code}\n' -X TRACE http://127.0.0.1:8081/
sudo bash scripts/verificar.sh --ca /home/favio/rcd-ca/ca.crt
```

Se espera directorio 403, archivo conocido 200 y TRACE 405 en el backend; `Server: Apache` sin versión. **Deshabilitar el listado no impide descargar un archivo conocido.** La captura 35 sólo muestra el resultado a través de Nginx; la nueva [35c](../evidencias/pruebas/35c-restricciones-apache-directo.png) confirma directamente raíz 200, Apache sin versión y TRACE 405 en los tres backends, y directorio 403/archivo conocido 200 en 8081.

## 8. UFW y prueba controlada

La [política y secuencia manual UFW](../configuracion/firewall/README.md) contiene las reglas exactas, consultas, activación protegida y recuperación del bloqueo. No modificar la política desde un script de despliegue web.

Resumen real: UFW activo, `deny incoming`, `allow outgoing`, `deny routed`, logging low; SSH sólo desde `.1`, HTTP/HTTPS desde la subred por `enp0s8`. La prueba temporal denegó sólo TCP/443 desde `.1`; después de retirarla se recuperó HTTPS. Las capturas no prueban un bloqueo de toda la IP ni eventos de journal.

Desde Windows, el escaneo de referencia fue:

```powershell
nmap -sT -Pn -p 22,80,443,8081-8083 192.168.56.10
```

Se observaron 22/80/443 abiertos y 8081–8083 filtrados. Correlacionar con Docker y sus cadenas `DOCKER-USER`/`DOCKER-FORWARD`, sin atribuir exclusivamente a UFW la inaccesibilidad de los backends.

## 9. Persistencia, instantánea y límites

El responsable reinició Ubuntu y comprobó nueva conexión SSH a `.10`, cuatro servicios activos, reglas UFW y tres respuestas HTTPS 200. La captura 39 respalda esos elementos, pero sus tiempos de uptime y Docker no concuerdan; no utilizarlos como demostración exacta de arranque automático ni de todos los controles.

Un futuro reinicio requiere autorización explícita y los tres contenedores activos. Después, desde consola Ubuntu:

```bash
date --iso-8601=seconds
uptime
systemctl is-active nginx docker ssh ufw
sudo ufw status verbose
ip -br address show enp0s8
sudo sshd -t
sudo sshd -T | grep -E '^(pubkeyauthentication|passwordauthentication|kbdinteractiveauthentication|permitrootlogin|authenticationmethods) '
sudo bash /home/favio/rcd-http/servidor/scripts/verificar.sh --ca /home/favio/rcd-ca/ca.crt
```

La consolidación final está en las [tres capturas 39b](../evidencias/firewall/README.md#39b-verificación-consolidada-final): Ubuntu muestra uptime de 2 minutos, IP, servicios, UFW y SSH efectivo; el verificador completa sus comprobaciones locales y Windows muestra HTTP301, tres HTTPS200 y Nmap de seis puertos. El responsable confirma reinicio real y repetición satisfactoria del verificador. Sus avisos genéricos sobre reinicio y Nmap no son una comprobación de esos pasos por el script. El [registro de capturas](capturas-pendientes-etapa-3.md) recoge las siete aportadas y las omisiones 27b, 28b y 39c. No reemplazar ni renumerar 27–39.

La instantánea final se denomina `03-Hardening-Firewall-completado` y fue creada apagada según el responsable. No se inspeccionó VirtualBox durante esta integración ni se presenta una captura inexistente de esa instantánea. La etapa siguiente, los históricos 01–26 y pfSense permanecen fuera de esta modificación.
