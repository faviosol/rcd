# Etapa 4: análisis de tráfico, registros, monitoreo e incidentes

**Ejecución del laboratorio:** 08/12/2026, por el responsable. Se comprobó HTTP sin cifrado, TLS en el acceso HTTPS, correlación Nginx–Apache y recuperación manual de tres incidentes. El cierre muestra las tres rutas HTTPS con HTTP 200 y los backends sin acceso directo desde Windows.

Este informe distingue los resultados **informados** por el responsable de los **visibles** en las capturas y los **comprobados localmente** al leer los PCAPNG. Los comandos de laboratorio se documentan como ejecutados por el responsable; no se ejecutaron nuevamente ni se accedió al servidor durante la preparación documental. La trazabilidad corresponde a la solicitud de esta etapa, sin añadir criterios académicos.

## 1. Objetivos y entorno

- Comparar HTTP y HTTPS y observar la terminación TLS en Nginx.
- Correlacionar registros y describir recursos en condiciones normales.
- Diagnosticar caída de backend, caída del proxy y bloqueo de HTTPS; verificar recuperación y estado final.

| Componente | Entorno utilizado |
|---|---|
| Windows | `192.168.56.1`, interfaz Host-Only `Ethernet` |
| Ubuntu | `192.168.56.10`, interfaz `enp0s8` |
| Nginx / SSH | TCP 80 y 443 / TCP 22 |
| Apache | Tres contenedores `httpd:2.4.71`: `rcd-http-apache1-1`, `rcd-http-apache2-1`, `rcd-http-apache3-1` |
| Publicación Docker | `127.0.0.1:8081`, `127.0.0.1:8082`, `127.0.0.1:8083` hacia TCP 80 de cada contenedor |

La [captura 49](../evidencias/logs/49-monitoreo-puertos-escucha.png) muestra los puertos de escucha y el enlace exclusivo de los backends a loopback. La IP histórica `192.168.56.101` en etapas anteriores no se reemplaza.

## 2. Análisis de tráfico

### 2.1. HTTP y HTTPS desde Windows

En Wireshark se utilizó la interfaz `Ethernet`. Los filtros de visualización permiten aislar el tráfico por IP y puerto; no equivalen a filtrar el archivo original ni eliminan sus paquetes ARP.

| Observación | Resultado y evidencia |
|---|---|
| HTTP, TCP 80 | [40](../evidencias/wireshark/40-wireshark-http-texto-plano.png): `HEAD /apache1/ HTTP/1.1`, Host y respuesta `301 Moved Permanently` legibles; `Location: https://192.168.56.10/apache1/`. La respuesta a HEAD no aporta cuerpo HTML, aunque anuncie Content-Length. |
| HTTPS, TCP 443 | [41](../evidencias/wireshark/41-wireshark-https-handshake-tls.png): establecimiento TCP, Client Hello, Server Hello y Certificate, intercambio de claves y datos de aplicación TLS 1.2. Filtro visible: `ip.addr == 192.168.56.10 && tcp.port == 443`. |
| Contenido cifrado | [42](../evidencias/wireshark/42-wireshark-https-datos-cifrados.png): el flujo TCP no muestra la solicitud HTTP ni su contenido de aplicación en texto plano. El certificado público y sus nombres sí son observables durante este handshake TLS 1.2. |

HTTPS conserva visibles las IP y los puertos. La observación corresponde a TLS 1.2 en esta captura, sin generalizar la visibilidad del certificado a otras versiones. No se utilizaron claves privadas ni secretos de sesión para descifrar el tráfico.

### 2.2. Tramo interno Nginx–Apache

Comando ejecutado en Ubuntu:

```bash
sudo tcpdump -i lo -nn -A -s 0 tcp port 8081
```

`-i lo` selecciona loopback; `-nn` evita resolver nombres y servicios; `-A` presenta el contenido ASCII; `-s 0` solicita la captura completa del paquete. El filtro limita la observación a TCP 8081. No se aportó un PCAPNG de esta captura interna: el respaldo son las imágenes [43.1](../evidencias/wireshark/43.1-tcpdump-http-interno-reverse-proxy.png) y [43.2](../evidencias/wireshark/43.2-tcpdump-http-interno-reverse-proxy.png).

