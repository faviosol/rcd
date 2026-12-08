# Evidencias de hardening y HTTPS

**Curso:** Redes y Comunicación de Datos — Trabajo final, Grupo 2 (HTTP/HTTPS).
**Fecha de las pruebas:** 3 de diciembre de 2026, según capturas y contexto del responsable.
**Alcance:** capturas originales 27–35 y adicionales 31b, 31c, 35b y 35c, conservadas sin modificación. El nombre de una fotografía no amplía lo que muestra.

La [guía manual](../../docs/hardening-firewall.md) documenta los pasos; la [matriz](../../docs/trazabilidad-etapa-3.md) relaciona PDF, archivos, resultados y límites. El [registro de capturas](../../docs/capturas-pendientes-etapa-3.md) detalla las aportadas, omisiones y pendientes de la etapa siguiente.

## 27. Actualización y continuidad parcial

**Comandos visibles:** `date`, `uname -r`, `apt list --upgradable`, `ystemctl is-active nginx docker ssh` y `sudo docker ps`.
**Resultado e interpretación:** kernel `7.0.0-44-generic`, tres paquetes libdrm actualizables y tres contenedores Apache activos, publicados en loopback. El comando `ystemctl` está mal escrito y falla; no prueba el estado systemd de Nginx/Docker/SSH.
**Contexto del responsable:** se actualizaron 50 de 53 paquetes; los tres restantes estaban sujetos a phasing. No se ejecutó autoremove. Este detalle no se deduce únicamente de la imagen.

![Actualización y contenedores](27-actualizacion-sistema.png)

## 28. Autenticación SSH

**Comandos visibles:** intento de contraseña con `PubkeyAuthentication=no`, conexión normal y `sudo sshd -T` filtrado por las cinco directivas de hardening.
**Resultado e interpretación:** intento de contraseña denegado, conexión con clave `id_ed25519` y solicitud de passphrase; autenticación pública habilitada, contraseña/interactiva/root deshabilitados y `AuthenticationMethods publickey`.
**Límites:** la conexión usa la IP histórica `192.168.56.101`. Demuestra el algoritmo utilizado por ese cliente, no que el servidor permita exclusivamente Ed25519. No se muestra la evaluación de todos los posibles bloques `Match` ni un intento directo como root.

![Autenticación pública y configuración efectiva SSH](28-hardening-ssh.png)

## 29. Usuarios, grupos y permisos

**Comandos visibles:** `id`, `ls -ld /srv/webops`, listado y lectura de `prueba.txt`, `sudo whoami` y `touch /etc/prueba-operador.txt`.
**Resultado e interpretación:** `operador` pertenece a `webops`; el directorio es `root:webops` con permisos `2770`. El archivo pertenece al grupo compartido y puede leerse; sudo y escritura en `/etc` se deniegan.
**Límite:** respalda esas operaciones concretas de mínimo privilegio, no una auditoría completa del sistema. Setgid hereda el grupo, mientras que los permisos nuevos dependen también de umask.

![Permisos del operador](29-administracion-usuarios-permisos.png)

## 30. Dirección vigente y conectividad

**Comandos visibles:** peticiones HTTP HEAD desde Windows a los tres servicios; `ip -br addr show` para `enp0s3`/`enp0s8`, `ip route` y `ping -c 2 1.1.1.1`.
**Resultado e interpretación:** `.10/24` en `enp0s8`, NAT y ruta predeterminada por `enp0s3`, ping sin pérdidas y tres HTTP200 desde Windows.
**Límites:** es una fase anterior a HTTPS; no muestra el YAML ni demuestra por sí sola origen estático o persistencia. El [Netplan recuperado](../../configuracion/seguridad/netplan/00-installer-config.yaml) y el contexto complementan esa información.

![IP vigente y conectividad](30-ip-estatica-conectividad.png)

## 31. Certificado presentado por el sitio

**Acción visible:** abrir `/apache1/` en el navegador y consultar el visor del certificado.
**Resultado e interpretación:** titular CN `http-server`, organización `RCD Laboratorio`, emisor `RCD Root CA`, fechas de validez y huellas.
**Límites:** la pestaña General no muestra SAN ni una verificación explícita de cadena/IP. El nombre `certificado-confiable` no sustituye esa prueba. La importación de la raíz al almacén del usuario y su cotejo de huella fueron informados por el responsable.

![Certificado del servidor y emisor](31-https-certificado-confiable.png)

## 32. Encabezados de seguridad

**Comando visible:** `curl.exe --ssl-no-revoke -I https://192.168.56.10/apache1/`.
**Resultado e interpretación:** HTTPS200 con `Server: nginx` sin versión, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` y CSP `default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'`.
**Límites:** corresponde a HEAD de esa ruta. `--ssl-no-revoke` omite revocación en el curl Schannel usado; no omite identidad/confianza. No hay CRL/OCSP en el laboratorio.

