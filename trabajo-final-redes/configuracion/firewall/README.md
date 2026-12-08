# Política UFW de la etapa 3

La política fue aplicada manualmente por el responsable y está respaldada por las capturas [36–39](../../evidencias/firewall/README.md) y las cuatro salidas UFW recuperadas. Las nuevas [39b-Ubuntu](../../evidencias/firewall/39b-verificacion-consolidada-ubuntu.png) y [39b-Windows](../../evidencias/firewall/39b-verificacion-consolidada-windows.png) confirman la política final y el escaneo externo de seis puertos después del reinicio informado. Este archivo documenta el estado; no es un script de aplicación.

## Estado recuperado

| Elemento | Valor |
|---|---|
| Estado | `active` |
| Logging | `on (low)` |
| Entrada predeterminada | `deny` |
| Salida predeterminada | `allow` |
| Tráfico enrutado predeterminado | `deny` |
| SSH | `ALLOW IN`, TCP/22, `enp0s8`, origen `192.168.56.1` |
| HTTP | `ALLOW IN`, TCP/80, `enp0s8`, origen `192.168.56.0/24` |
| HTTPS | `ALLOW IN`, TCP/443, `enp0s8`, origen `192.168.56.0/24` |

El estado final recuperado no conserva la regla temporal DENY. Las reglas se limitaron a IPv4; no se presenta esta etapa como una evaluación completa de IPv6.

## Consultas de sólo lectura

En la consola de Ubuntu, introducir la contraseña sudo cuando se solicite:

```bash
date --iso-8601=seconds
sudo ufw status verbose
sudo ufw status numbered
sudo ufw show added
sudo ufw show raw
```

`status verbose` muestra estado y políticas; `numbered` permite observar el orden de reglas administradas; `show added` presenta reglas añadidas; `show raw` amplía el inventario hacia las tablas que expone UFW. Una sola salida `status` no representa todas las reglas de Docker.

## Reproducción manual autorizada

Sólo para una instalación nueva, desde la consola de VirtualBox y después de confirmar que Windows usa `192.168.56.1` y Ubuntu tiene `enp0s8`. En una instalación existente, inspeccionar primero las reglas; no ejecutar `ufw reset` ni eliminar reglas ajenas. Mantener consola y sesión administrativa abiertas.

```bash
sudo ufw status verbose
sudo ufw status numbered
sudo ufw allow in on enp0s8 from 192.168.56.1 to any port 22 proto tcp
sudo ufw allow in on enp0s8 from 192.168.56.0/24 to any port 80 proto tcp
sudo ufw allow in on enp0s8 from 192.168.56.0/24 to any port 443 proto tcp
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw default deny routed
sudo ufw logging low
sudo ufw enable
sudo ufw status verbose
```

Confirmar la activación sólo desde consola y después de revisar las reglas. Abrir una conexión SSH nueva desde Windows antes de cerrar la anterior. No habilitar sudo sin contraseña ni automatizar esta secuencia dentro del despliegue web.

## Bloqueo controlado y recuperación

La prueba realizada bloqueó **TCP/443 desde `192.168.56.1`**; no todo el tráfico de esa IP. Repetirla sólo con autorización y con la consola VirtualBox disponible. No modificar TCP/22.

En Ubuntu:

```bash
sudo ufw insert 1 deny in on enp0s8 from 192.168.56.1 to any port 443 proto tcp
sudo ufw status numbered
```

En PowerShell de Windows:

```powershell
curl.exe --ssl-no-revoke --connect-timeout 5 -I https://192.168.56.10/apache1/
```

Se espera timeout mientras la regla está activa. Recuperar inmediatamente desde Ubuntu, eliminando la regla por su especificación y no por un número que puede haber cambiado:

```bash
sudo ufw delete deny in on enp0s8 from 192.168.56.1 to any port 443 proto tcp
sudo ufw status numbered
```

Repetir la petición: se espera `200 OK`. Una prueba futura no sustituye las capturas existentes ni autoriza a cambiar la política actual.

## Docker, alcance y registros

La salida recuperada contiene `DOCKER-USER` y `DOCKER-FORWARD`. El aislamiento depende también de publicar `8081–8083` exclusivamente en `127.0.0.1` y de las reglas que administra Docker; no se atribuye exclusivamente a UFW. El escaneo observado cubre seis puertos TCP desde Windows y no equivale a un inventario completo de exposición.

La exportación de etapa 3 no contiene un registro de eventos `UFW BLOCK`: sus cadenas raw muestran reglas LOG y contadores, no eventos de paquetes. El análisis trasladado se completó el 08/12/2026 con tres eventos visibles en la [evidencia 56 de etapa 4](../../evidencias/logs/56-firewall-registro-eventos-ufw-block.png). Para una investigación posterior puede consultarse:

```bash
sudo journalctl -k --since '10 minutes ago' --no-pager --grep='UFW BLOCK'
```

Si no hay salida, documentar esa ausencia; no inventar registros. Consultar la [guía](../../docs/hardening-firewall.md), la [matriz](../../docs/trazabilidad-etapa-3.md) y las [capturas pendientes](../../docs/capturas-pendientes-etapa-3.md).
