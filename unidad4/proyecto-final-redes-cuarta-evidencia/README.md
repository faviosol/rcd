# Implementación y administración de una infraestructura de red

**Curso:** Redes y Comunicación de Datos — Cuarta evidencia  
**Estado:** En desarrollo — avance del escenario 1

## Descripción

El proyecto implementa una infraestructura virtualizada en VirtualBox, administrada por pfSense CE. Se busca centralizar el direccionamiento, controlar el acceso a Internet, aplicar políticas de seguridad y proporcionar servicios mediante Docker.

## Infraestructura

| Equipo | Sistema | Dirección IPv4 | Estado |
|---|---|---|---|
| PFSENSE-FIREWALL | pfSense CE 2.7.2 | WAN: 10.0.2.15/24 (DHCP); LAN: 192.168.10.1/24 | Configurado y probado |
| WINDOWS-CLIENTE | Windows 10 Pro | 192.168.10.100 (DHCP, durante las pruebas) | Configurado y probado |
| Servidor Linux | Debian (alternativa prevista a Ubuntu) | Pendiente | Pendiente |

```mermaid
flowchart TD
    I[Internet] --> H[Conexión del anfitrión]
    H --> N[VirtualBox NAT]
    N -->|WAN em0| P[pfSense]
    P -->|LAN em1 - 192.168.10.1/24| L[RED-LAB - 192.168.10.0/24]
    L --> W[Windows - 192.168.10.100]
    L -. Integración pendiente .-> D[Debian - Docker]
```

## Avances

- [x] Instalación de pfSense y Windows en VirtualBox.
- [x] Configuración WAN, LAN, DHCP y DNS; acceso a Internet comprobado.
- [x] Bloqueo de YouTube mediante pfBlockerNG-devel y DNSBL.
- [x] Reglas para limitar DNS externo, DoT, DoQ, QUIC y DoH conocido; regla general IPv6 deshabilitada.
- [x] Creación y comprobación de un usuario de monitoreo con privilegios limitados.
- [ ] Verificar arranque y persistencia de las configuraciones tras el error crítico de VirtualBox.
- [ ] Reserva DHCP, revisión de estados, clientes conectados y estadísticas de tráfico.
- [ ] Integración del servidor Linux y despliegue de al menos tres servicios Docker.
- [ ] SSH, Nmap, Wireshark, monitoreo y validación de los servicios.
- [ ] Completar topología, informe, conclusiones y demostración práctica.

## Documentación

- [Configuración de pfSense](documentacion/configuracion-pfsense.md)
- [Pruebas y diagnóstico](documentacion/pruebas.md)
- [Evidencias](evidencias/)

Las pruebas del escenario 1 fueron realizadas el 1 de diciembre de 2026. La recuperación de las máquinas virtuales después del fallo de VirtualBox aún no ha sido verificada. Las restricciones implementadas reducen vías de evasión, pero no constituyen un bloqueo absoluto de YouTube.
