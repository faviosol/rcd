# Infraestructura HTTP con Docker y Nginx

**Curso:** Redes y Comunicación de Datos — Trabajo final, Grupo 2 (HTTP).

**Fecha de pruebas:** 2 de diciembre de 2026 (hora de Perú), según las marcas visibles de Nmap y HTTP.

**Estado:** Instalación, despliegue y pruebas finalizados por el responsable del laboratorio; resultados documentados a partir de las capturas 16 a 26, con los límites indicados en cada apartado. La captura 26 complementa las pruebas originales 16–25 con la respuesta HTTP después de recuperar Apache 2.

Ubuntu Server en VirtualBox (`192.168.56.101`) ejecuta tres Apache mediante Docker Compose y Nginx nativo como proxy inverso. Las pruebas externas se realizaron desde Windows. Esta etapa continúa la [auditoría inicial](../auditoria/README.md), conservada sin cambios. La [guía reproducible](../../configuracion/servidor/README.md) contiene las configuraciones y los procedimientos de instalación y operación.

## 1. Instalación de dependencias

### 16. Versiones y estado de los servicios

**Comandos en Ubuntu:**

```bash
docker --version
docker compose version
nginx -v
sudo systemctl is-active docker nginx
```

| Componente | Resultado visible |
|---|---|
| Docker | 29.10.1, build `c48360f` |
| Docker Compose | v5.8.1 |
| Nginx | 1.28.3 (Ubuntu) |
| Estado de Docker y Nginx | Dos salidas `active` |

**Interpretación:** las versiones confirman la disponibilidad de las herramientas instaladas y las salidas muestran los servicios activos. La captura no contiene el proceso de instalación con APT. El texto de `sudo systemctl is-enabled docker nginx` aparece mezclado con una salida `active`; no constituye una comprobación legible de la habilitación al arranque.

![Versiones de Docker, Compose y Nginx y estado de los servicios](./16-docker-nginx-instalados.png)

## 2. Despliegue de contenedores

### 17. Tres Apache independientes

**Comandos en Ubuntu:**

```bash
sudo docker image ls --format "table {{.ID}}\t{{.Size}}"
sudo docker ps
```

**Resultado:** se observa una imagen con identificador `eef26a140e28` y tamaño de 177 MB. Los tres contenedores usan `httpd:2.4.71`, ejecutan `httpd-foreground` y muestran estado `Up 4 minutes`.

| Contenedor | ID | Publicación en Ubuntu |
|---|---|---|
| `rcd-http-apache1-1` | `5426a6419826` | `127.0.0.1:8081->80/tcp` |
| `rcd-http-apache2-1` | `811a6f7d863b` | `127.0.0.1:8082->80/tcp` |
| `rcd-http-apache3-1` | `6a3d3c876adb` | `127.0.0.1:8083->80/tcp` |

**Interpretación:** Apache se ejecuta en tres contenedores diferenciados y sus puertos publicados están vinculados a loopback. El tamaño corresponde a la imagen compartida, no a tres imágenes distintas. Esta salida no muestra los montajes de solo lectura ni la política de reinicio; esos parámetros están definidos en el Compose del repositorio, pero no se inspeccionan en la captura.

![Imagen Apache y tres contenedores con publicación local](./17-contenedores-apache.png)

## 3. Funcionamiento del proxy inverso

### 18. Página principal de Nginx

**Acción desde Windows:** abrir `http://192.168.56.101/` en el navegador.

**Resultado:** aparece la página «Servidores HTTP — Grupo 2», con enlaces a Apache 1, Apache 2 y Apache 3.

**Interpretación:** el acceso principal entrega el índice del proyecto. La detección de Nginx se corrobora con Nmap en la evidencia 22 y con los encabezados de la evidencia 23; el texto de la página por sí solo no identifica el proceso servidor. El navegador indica «No es seguro» y la URL utiliza HTTP, sin HTTPS.

![Página principal del proyecto](./18-pagina-principal-nginx.png)

### 19. Acceso a Apache 1

**Acción desde Windows:** abrir `http://192.168.56.101/apache1/`.

**Resultado:** se muestra «Apache 1» y el texto `Servicio apache1. Puerto local de Ubuntu: 8081.`, junto con enlaces al directorio de auditoría y al inicio.

**Interpretación:** la ruta pública entrega el contenido identificable del primer servicio. La existencia del enlace al directorio de prueba no demuestra que su listado o su archivo se hayan consultado.

![Página de Apache 1 a través del proxy](./19-proxy-apache1.png)

### 20. Acceso a Apache 2

**Acción desde Windows:** abrir `http://192.168.56.101/apache2/`.

