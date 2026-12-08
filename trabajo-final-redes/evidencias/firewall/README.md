# Evidencias de firewall y persistencia

**Curso:** Redes y Comunicación de Datos — Trabajo final, Grupo 2 (HTTP/HTTPS).
**Fecha de pruebas:** 3 de diciembre de 2026, según capturas y contexto del responsable.
**Alcance:** fotografías originales 36–39 y tres adicionales 39b, sin modificaciones. Consultar la [política recuperada](../../configuracion/firewall/README.md), la [guía](../../docs/hardening-firewall.md) y la [matriz de trazabilidad](../../docs/trazabilidad-etapa-3.md).

## 36. Política UFW y escaneo desde Windows

**Comandos:** en Ubuntu `sudo ufw status verbose`; en Windows `nmap -sT -Pn -p 22,80,443,8081-8083 192.168.56.10`.

| Comprobación | Resultado visible |
|---|---|
| UFW | Active, logging low, deny incoming, allow outgoing y deny routed. |
| SSH | Allow TCP22 por enp0s8 desde `192.168.56.1`. |
| HTTP/HTTPS | Allow TCP80/443 por enp0s8 desde `192.168.56.0/24`. |
| Nmap | 22/80/443 open; 8081/8082/8083 filtered. |

**Interpretación y límites:** confirma esos seis puertos desde el origen Windows. No equivale a escaneo completo, prueba UDP o identificación de servicios por sus nombres convencionales. No atribuye exclusivamente a UFW el aislamiento Docker: también hay publicación en loopback y cadenas administradas por Docker.

![UFW activo y escaneo de seis puertos](36-firewall-ufw-activo.png)

## 37. Bloqueo temporal específico de HTTPS

**Comandos visibles:** petición `curl.exe --ssl-no-revoke --connect-timeout 5 -I https://192.168.56.10/apache1/` y `sudo ufw status numbered`.
**Resultado e interpretación:** hay una regla prioritaria DENY TCP443 por enp0s8 desde `192.168.56.1`, anterior al allow de la subred; curl termina por timeout.
**Límites:** se bloqueó HTTPS desde ese origen; no todo el tráfico de la IP. No aparece un evento de log `UFW BLOCK`.

![Bloqueo temporal de TCP443](37-bloqueo-ip-firewall.png)

## 38. Recuperación de HTTPS

**Comandos visibles:** eliminación de la regla mediante `sudo ufw delete deny in on enp0s8 from 192.168.56.1 to any port 443 proto tcp`, consulta numbered y repetición de curl.
**Resultado e interpretación:** desaparece la regla temporal; permanecen las tres reglas allow y una petición nueva obtiene HTTPS200 con encabezados.
**Límite:** demuestra recuperación de esa petición; no una prueba de todos los servicios o controles.

![Regla temporal retirada y HTTPS recuperado](38-recuperacion-acceso-https.png)

## 39. Servicios y acceso después del reinicio

**Comandos visibles:** `uptime`, `systemctl is-active nginx docker ssh ufw`, `sudo docker ps`, `sudo ufw status verbose` y tres peticiones HEAD HTTPS desde Windows.
**Resultado e interpretación:** cuatro servicios activos, tres contenedores con puertos en loopback, política UFW final y respuestas200 de los tres servicios. El responsable informa reconexión SSH a `.10` tras reiniciar.
**Límites:** existe discordancia entre uptime y los tiempos mostrados por Docker; no sirven como demostración exacta del arranque automático. La captura no vuelve a probar métodos, SSH efectivo, Netplan, restricciones Apache o montajes. El contexto informa creación posterior de `03-Hardening-Firewall-completado` con Ubuntu apagado; esta imagen no muestra la instantánea.

![Servicios, reglas y HTTPS después del reinicio](39-persistencia-hardening-reinicio.png)

## Registros y pruebas pendientes

Las salidas UFW recuperadas de etapa 3 contienen reglas LOG con prefijo `[UFW BLOCK]`, pero no un journal de eventos; no acreditan un bloqueo concreto. El [registro de capturas](../../docs/capturas-pendientes-etapa-3.md) recoge el cierre con 39b sin reemplazar 39. El análisis trasladado se completó después con tres eventos del 08/12/2026 en la [evidencia 56 de etapa 4](../logs/56-firewall-registro-eventos-ufw-block.png). 39c se omite por insuficiente valor adicional y la instantánea sigue informada, sin captura propia.

Las evidencias de hardening anteriores están en [pruebas27–35](../pruebas/README.md). La ubicación real de39 es esta carpeta; el inventario del PDF que la ubica en `pruebas/` se registra como errata.

## 39b. Verificación consolidada final

El responsable informa un reinicio real, persistencia de IP estática, SSH, Nginx, Docker, UFW y reglas finales, y repetición satisfactoria del verificador. Las tres imágenes complementan la captura 39 sin corregir su discordancia histórica de tiempos.

| Captura | Resultado visible | Límite |
|---|---|---|
| [Ubuntu](39b-verificacion-consolidada-ubuntu.png) | `uptime` de 2 minutos, `enp0s8` UP con `192.168.56.10/24`, Nginx/Docker/SSH/UFW activos; UFW active/low, deny incoming/routed y allow outgoing; tres allow finales sin DENY temporal. `sshd -t && sshd -T` llega a las cinco directivas: publickey sí, root/contraseña/interactiva no y AuthenticationMethods publickey. | El reinicio y la secuencia son informados; la imagen no muestra la orden de reinicio, todos los YAML Netplan ni todos los contextos SSH `Match`. |
| [Script](39b-verificacion-consolidada-script.png) | Ejecución de `verificar.sh --ca /home/favio/rcd-ca/ca.crt`: certificado `OK`, `nginx -t` satisfactorio y requisitos/configuración instalada comprobados. Apache1/2/3 superan identidad, métodos, encabezados, loopback, montajes y política. Puertos 8081–8083 en loopback. | No muestra código de salida numérico ni ejecución separada de `comprobar-requisitos.sh` o `bash -n`. Su mensaje final mantiene Nmap externo y reinicio como pendientes genéricos: no los comprueba por sí mismo; se complementa con Ubuntu, Windows y el informe del responsable. |
| [Windows](39b-verificacion-consolidada-windows.png) | HTTP `301` conserva `/apache1/`, Nginx sin versión; tres HTTPS `200`. Nmap TCP 22/80/443 `open` y 8081/8082/8083 `filtered`. | Solo seis puertos desde ese origen; no escaneo completo ni evaluación IPv6. curl usa `--ssl-no-revoke`; no se valida revocación. |

La revisión, transferencia SCP, respaldo, `bash -n` y ejecución funcional de `comprobar-requisitos.sh` y `verificar.sh` fueron informados por el responsable. La salida visible del verificador corrobora sus comprobaciones locales, sin acreditar la transferencia o el respaldo. `instalar-dependencias.sh` y `desplegar.sh` siguen sin validación funcional en Ubuntu.
