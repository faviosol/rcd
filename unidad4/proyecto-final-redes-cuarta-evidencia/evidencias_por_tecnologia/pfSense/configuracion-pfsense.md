# pfSense — Configuración y evidencias

**Redes y Comunicación de Datos | Cuarta evidencia**

Avance del escenario 1: implementación de una red administrada con pfSense. Las pruebas se realizaron el 1 de diciembre de 2026.

## 1. Virtualización e interfaces

Se instaló pfSense CE 2.7.2 sobre FreeBSD de 64 bits, con 2 GB de RAM, 2 CPU y 20 GB de disco virtual (UFS/MBR). Se utilizaron dos adaptadores Intel PRO/1000 MT Desktop.

| Interfaz | Adaptador | Conexión | IPv4 |
|---|---|---|---|
| WAN (em0) | 1 | NAT de VirtualBox | 10.0.2.15/24, DHCP |
| LAN (em1) | 2 | Red interna RED-LAB | 192.168.10.1/24, estática |

La WAN utiliza la conexión del anfitrión. La LAN conecta los equipos internos mediante la red virtual de VirtualBox.

![Adaptador WAN](./02-pfsense-wan.png)
![Adaptador LAN](./03-pfsense-lan.png)
![Instalación operativa](./03a-pfsense-instalado.png)

Como la WAN recibe una dirección privada, se deshabilitó el bloqueo RFC1918 en dicha interfaz y se mantuvo el bloqueo de bogons.

![Política WAN](./02a-politica-wan.png)

## 2. DHCP y DNS

| Parámetro | Valor |
|---|---|
| Red | 192.168.10.0/24 |
| Máscara | 255.255.255.0 |
| Gateway y DNS de clientes | 192.168.10.1 |
| Rango DHCP | 192.168.10.100–192.168.10.200 |
| Administración | HTTPS, 192.168.10.1 |
| Dominio local | home.arpa |
| Zona horaria | America/Lima |
| DNS externos configurados | 8.8.8.8 y 1.1.1.1 |

![Configuración DHCP](./04-dhcp.png)

Windows se conectó exclusivamente a RED-LAB para utilizar pfSense como puerta de enlace. Recibió automáticamente la dirección 192.168.10.100 durante las pruebas.

![Adaptador Windows](./04b-windows-adaptador.png)
![Configuración IP del cliente](./05-windows-ip.png)

Se autorizó explícitamente la subred 192.168.10.0/24 mediante una ACL de DNS Resolver (Unbound) denominada RED-LAB, con acción Allow. Esta configuración solucionó el rechazo de consultas observado inicialmente.

![ACL DNS](./05b-dns-acl.png)

Los DNS externos se configuraron en el asistente; no se verificó que Unbound esté en modo de reenvío. La reserva DHCP sigue pendiente.

## 3. Bloqueo de YouTube

Se instaló pfBlockerNG-devel 3.2.0_20 y se habilitó DNSBL en modo Unbound, con VIP 10.10.10.1. Se creó el grupo YouTube, acción Unbound, frecuencia Never y modo DNSBL WebServer/VIP.

Lista personalizada:

```text
youtube.com
www.youtube.com
m.youtube.com
youtu.be
youtubei.googleapis.com
googlevideo.com
ytimg.com
i.ytimg.com
```

![Lista DNSBL](./07a-dnsbl-youtube.png)

Se retiraron las excepciones `youtube.com`, `www.youtube.com` y `youtube-ui.l.google.com` de la Whitelist y se recargó DNSBL. Se conservaron las excepciones de Google.

## 4. Reglas de firewall

Las restricciones IPv4 se aplicaron en LAN antes de la regla general de permiso. Se habilitó el registro de paquetes para las cuatro reglas de bloqueo.

| Regla | Protocolo | Destino | Puerto |
|---|---|---|---|
| Bloquear DoH conocidos | TCP | DNS_DOH | 443 |
| Bloquear QUIC | UDP | Cualquiera | 443 |
| Bloquear DoT y DoQ externos | TCP/UDP | Cualquiera | 853 |
| Bloquear DNS externos | TCP/UDP | Distinto de LAN address | 53 |

El alias DNS_DOH agrupa 8.8.8.8, 8.8.4.4, 1.1.1.1, 1.0.0.1, 9.9.9.9 y 149.112.112.112. Se deshabilitó la regla general de permiso IPv6 de LAN y se mantuvo la regla Anti-Lockout.

![Reglas LAN](./08-reglas-firewall.png)

Estas medidas no cubren todos los proveedores DoH ni todas las vías de evasión. El bloqueo de IPv6 no fue validado mediante una prueba específica.

## 5. Usuarios y permisos

| Usuario | Grupo | Función |
|---|---|---|
| admin | admins | Administración completa |
| operador | monitoreo | Consulta de estado y registros |