**Resultado:** se muestra «Apache 2», el texto `Servicio apache2. Puerto local de Ubuntu: 8082.` y un enlace al inicio.

**Interpretación:** la segunda ruta entrega una identidad distinta de Apache 1, utilizando la misma IP pública y el puerto HTTP predeterminado.

![Página de Apache 2 a través del proxy](./20-proxy-apache2.png)

### 21. Acceso a Apache 3

**Acción desde Windows:** abrir `http://192.168.56.101/apache3/`.

**Resultado:** se muestra «Apache 3», el texto `Servicio apache3. Puerto local de Ubuntu: 8083.` y un enlace al inicio.

**Interpretación:** las tres rutas permiten identificar los servicios por separado. En conjunto con las publicaciones de Docker y las pruebas HTTP, las capturas respaldan el enrutamiento por ruta; no se implementó balanceo de carga.

![Página de Apache 3 a través del proxy](./21-proxy-apache3.png)

## 4. Exposición de puertos

### 22. Comparación con el Nmap inicial

**Comando desde Windows, igual al de la auditoría inicial:**

```powershell
nmap -sV -p- 192.168.56.101
```

**Resultado:** Nmap 7.993 detectó el host activo, con latencia de 0.0027 s. El escaneo posterior comenzó el 2 de diciembre a las 23:40 (`-0500`) y terminó en 20.01 segundos. Se identificaron dos puertos TCP abiertos y 65 533 cerrados mediante respuestas `reset`.

| Puerto TCP | Auditoría inicial, evidencia 07 | Después del despliegue, evidencia 22 |
|---|---|---|
| 22 | Abierto; OpenSSH 10.2p1 | Abierto; OpenSSH 10.2p1 |
| 80 | Abierto; Apache httpd 2.4.66 (Ubuntu) | Abierto; nginx 1.28.3 (Ubuntu) |
| 443 y 8081–8083 | Sin puertos abiertos en este grupo | Sin puertos abiertos en este grupo |
| Total de puertos cerrados | 65 533 | 65 533 |

**Interpretación:** cambió el servicio HTTP detectado en el puerto 80, sin aumentar el número de puertos TCP accesibles desde Windows. Los backends no aparecen abiertos externamente, coherente con su publicación en `127.0.0.1` mostrada en la evidencia 17. La [captura 07 original](../auditoria/07-nmap-estado-inicial.png) registra el mismo comando a las 20:50, con una duración de 15.92 segundos.

El escaneo no demuestra reglas de firewall, ausencia de vulnerabilidades ni resultados UDP. Tampoco es una prueba funcional de HTTPS.

![Nmap posterior al despliegue del proxy](./22-nmap-reverse-proxy.png)

## 5. Caída y recuperación de Apache 2

### 23. Fallo limitado al backend detenido

**Comando en Ubuntu:**

```bash
sudo docker stop rcd-http-apache2-1
```

**Comandos desde Windows, en el orden mostrado:**

```powershell
curl.exe -I http://192.168.56.101/apache3/
curl.exe -I http://192.168.56.101/apache2/
curl.exe -I http://192.168.56.101/apache1/
```

| Ruta | Respuesta observada |
|---|---|
| `/apache3/` | `HTTP/1.1 200 OK` |
| `/apache2/` | `HTTP/1.1 502 Bad Gateway` |
| `/apache1/` | `HTTP/1.1 200 OK` |

**Interpretación:** Nginx permanece disponible y devuelve 502 para el backend detenido, mientras los otros dos atienden solicitudes HEAD. Las tres respuestas incluyen `Server: nginx/1.28.3 (Ubuntu)` y fecha `Thu, 03 Dec 2026 04:43:37 GMT`, equivalente al 2 de diciembre a las 23:43:37 en Perú.

**Límite de la evidencia:** no se muestra el comando de recuperación ni una petición HTTP exitosa posterior a Apache 2. La captura 24 sí lo muestra nuevamente activo, junto con los otros contenedores, pero no permite reconstruir cómo se recuperó. No se demuestra sustitución automática del backend ni balanceo ante fallos.

![Detención de Apache 2 y respuestas HTTP de las tres rutas](./23-caida-contenedor-apache2.png)

### 26. Recuperación de la respuesta HTTP de Apache 2

**Comando desde Windows:**

```powershell
curl.exe -I http://192.168.56.101/apache2/
```

**Resultado:** la ruta devuelve `HTTP/1.1 200 OK`, con `Server: nginx/1.28.3 (Ubuntu)`, `Content-Type: text/html` y `Content-Length: 342`. El encabezado `Date: Thu, 03 Dec 2026 05:07:08 GMT` corresponde al 3 de diciembre a las 00:07:08 en Perú.