![Encabezados HTTPS](32-encabezados-seguridad-http.png)

## 33. Restricción de métodos

**Comandos visibles:** parte de un bucle de métodos sobre `/apache1/` y una petición explícita OPTIONS con cabeceras.
**Resultado e interpretación:** GET y HEAD200; POST, PUT, DELETE, OPTIONS y TRACE405. OPTIONS devuelve `Allow: GET, HEAD` y conserva los cuatro encabezados de seguridad.
**Límites:** el comienzo del bucle está recortado; no es una prueba de todos los métodos existentes ni de todas las rutas. Los resultados son coherentes con la configuración Nginx recuperada.

![Métodos permitidos y respuesta405](33-restriccion-metodos-http.png)

## 34. Listado de directorio antes del hardening Apache

**Acción visible:** acceder desde navegador a `192.168.56.10/apache1/auditoria/`.
**Resultado e interpretación:** aparece `Index of /auditoria`, enlace al directorio padre y `ejemplo.txt`. Registra la exposición previa que se compara con35.
**Límite:** la petición pasa por Nginx hacia Docker; no es una conexión directa al puerto8081.

![Listado antes de proteger Apache](34-directorio-expuesto-docker.png)

## 35. Resultado posterior en el directorio

**Comandos visibles:** HEAD mediante HTTPS a `/apache1/auditoria/` y `/apache1/`.
**Resultado e interpretación:** directorio403 y raíz200, con encabezados de seguridad conservados.
**Límites:** no muestra GET, prueba directa del backend, acceso al archivo conocido ni sintaxis Apache. La atribución al cambio Apache se respalda además con el [httpd.conf recuperado](../../configuracion/servidor/docker/httpd.conf) y el contexto del responsable. Quitar `Indexes` impide el listado, pero no necesariamente el acceso a `ejemplo.txt`.

![Directorio403 y página principal200](35-proteccion-directorios-apache.png)

## Continuidad del registro

Las evidencias [36–39](../firewall/README.md) completan firewall, recuperación y persistencia. Los informes [01–15](../auditoria/README.md) y [16–26](../docker-proxy/README.md) permanecen como registros históricos independientes.

## Capturas adicionales de cierre

| Captura | Resultado visible | Límite |
|---|---|---|
| [31b](31b-redireccion-http-https.png) | HEAD HTTP devuelve `301`, `Location: https://192.168.56.10/apache1/` y `Server: nginx` sin versión. | Conservación de la ruta probada `/apache1/`; no todas las rutas ni parámetros. |
| [31c](31c-cadena-san-certificado.png) | OpenSSL muestra sujeto `http-server`, emisor `RCD Root CA`, validez del 03/12/2026 al 01/06/2027, SAN IP `192.168.56.10` y DNS `http-server`; `verify -purpose sslserver -verify_ip 192.168.56.10` devuelve `OK`. | CA explícita; no prueba el almacén Windows, revocación ni cotejo de huella de la raíz. No se incorporan certificados ni claves. |
| [35b](35b-montajes-solo-lectura.png) | `docker inspect` muestra `RW= false` en `htdocs` y `conf/httpd.conf` para apache1, apache2 y apache3: seis montajes. | No implica sistema de archivos completo de solo lectura ni prueba de escritura intentada. |
| [35c](35c-restricciones-apache-directo.png) | Los puertos locales 8081/8082/8083 responden HEAD `200`, `Server: Apache` sin versión y TRACE `405`. En 8081, GET del directorio `auditoria/` da `403` y del archivo `auditoria/ejemplo.txt` da `200`. | Directorio/archivo comprobados solo en apache1. Impide listar; permite descargar un archivo conocido. |

Las tres capturas [39b](../firewall/README.md#39b-verificación-consolidada-final) complementan la continuidad y las pruebas posteriores al reinicio informado. 27b y 28b se omiten por decisión del responsable; las limitaciones propias de las imágenes originales 27 y 28 se conservan.

## Etapa 4: validación posterior a incidentes

| Evidencia del 08/12/2026 | Contenido |
|---|---|
| [58](58-verificacion-local-posterior-incidentes.png) | Verificación local de certificado, Nginx, tres Apache y UFW. |
| [59](59-verificacion-externa-posterior-incidentes.png) | Puertos desde Windows y HTTP 200 en las tres rutas HTTPS. |

La interpretación y los límites se encuentran en el [informe de etapa 4](../../docs/trafico-incidentes.md#6-validación-final-posterior-a-los-incidentes). Estas capturas no documentan otro reinicio; la persistencia corresponde al registro anterior de etapa 3.