El grupo monitoreo tiene nueve privilegios: Deny Config Write, Dashboard (all), CPU load, DHCP leases, DNS Resolver, Interfaces, Logs: Firewall, Logs: System y Monitoring. No se concedió pertenencia al grupo admins ni acceso SSH al operador.

![Privilegios](./08e-privilegios-monitoreo.png)
![Usuarios](./08f-usuarios-pfsense.png)

El operador pudo iniciar sesión y fue redirigido al Dashboard al intentar acceder directamente a las reglas del firewall. No se incluyen contraseñas ni identificadores de sesión.

## 6. Pruebas y validación

Pruebas realizadas desde pfSense y el cliente Windows el 1 de diciembre de 2026, antes del fallo de VirtualBox.

### 6.1 Conectividad y servicios básicos

| Prueba | Resultado observado |
|---|---|
| Ping desde pfSense a 8.8.8.8 | 3/3 respuestas, 0 % de pérdida |
| DHCP desde Windows (`ipconfig /all`) | IP 192.168.10.100; gateway, DHCP y DNS 192.168.10.1 |
| Ping desde Windows a 192.168.10.1 | 4/4 respuestas |
| Ping desde Windows a 8.8.8.8 | 4/4 respuestas |
| Navegación HTTPS a Google | Correcta |

![Conectividad WAN](./04a-conectividad-wan.png)
![Acceso a Internet](./06-internet.png)

### 6.2 Diagnóstico de DNS

Inicialmente el cliente alcanzaba direcciones IP externas, pero `nslookup google.com` devolvía `Query refused`. Se agregó una ACL Allow para 192.168.10.0/24 en Unbound. Tras aplicar el cambio, la consulta devolvió direcciones públicas.

![Diagnóstico inicial](./05a-diagnostico-dns.png)
![Resolución recuperada](./05c-dns-resuelto.png)

### 6.3 Diagnóstico y validación de DNSBL

La lista YouTube estaba guardada y procesada, pero `www.youtube.com` seguía resolviendo a direcciones públicas. Se inspeccionó el archivo generado desde Diagnostics > Command Prompt:

```sh
grep -i youtube /var/unbound/pfb_dnsbl.conf
```

Se detectó que los dominios principales faltaban en el archivo y estaban incluidos en la Whitelist. Después de retirar las excepciones y recargar DNSBL, se limpió la caché de Windows y se verificó el resultado.

![Conflicto de excepciones](./07b-conflicto-whitelist.png)
![Resolución a VIP](./07c-dnsbl-verificacion.png)
![Bloqueo desde el navegador](./07-bloqueo-youtube.png)

### 6.4 Restricciones adicionales

Antes de aplicar las reglas, `nslookup www.youtube.com 8.8.8.8` devolvía direcciones públicas. Después, la consulta directa agotó su tiempo de espera y el DNS de pfSense continuó devolviendo la VIP de bloqueo.

![DNS externo antes](./07d-dns-externo.png)
![DNS externo después](./07e-bloqueo-dns-externo.png)

| Prueba | Resultado observado |
|---|---|
| `nslookup -type=A www.youtube.com` | 10.10.10.1 |
| `nslookup -type=A www.google.com` | IPv4 públicas |
| Google en Edge InPrivate | Acceso HTTPS permitido |
| `Test-NetConnection 8.8.8.8 -Port 853` | TcpTestSucceeded: False |
| `Test-NetConnection 1.1.1.1 -Port 443` | TcpTestSucceeded: False |
| Logs del firewall | Bloqueos UDP/53, UDP/443, TCP/853 y TCP/443 |

![Verificación DNS](./08b-verificacion-dns.png)
![Navegación permitida](./08a-navegacion-permitida.png)
![Pruebas TCP](./08c-bloqueo-dot-doh.png)
![Registros del firewall](./08d-logs-firewall.png)

Las pruebas TCP y los registros acreditan los destinos y protocolos observados, no todos los mecanismos posibles. No se realizó una prueba específica de DoQ ni de salida IPv6. Se observaron demoras intermitentes en algunas consultas DNS. Una fuente externa de pfBlockerNG (Talos_BL_v4) devolvió HTTP 403; el bloqueo personalizado se verificó a pesar de ello.

### 6.5 Control de acceso

Se inició sesión como operador y se solicitó `GET /firewall_rules.php?if=lan`. DevTools mostró HTTP 302 con encabezado `Location: /index.php`. La página de reglas no se presentó al operador en esta prueba.

![Sesión del operador](./08g-acceso-operador.png)
![Redirección HTTP](./08h-acceso-restringido.png)

## 7. Pendientes

- Verificar arranque y persistencia tras la detención inesperada de las máquinas virtuales.
- Comprobar reserva DHCP, clientes conectados, tabla de estados y estadísticas.
- Integrar Linux, SSH, Docker y servicios; comprobar comunicación entre clientes.
- Realizar exploración con Nmap y captura/análisis con Wireshark.
- Completar monitoreo y demostración en tiempo real.