La solicitud externa `GET /apache1/` aparece internamente como `GET / HTTP/1.0`. Se observan `Host: 192.168.56.10`, `X-Real-IP: 192.168.56.1`, `X-Forwarded-For: 192.168.56.1` y `X-Forwarded-Proto: https`. Apache responde `HTTP/1.1 200 OK`, `Content-Length: 414` y HTML legible.

Esto acredita la terminación TLS en Nginx y el reenvío HTTP sin cifrar hacia el backend local. El final de tcpdump informa **10 paquetes capturados**, 20 recibidos por el filtro y **0 descartados por el kernel**; estos contadores no deben confundirse entre sí ni con los PCAPNG externos.

### 2.3. Lectura e integridad de los PCAPNG

Se inspeccionaron localmente con `capinfos.exe` y `tshark.exe` instalados en `C:/Program Files/Wireshark/`. Ambos se leen completos sin error, con encapsulación Ethernet, una interfaz y orden temporal estricto.

| Archivo | Tamaño | Paquetes | Intervalo del archivo, UTC | SHA-256 |
|---|---:|---:|---|---|
| [40-trafico-http.pcapng](../evidencias/wireshark/40-trafico-http.pcapng) | 1716 bytes | 11 (9 TCP/HTTP y 2 ARP) | 21:37:48.124415200–21:37:53.398747500 | `20ec97a2b40c1d71da0fd0eb5d9287fed5e6170046e41c9673a4a80f12962976` |
| [41-trafico-https.pcapng](../evidencias/wireshark/41-trafico-https.pcapng) | 4740 bytes | 18 (16 TCP/TLS y 2 ARP) | 21:47:19.375262500–21:47:24.804739200 | `237cc33cd94ff3d6defc484b3dee5b73bd61a1b92f72cadebbff7cc545304e38` |

La disección confirma HEAD/301 en 40 y TLS 1.2, Certificate y Application Data en 41. Los dos paquetes ARP adicionales explican que el número total del archivo exceda los paquetes visibles bajo el filtro de Wireshark. En 40, el encabezado HTTP `Date` indica 21:37:45 GMT y el paquete se registra a las 21:37:48 UTC: existe un desfase aproximado de tres segundos entre relojes; no se verificó sincronización NTP ni se corrigieron marcas temporales.

Ejemplos de comandos **ejecutados localmente para esta revisión documental**, desde la raíz del repositorio (PowerShell):

```powershell
& 'C:/Program Files/Wireshark/capinfos.exe' trabajo-final-redes/evidencias/wireshark/40-trafico-http.pcapng trabajo-final-redes/evidencias/wireshark/41-trafico-https.pcapng
& 'C:/Program Files/Wireshark/tshark.exe' -n -r trabajo-final-redes/evidencias/wireshark/40-trafico-http.pcapng -t ud
& 'C:/Program Files/Wireshark/tshark.exe' -n -r trabajo-final-redes/evidencias/wireshark/41-trafico-https.pcapng -t ud
& 'C:/Program Files/Wireshark/tshark.exe' -n -r trabajo-final-redes/evidencias/wireshark/40-trafico-http.pcapng -q -z follow,tcp,ascii,0
```

