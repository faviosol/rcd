# Auditoría inicial del servidor HTTP

**Curso:** Redes y Comunicación de Datos — Trabajo final, Grupo 2 (HTTP)  
**Fecha de pruebas:** 2 de diciembre de 2026 (hora de Perú).  
**Estado:** Auditoría inicial completada en el alcance descrito; mitigaciones pendientes.

## 1. Inventario del servidor

Se instaló Ubuntu Server 26.04.1 LTS en VirtualBox, con Apache2 como servicio HTTP y OpenSSH para administración remota. Las pruebas se realizaron desde Windows físico mediante la red solo-anfitrión.

| Elemento | Valor |
|---|---|
| Hostname | `http-server` |
| Sistema operativo | Ubuntu 26.04.1 LTS (Resolute) |
| Kernel | `7.0.0-44-generic` |
| Arquitectura | x86-64 |
| Cliente Windows | `192.168.56.1` |
| Servidor, interfaz solo-anfitrión | `192.168.56.101/24` (`enp0s8`) |
| Servidor, interfaz NAT | `10.0.2.15/24` (`enp0s3`) |

### 01. Sistema operativo

**Comandos:** `hostnamectl` y `lsb_release -a`.  
**Resultado e interpretación:** se identificaron el sistema, el kernel y la plataforma de virtualización.

![Inventario del sistema](./01-ubuntu-instalado.png)

### 02. Interfaces de red

**Comandos:** `ip -br a` e `ip route`.  
**Resultado e interpretación:** se identificaron las interfaces NAT y solo-anfitrión, que separan la salida a Internet del acceso de laboratorio.

![Interfaces y rutas](./02-interfaces-red.png)

### 03. Servicio SSH

**Comando:** `systemctl status ssh --no-pager`.  
**Resultado e interpretación:** OpenSSH se encuentra activo y escucha en el puerto TCP 22.

![Estado de SSH](./03-servicio-ssh.png)

### 04. Conexión remota

**Comando desde Windows:** `ssh favio@192.168.56.101`.  
**Comprobación:** `hostname` y `whoami` dentro de la sesión remota.  
**Resultado e interpretación:** se accedió a `http-server` con el usuario `favio`, validando la administración remota mediante SSH.

![Conexión SSH](./04-conexion-ssh.png)

### 05. Funcionamiento de Apache2

**Acción:** acceder desde el navegador a `http://192.168.56.101/`.  
**Resultado e interpretación:** Apache entrega su página predeterminada al cliente, confirmando la disponibilidad inicial del servicio HTTP.

![Apache operativo](./05-apache2-operativo.png)

## 2. Reconocimiento de puertos

### 06. Inventario interno

**Comando en Ubuntu:** `sudo ss -tulpn`.  
**Resultado e interpretación:** SSH y Apache escuchan en los puertos TCP 22 y 80. También se observan sockets locales de resolución DNS y Chrony, además del cliente DHCP. La escucha local no implica necesariamente accesibilidad desde otras redes.

![Puertos iniciales](./06-puertos-iniciales.png)

### 07. Escaneo externo

**Comando en Windows:** `nmap -sV -p- 192.168.56.101`.

| Puerto TCP | Estado | Servicio detectado |
|---|---|---|
| 22 | Abierto | OpenSSH 10.2p1 |
| 80 | Abierto | Apache httpd 2.4.66 (Ubuntu) |
| 65 533 restantes | Cerrados | — |

**Interpretación:** desde Windows se confirmó la accesibilidad de los dos servicios TCP. El escaneo tardó 15.92 segundos. No se realizó un escaneo UDP ni se demostraron vulnerabilidades explotables mediante Nmap.

![Escaneo inicial](./07-nmap-estado-inicial.png)

## 3. Auditoría HTTP

### 08. Encabezados iniciales

**Comando en Windows:** `curl.exe -I http://192.168.56.101/`.  
**Resultado:** `200 OK` y `Server: Apache/2.4.66 (Ubuntu)`. No aparecen CSP, X-Frame-Options ni X-Content-Type-Options en la respuesta examinada.  
**Interpretación:** se divulga la versión del servidor y se identifican controles de seguridad que pueden evaluarse según las necesidades del sitio.

![Encabezados HTTP](./08-headers-http-iniciales.png)

### 09. Métodos HTTP

**Comando en Windows:** `curl.exe -i -X OPTIONS http://192.168.56.101/`.  
**Resultado:** `200 OK`, `Allow: POST,OPTIONS,HEAD,GET`.  
**Interpretación:** Apache anuncia estos métodos para el recurso consultado. Se evaluará la necesidad de POST en sitios estáticos; el anuncio por sí solo no demuestra una vulnerabilidad ni una operación de escritura exitosa.

![Métodos HTTP](./09-metodos-http.png)

### 10. Permisos del directorio web

**Comandos en Ubuntu:** `ls -la /var/www/html/` y `ls -ld /var/www/html/`.

| Recurso | Propietario y grupo | Permisos |
|---|---|---|
| `/var/www/html/` | root:root | 755 |
| `index.html` | root:root | 644 |

**Interpretación:** el contenido puede ser leído por Apache y no puede ser modificado por usuarios ordinarios mediante estos permisos. No se identificaron permisos excesivos en los dos elementos examinados.

![Permisos](./10-permisos-directorios.png)

### 11. Listado de directorios

**Comandos en Ubuntu:**

```bash
grep -n -A 6 '<Directory /var/www/>' /etc/apache2/apache2.conf
sudo mkdir /var/www/html/auditoria
sudo touch /var/www/html/auditoria/ejemplo.txt
```