**Interpretación:** frente al 502 registrado en la evidencia 23, esta captura acredita que la ruta de Apache 2 vuelve a responder correctamente a una solicitud HEAD a través de Nginx. Complementa las limitaciones anteriores, referidas a las capturas 16 a 25, con la comprobación HTTP de recuperación que faltaba. No muestra el comando utilizado para recuperar el contenedor ni demuestra por sí sola que la recuperación fuera automática.

![Respuesta HTTP exitosa de Apache 2 después de la caída](./26-recuperacion-apache2.png)

## 6. Persistencia tras reiniciar Ubuntu

### 24. Servicios y contenedores después de un arranque reciente

**Contexto:** el responsable del laboratorio informa que reinició Ubuntu para esta prueba.

**Comandos en Ubuntu:**

```bash
uptime
sudo systemctl is-active docker nginx
sudo docker ps
```

**Resultado:** `uptime` muestra `04:48:17 up 1 min, 2 users` y cargas `0.84, 0.54, 0.21`. Docker y Nginx devuelven `active`. Los tres contenedores conservan los IDs y publicaciones de la evidencia 17; fueron creados hace 18 minutos y muestran `Up About a minute`, incluido Apache 2.

**Interpretación:** se observa continuidad de los contenedores existentes y servicios activos después de un arranque reciente, consistente con el reinicio informado. El Compose define `restart: unless-stopped` y los scripts habilitan los servicios al arranque.

**Límite de la evidencia:** la captura no incluye el comando de reinicio, una comprobación legible de `is-enabled`, la política aplicada mediante `docker inspect` ni la ausencia de intervención manual. No demuestra por sí sola el arranque automático, la persistencia de datos o una respuesta HTTP posterior al reinicio. En particular, un contenedor detenido explícitamente con `docker stop` requiere volver a iniciarse; no debe atribuirse su recuperación únicamente a `unless-stopped`.

![Servicios y contenedores activos después de un arranque reciente](./24-persistencia-tras-reinicio.png)

## 7. Conectividad mediante ping y traceroute

### 25. Alcance de la VM desde Windows

**Comandos desde Windows:**

```powershell
ping 192.168.56.101
tracert -d 192.168.56.101
```

**Resultado de ping:** cuatro respuestas de 32 bytes, TTL 64, tiempos de 1, 1, 2 y 2 ms. Se enviaron y recibieron cuatro paquetes, sin pérdidas; mínimo 1 ms, máximo 2 ms y media indicada de 1 ms.

**Resultado de traceroute:** `tracert`, herramienta de Windows equivalente para esta prueba, alcanza `192.168.56.101` en un salto, con medidas de 1 ms, menos de 1 ms y menos de 1 ms. La salida indica «Traza completa», sin asteriscos ni saltos sin respuesta.

**Interpretación:** el cliente alcanza la VM por la red local del laboratorio, con baja latencia en la muestra y sin routers intermedios visibles. Estas pruebas comprueban conectividad hacia ese destino; no acreditan salida a Internet, disponibilidad HTTP ni políticas de firewall.

![Ping y trazado de ruta hacia Ubuntu desde Windows](./25-ping-traceroute.png)

## 8. Verificaciones locales en Windows y límites documentales

Las verificaciones de preparación realizadas el 2 de diciembre son distintas de las pruebas del laboratorio mostradas arriba:

| Verificación local registrada | Resultado |
|---|---|
| Docker Compose v2.40.3-desktop.1: `config --quiet` y revisión del JSON | Tres servicios; puertos locales, montajes de solo lectura y política de reinicio configurados |
| Git Bash 5.2.37: `bash -n` y lectura de bytes de los cuatro scripts | Sin errores de sintaxis; finales LF |
| Consulta del registro de imágenes | Imagen oficial fijada por digest en Compose |
| `git diff --check` y comparación de auditoría/PCAPNG | Sin errores de espacios ni cambios en la evidencia inicial |

El motor Linux de Docker Desktop no estaba activo durante la preparación, por lo que esas verificaciones no incluyeron contenedores en ejecución ni `nginx -t`. Las versiones de Compose de Windows y Ubuntu corresponden a instalaciones diferentes.

Las capturas 16–25 no incluyen la salida de `scripts/verificar.sh`, `nginx -t`, la inspección de montajes de solo lectura, las redirecciones de rutas sin barra, el acceso al directorio de auditoría ni una respuesta HTTP tras recuperar Apache 2 o reiniciar Ubuntu. La [captura adicional 26](26-recuperacion-apache2.png) sí acredita HTTP 200 desde Windows después de recuperar Apache 2; no prueba por sí sola acceso tras reinicio de Ubuntu. Los demás límites se conservan. HTTPS, hardening y firewall corresponden a etapas posteriores.