`-n` evita resolución de nombres, `-r` lee el archivo y `-t ud` muestra fecha/hora UTC. El seguimiento TCP ASCII permite comprobar la solicitud y respuesta HTTP. Los hashes acreditan conservación desde esta revisión, no autenticidad o cadena de custodia previa. La auditoría inicial está separada de esta ejecución: [wirercd.pcapng](../evidencias/wireshark/wirercd.pcapng) conserva los paquetes y [http-inicial-flujo.txt](../evidencias/wireshark/http-inicial-flujo.txt) conserva, sin cambios de contenido, la exportación textual antes denominada `http-inicial.pcapng`. Su [procedencia y SHA-256](../evidencias/wireshark/README.md#auditoría-inicial-captura-y-flujo-textual) explican la diferencia de formatos.

## 3. Registros y correlación

| Comando ejecutado en Ubuntu | Finalidad y evidencia |
|---|---|
| `sudo tail -n 10 /var/log/nginx/rcd-http.access.log` | Consultar accesos externos; [44](../evidencias/logs/44-nginx-registros-acceso.png). |
| `sudo docker logs --tail 10 rcd-http-apache1-1` | Consultar la salida del contenedor Apache 1; [45](../evidencias/logs/45-apache-registros-contenedor.png). |
| `sudo tail -n 10 /var/log/nginx/rcd-http.error.log` | Consultar errores del proxy; error histórico visible en [46](../evidencias/logs/46-ssh-registros-autenticacion.png). |
| `sudo journalctl -u ssh -n 15 --no-pager` | Revisar eventos de SSH; [46](../evidencias/logs/46-ssh-registros-autenticacion.png). |

### Correlación del 08/12/2026, 21:56:22 UTC

| Fuente | Cliente registrado | Petición | Resultado |
|---|---|---|---|
| Nginx, 44 | `192.168.56.1` | `GET /apache1/ HTTP/1.1` | HTTP 200, 414 bytes de cuerpo |
| Tcpdump, 43.1–43.2 | `127.0.0.1` en la publicación local | `GET / HTTP/1.0` y encabezados reenviados | HTTP 200, HTML y Content-Length 414 |
| Apache, 45 | `172.18.0.1` (salto de red Docker) | `GET / HTTP/1.0` | HTTP 200, 414 bytes de cuerpo |

La coincidencia de hora, estado y bytes, junto con la reescritura de ruta, correlaciona los eventos. Apache registra el salto Docker en lugar del cliente Windows; los encabezados reenviados conservan el contexto del cliente y el protocolo exterior. No se aportó un identificador de solicitud que garantice correlación unívoca bajo concurrencia.

SSH muestra `Accepted publickey` con ED25519, incluida una autenticación del 08/12 a las 21:12:34. La huella pública visible no es una clave privada; no se transcribe su valor al informe.

El error de Nginx del **03/12/2026 04:43:37** en 46 es histórico. No corresponde al incidente controlado del **08/12/2026 22:17:26**, que se observa en 51; este último apunta al upstream `127.0.0.1:8082`.

## 4. Monitoreo puntual

Comandos informados por el responsable:

```bash
uptime
free -h
df -h
top -b -n 1 | head -n 17
sudo docker stats --no-stream
sudo ss -ltnp
```

`uptime` y `top` describen actividad y carga en un momento; `free` muestra RAM/swap; `df` muestra ocupación de sistemas de archivos; `docker stats --no-stream` toma una muestra de contenedores y `ss -ltnp` identifica sockets TCP en escucha y sus procesos.

| Métrica | Muestra informada por el responsable | Muestra documentada en las capturas |
|---|---|---|
| RAM | Otra toma: 2.6 GiB totales, 485 MiB utilizados, 2.1 GiB disponibles | [47](../evidencias/logs/47-monitoreo-cpu-memoria-almacenamiento.png), con top a las 22:12:50: 2.6 Gi, **484 Mi utilizados** y 2.1 Gi disponibles. |
| Swap utilizada | 0 bytes | 47 muestra 0 B. |
| Raíz | 30G totales, 6.6G utilizados, 22G disponibles, 24 % | Coincide con 47. |
| CPU inactiva | Otra toma: 91.7 % | 47 muestra **96.2 % inactiva**. |
| Apache 1 / 2 / 3 | 6.621 / 13.59 / 6.344 MiB | Coincide con [48](../evidencias/logs/48-monitoreo-recursos-contenedores.png). |
| Puertos | Nginx 80/443, SSH 22, Docker 8081–8083 en loopback | Visible en [49](../evidencias/logs/49-monitoreo-puertos-escucha.png). |

**Tomas en momentos distintos:** según la aclaración del responsable, los 485 MiB y 91.7 % corresponden a otra medición, cuya hora y captura no se identificaron. Se conservan como informados, sin atribuirlos a 47 ni presentarlos como valores simultáneos o promedios. La captura 47 contiene `free -h; df -h /; top -b -n 1 | head -n 8`, no la variante informada con 17 líneas ni una ejecución independiente de `uptime`; el tiempo activo sí aparece en top. Las evidencias originales permanecen intactas.

Son mediciones puntuales en condiciones normales. No constituyen pruebas de capacidad máxima, estrés, latencia, caudal ni rendimiento bajo carga.

## 5. Incidentes controlados y recuperación

Los comandos de esta sección describen pruebas ya realizadas. No son instrucciones para volver a interrumpir el servicio durante la revisión documental. Las comprobaciones Windows visibles emplearon `curl.exe --ssl-no-revoke -I` sobre la ruta HTTPS correspondiente; esa opción omite la consulta de revocación y no equivale a `-k`.

### 5.1. Caída de Apache 2

Estado inicial HTTP 200, según el responsable. Se detuvo únicamente `rcd-http-apache2-1`:

```bash
sudo docker stop rcd-http-apache2-1
sudo tail -n 5 /var/log/nginx/rcd-http.error.log
sudo docker ps -a
sudo docker start rcd-http-apache2-1
sudo docker ps
```

La [captura 50](../evidencias/logs/50-incidente-caida-backend-apache2.png) muestra Apache 1 y 3 con HTTP 200 y Apache 2 con `502 Bad Gateway`. En [51](../evidencias/logs/51-diagnostico-error-nginx-backend.png), el error del 08/12 a las 22:17:26 es `connect() failed (111: Connection refused)` hacia `127.0.0.1:8082`; el contenedor está `Exited (0)`. El estado de salida no indica que el backend siguiera disponible.

La [captura 52](../evidencias/logs/52-recuperacion-backend-apache2-ubuntu.png) **incluye ambos extremos**: `docker start`, el mismo ID de contenedor antes y después y estado `Up`, además de Windows solicitando `/apache2/` y recibiendo HTTP 200 a las 22:21:53 GMT. La recuperación no requirió recrearlo. La toma no incluye el 200 inicial de Apache 2 antes de la detención; ese antecedente se conserva como informado.

Diagnóstico: indisponibilidad del upstream específico. No existe failover automático entre los tres backends; la continuidad de Apache 1 y 3 no sustituye la ruta de Apache 2.

### 5.2. Caída de Nginx

```bash
sudo systemctl stop nginx
systemctl is-active nginx
sudo docker ps
sudo systemctl start nginx
systemctl is-active nginx
```

En [53](../evidencias/logs/53-incidente-caida-reverse-proxy.png), Nginx queda `inactive`, los tres contenedores continúan activos y Windows recibe `curl: (7)` con `Connection refused` al puerto 443. El cliente utilizó `--connect-timeout 5`.

En [54](../evidencias/logs/54-recuperacion-reverse-proxy.png), Nginx vuelve a `active` y `/apache1/` responde HTTP 200 a las 22:26:44 GMT. Diagnóstico: la interrupción está en el punto de entrada, no en los tres backends. **Nginx es el punto único de fallo del acceso web** en esta arquitectura.

### 5.3. Bloqueo temporal de HTTPS mediante UFW

Primera regla ejecutada:

```bash
sudo ufw insert 1 deny in on enp0s8 from 192.168.56.1 to any port 443 proto tcp
```

En [55](../evidencias/logs/55-incidente-bloqueo-firewall-https.png), la regla tiene prioridad sobre las reglas ALLOW originales. Windows recibe `curl: (28) Connection timed out after 5000 milliseconds`, usando `--connect-timeout 5`. La consulta inicial con filtros `UFW BLOCK` y `DPT=443` no devuelve líneas visibles. La ausencia de registros no permite concluir que no hubo bloqueo.

Se eliminó esa primera regla y se repitió con registro explícito, según el responsable. Comando funcional informado como previamente comprobado mediante `--dry-run` (esa comprobación y la eliminación intermedia no tienen captura independiente):

```bash
sudo ufw insert 1 deny in on enp0s8 log from 192.168.56.1 to any port 443 proto tcp
sudo journalctl -k --no-pager | grep 'DPT=443' | tail -n 5
```

La posición de `log` corresponde al comando funcional aportado; no se cambia la configuración del repositorio. La [captura 56](../evidencias/logs/56-firewall-registro-eventos-ufw-block.png) muestra la regla con `(log)` y **tres eventos UFW BLOCK**, a las 22:34:22, 22:34:23 y 22:34:25: `IN=enp0s8`, `SRC=192.168.56.1`, `DST=192.168.56.10`, `PROTO=TCP`, `DPT=443` y `SYN`. Son tres eventos de paquetes; no prueban tres solicitudes HTTP distintas, pues no se completa la conexión TLS/HTTP.

Recuperación visible en [57](../evidencias/logs/57-recuperacion-acceso-https-firewall.png):

```bash
sudo ufw delete deny in on enp0s8 log from 192.168.56.1 to any port 443 proto tcp
sudo ufw status numbered
systemctl is-active nginx
```

UFW permanece activo, Nginx `active` y Windows vuelve a obtener HTTP 200 a las 22:37:32 GMT. Quedan las tres reglas originales en `enp0s8`: SSH 22 desde `192.168.56.1`, HTTP 80 y HTTPS 443 desde `192.168.56.0/24`. No se dejó un cambio permanente. Este registro de bloqueo corresponde al trabajo trasladado desde la [etapa 3](capturas-pendientes-etapa-3.md).

## 6. Validación final posterior a los incidentes

Comandos ejecutados por el responsable en Ubuntu:

```bash
sudo bash scripts/verificar.sh --ca /home/favio/rcd-ca/ca.crt
sudo ufw status numbered
```

En Windows:

```cmd
nmap -sT -Pn -p 22,80,443,8081-8083 192.168.56.10
for %i in (1 2 3) do curl.exe --ssl-no-revoke -s -o NUL -w "Apache %i: %{http_code}\n" https://192.168.56.10/apache%i/
```

El bucle es sintaxis interactiva de CMD, tal como aparece en 59. Nmap usa conexiones TCP y omite descubrimiento previo; el comando exacto fue informado, mientras la imagen muestra su resultado. La ruta de CA es una referencia al archivo local del laboratorio, no una incorporación de certificados o claves al repositorio.

| Control | Resultado y respaldo |
|---|---|
| Certificado y Nginx | [58](../evidencias/pruebas/58-verificacion-local-posterior-incidentes.png): certificado `OK`, sintaxis y prueba de configuración correctas. |
| Backends y restricciones | 58: apache1/2/3 con identidad, métodos, encabezados, loopback, montajes y política correctos según la salida del verificador. Los montajes de solo lectura y restricciones se conservan, según el responsable; la captura muestra el resumen, no un nuevo detalle de cada montaje. |
| UFW | 58: activo con las tres reglas originales, sin DENY temporal. |
| Exposición desde Windows | [59](../evidencias/pruebas/59-verificacion-externa-posterior-incidentes.png): 22, 80 y 443 abiertos; 8081, 8082 y 8083 filtrados. Las etiquetas de servicio de Nmap no identifican por sí solas el proceso detrás de cada puerto. |
| Recuperación funcional | 59: `/apache1/`, `/apache2/` y `/apache3/` devuelven HTTP 200. |

El verificador de 58 advierte que no acredita el candidato ni un reinicio real y deja la comprobación externa pendiente; 59 aporta esa comprobación externa. **No se realizó otro reinicio en esta validación final.** La persistencia tras reinicio se comprobó anteriormente en la etapa 3, con sus [evidencias históricas](../evidencias/firewall/README.md#39b-verificación-consolidada-final).

## 7. Inventario y trazabilidad de requisitos

Se conservaron los nombres originales; solo se reubicaron 16 PNG. No se crearon carpetas nuevas para evidencias. Total nuevo: **21 PNG y 2 PCAPNG**. Cada número enlaza la evidencia en las secciones anteriores; los índices por carpeta facilitan su consulta.

| Requisito de esta etapa | Evidencias | Destino / resultado |
|---|---|---|
| Tráfico HTTP/HTTPS y TLS interno | 40, 41, 42, 43.1, 43.2 y PCAPNG 40/41 | [wireshark](../evidencias/wireshark/README.md): 5 PNG y 2 PCAPNG; análisis visual y disección local. |
| Registros y correlación | 44–46 | [logs](../evidencias/logs/README.md): Nginx, Apache y SSH; separación del error histórico. |
| Monitoreo | 47–49 | logs: recursos y puertos; muestra visible en 47 separada de otra toma informada. |
| Incidente de backend y recuperación | 50–52 | logs: 502, diagnóstico y recuperación del mismo contenedor; 52 incluye HTTP 200 Windows. |
| Incidente de proxy y recuperación | 53–54 | logs: rechazo de conexión y recuperación. |
| Incidente UFW y recuperación | 55–57 | logs: timeout, registro explícito y restauración de reglas. |
| Validación final | 58–59 | [pruebas](../evidencias/pruebas/README.md#etapa-4-validación-posterior-a-incidentes): cierre local/externo, sin nuevo reinicio. |
| Conservación, enlaces y secretos | Inventario y comprobaciones documentales | Sin modificaciones funcionales; hashes históricos y nuevos cotejados. |

## 8. Limitaciones, riesgos y comprobaciones documentales

- Las muestras de monitoreo se tomaron en momentos distintos según el responsable. La captura 47 respalda 484 MiB y 96.2 % de CPU inactiva; los 485 MiB y 91.7 % de otra toma no tienen hora o captura identificada y permanecen como informados. La imagen tampoco muestra todos los comandos indicados.
- No hay captura independiente del 200 inicial de Apache 2, del `--dry-run` de UFW ni de la eliminación de la primera regla. Se mantienen como informados. La recuperación de Apache 2 y la eliminación final de la regla con registro sí son visibles.
- No hay failover automático ni redundancia del proxy. El tramo HTTP interno es legible; la publicación en loopback limita su exposición externa, sin sustituir controles de seguridad del host.
- Las pruebas son de laboratorio, puntuales y controladas. No acreditan capacidad bajo carga, SLA, recuperación automática, sincronización de relojes ni protección frente a todos los fallos posibles.
- Las capturas muestran usuarios locales, direcciones privadas, metadatos de interfaces, certificado público y una huella pública SSH. No se observaron contraseñas, claves privadas ni tokens en su revisión visual; no se transcriben identificadores innecesarios. La lectura completa de los PCAPNG solo identificó el tráfico descrito y ARP; no se incorporaron secretos de descifrado.

Controles de la preparación documental original de etapa 4: lectura visual de los 21 PNG, disección completa de ambos PCAPNG, cotejo SHA-256 antes/después de reubicar, revisión de enlaces relativos y fragmentos, búsqueda de patrones de secretos en los documentos nuevos y comparación de alcance con `git status`/`git diff`. No se alteraron scripts de verificación o despliegue, configuraciones del servidor, pfSense ni evidencias históricas. La revisión documental no vuelve a validar remotamente el servicio.

Resultado de esa preparación: 101 enlaces relativos válidos, incluidos sus fragmentos; los 23 archivos de evidencia nueva conservaron sus hashes y todas las imágenes y PCAPNG históricos seguidos permanecieron intactos. Entonces solo se modificaron dos archivos previamente seguidos, ambos índices HTTP. `git diff --check` no reportó problemas. La búsqueda de patrones de claves privadas y tokens no encontró coincidencias; ambos PCAPNG tuvieron estructura de bloques válida, sin paquetes truncados o malformados detectados por tshark, y carecieron de bloques de secretos de descifrado. Estos controles no equivalen a una auditoría exhaustiva de información sensible. La corrección de cierre del nombre de la exportación inicial y la incorporación posterior de su captura de paquetes se documentan en el [índice de tráfico](../evidencias/wireshark/README.md#auditoría-inicial-captura-y-flujo-textual).