**Prueba:** abrir `http://192.168.56.101/auditoria/`.  
**Resultado e interpretación:** la opción `Indexes` permitió listar el archivo de prueba `ejemplo.txt` cuando no existía un índice. Se confirma la exposición del listado, no la existencia de archivos confidenciales. Se conservará este recurso de prueba para verificar la mitigación.

![Directorio expuesto](./11-directorio-expuesto.png)

### 12. Configuración y módulos

**Comandos en Ubuntu:** `sudo apache2ctl -S` y `sudo apache2ctl -M`.  
**Resultado:** sitio predeterminado en el puerto 80, raíz web `/var/www/html`, configuración en `/etc/apache2/`, registro de errores `/var/log/apache2/error.log` y usuario/grupo de servicio `www-data`. Se identificaron, entre otros, los módulos `autoindex`, `status` y `auth_basic`.  
**Interpretación:** se inventariaron los componentes activos. La advertencia AH00558 corresponde a la ausencia de un `ServerName` global; no impidió el funcionamiento. La presencia de un módulo no implica que sus recursos estén expuestos.

![Configuración y módulos](./12-configuracion-modulos-apache.png)

## 4. Análisis de tráfico

### 13. Comunicación TCP y HTTP

**Herramienta:** Wireshark, interfaz Ethernet de Windows (`192.168.56.1`).  
**Comando generador de tráfico:** `curl.exe http://192.168.56.101/` desde Windows.

| Campo | Resultado |
|---|---|
| IP origen (solicitud) | 192.168.56.1 |
| IP destino (solicitud) | 192.168.56.101 |
| Puerto origen | 64568/TCP |
| Puerto destino | 80/TCP |
| Solicitud | `GET / HTTP/1.1` |
| Respuesta | `HTTP/1.1 200 OK` |

**Interpretación:** los paquetes 1–3 muestran el establecimiento de TCP; el paquete 4 contiene la solicitud HTTP y el 16 la respuesta HTTP reensamblada. Los paquetes 18–20 corresponden al cierre de la conexión.

![Tráfico HTTP](./13-trafico-http.png)

### 14. Comunicación sin cifrado

**Acción:** seleccionar la solicitud GET en Wireshark y utilizar Seguir → Flujo TCP (`tcp.stream eq 0`).  
**Resultado e interpretación:** se visualizaron los encabezados y el HTML en texto legible. Esto confirma que HTTP no protege la confidencialidad del contenido frente a quien pueda capturar el tráfico. No se utilizaron credenciales reales en esta prueba.

![HTTP sin cifrado](./14-http-sin-cifrado.png)

## 5. Registros de Apache

### 15. Registro de accesos

**Comando en Ubuntu:** `sudo tail -n 20 /var/log/apache2/access.log`.  
**Resultado:** se observaron solicitudes GET, HEAD y OPTIONS, accesos al directorio de auditoría y peticiones de reconocimiento de Nmap. Los registros contienen IP origen, fecha y hora UTC, solicitud, código HTTP y agente de usuario.  
**Interpretación:** los registros permiten correlacionar las actividades de auditoría con las solicitudes recibidas. Las respuestas 404 de Nmap corresponden a pruebas controladas; no son evidencia de una intrusión exitosa.

![Registros de acceso](./15-registros-acceso-apache.png)

También se consultó `sudo tail -n 20 /var/log/apache2/error.log`; la salida mostrada contenía mensajes de inicio de tipo `notice`, sin errores en ese fragmento.

## 6. Matriz de riesgos

La probabilidad y el impacto son estimaciones cualitativas para un escenario de uso organizacional, considerando las observaciones del laboratorio. No representan puntuaciones CVSS ni una auditoría exhaustiva.

| Riesgo | Evidencia | Probabilidad | Impacto | Nivel | Recomendación |
|---|---|---|---|---|---|
| Interceptación de contenido HTTP sin cifrar | 13, 14 | Media | Alto | Alto | Implementar HTTPS con certificado confiable para el cliente. |
| Listado de archivos en directorios sin índice | 11 | Media | Medio | Medio | Desactivar `Indexes` y repetir la prueba. |
| Divulgación de versión de Apache | 07, 08, 11 | Alta | Bajo | Bajo | Reducir los banners y firmas; mantener el software actualizado. |
| Ausencia de encabezados de protección en la respuesta analizada | 08 | Media | Medio | Medio | Configurar encabezados adecuados al contenido publicado. |
| Métodos HTTP posiblemente innecesarios | 09 | Media | Bajo | Bajo | Evaluar y limitar métodos según la función de cada sitio. |
| Autenticación SSH mediante contraseña | 04 | Media | Alto | Alto | Configurar claves, comprobar el acceso y después restringir la autenticación por contraseña. |
| Acceso a SSH y HTTP desde el segmento de laboratorio | 06, 07 | Media | Medio | Medio | Definir reglas de acceso explícitas y verificar el alcance desde el cliente. |

## 7. Conclusión y siguientes pasos

Se estableció una línea base reproducible del servidor Apache2 antes de introducir Docker, Nginx y las medidas de hardening. Se comprobó el funcionamiento de HTTP, el acceso SSH, la exposición TCP desde Windows, el listado de directorios y la ausencia de cifrado HTTP.

Quedan pendientes el respaldo de la configuración inicial, la implementación de los servidores Apache en Docker, el proxy inverso Nginx, HTTPS, firewall y control de acceso, así como las pruebas comparativas, monitoreo e incidente controlado. También se deberá completar la revisión de usuarios, dependencias y configuración de seguridad que exige el inventario general del trabajo final.

Las pruebas se limitaron al servidor propio del laboratorio.
