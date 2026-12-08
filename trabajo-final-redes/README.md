# Trabajo Final — Administración y Seguridad de Servicios de Red

**Grupo 2 | Servicio:** HTTPS con Nginx nativo y tres Apache en Docker; HTTP redirige a HTTPS.

**Estado:** etapa3 de hardening y firewall implementada manualmente en Ubuntu por el responsable y documentada con las evidencias27–39 y configuraciones reales recuperadas. IP operativa: `192.168.56.10`. La instantánea final informada es `03-Hardening-Firewall-completado`, creada con Ubuntu apagado. La validación funcional de la etapa 3 terminó satisfactoriamente según el responsable, complementada por siete capturas nuevas (31b, 31c, 35b, 35c y tres 39b). `comprobar-requisitos.sh` y `verificar.sh` fueron validados funcionalmente en Ubuntu; `instalar-dependencias.sh` y `desplegar.sh` siguen sin validación funcional en Ubuntu.

## Índice de avances

**Etapa 4 documentada:** tráfico, registros, monitoreo e incidentes del 08/12/2026, con [informe técnico y trazabilidad](docs/trafico-incidentes.md), 21 capturas y dos PCAPNG nuevos. Las limitaciones de evidencia se detallan en el informe; no se realizó un nuevo reinicio para su validación final.

1. [Inventario y reconocimiento (Parte I)](evidencias/auditoria/README.md#1-inventario-del-servidor).
2. [Auditoría y matriz de riesgos (Parte II)](evidencias/auditoria/README.md#6-matriz-de-riesgos).
3. [Infraestructura Docker, Nginx y conectividad](evidencias/docker-proxy/README.md) y [guía reproducible de instalación y despliegue](configuracion/servidor/README.md).
4. [Hardening y configuración segura](docs/hardening-firewall.md), [configuraciones públicas](configuracion/seguridad/README.md) y [evidencias27–35](evidencias/pruebas/README.md).
5. [Firewall y control de acceso](configuracion/firewall/README.md), con [evidencias36–39](evidencias/firewall/README.md).
6. [Análisis de tráfico HTTP/HTTPS y terminación TLS (etapa 4)](docs/trafico-incidentes.md#2-análisis-de-tráfico): evidencias 40–43.2 y dos PCAPNG; auditoría inicial conservada como [captura de paquetes](evidencias/wireshark/wirercd.pcapng) y [flujo textual](evidencias/wireshark/http-inicial-flujo.txt), con [procedencia y hashes](evidencias/wireshark/README.md#auditoría-inicial-captura-y-flujo-textual).
7. [Registros, monitoreo, tres incidentes y validación final (etapa 4)](docs/trafico-incidentes.md): ejecución del 08/12/2026, evidencias 44–59 y límites documentados. El monitoreo distingue la muestra de la captura 47 de los valores informados de otra toma.

## Organización de evidencias

| Directorio | Contenido |
|---|---|
| `evidencias/auditoria/` | Estado inicial del servidor; capturas 01 a 15 y su informe |
| `evidencias/docker-proxy/` | Infraestructura Docker, Nginx y conectividad; capturas históricas16–26 |
| `evidencias/firewall/` | Reglas, bloqueo temporal, recuperación y persistencia; capturas36–39 y tres 39b |
| [`evidencias/logs/`](evidencias/logs/README.md) | Registros 44–46, monitoreo 47–49 e incidentes y recuperación 50–57 |
| [`evidencias/pruebas/`](evidencias/pruebas/README.md) | Actualización, SSH, permisos, red, TLS y Apache; capturas27–35, 31b, 31c, 35b y 35c; validación final 58–59 |
| [`evidencias/wireshark/`](evidencias/wireshark/README.md) | Tráfico 40–43.2, PCAPNG HTTP/HTTPS nuevos y captura inicial histórica |

Los registros01–26, sus informes y sus referencias a `192.168.56.101` permanecen históricos e intactos. La cuarta evidencia de pfSense no forma parte de esta actualización.

## Documentación de la etapa3

| Documento | Propósito |
|---|---|
| [Guía manual](docs/hardening-firewall.md) | Procedimientos reproducibles, orden seguro y límites de ejecución. |
| [Procedencia e integridad](docs/procedencia-configuraciones.md) | Hashes, fuentes recuperadas y exclusión de secretos. |
| [Matriz de trazabilidad](docs/trazabilidad-etapa-3.md) | PDF, configuración, procedimiento, evidencia y resultado; discrepancias separadas. |
| [Capturas pendientes](docs/capturas-pendientes-etapa-3.md) | Capturas aportadas, límites y omisiones decididas; el análisis UFW BLOCK trasladado a etapa 4 se resolvió con la [evidencia 56](evidencias/logs/56-firewall-registro-eventos-ufw-block.png). |
| [Validación y propuesta de commits](docs/validacion-etapa-3.md) | Resultados finales Ubuntu/Windows, fuentes de evidencia y scripts aún no validados. |

La guía técnica original de 29 páginas no contiene una rúbrica académica. La matriz conserva los criterios y pesos informados por el responsable, también reproducidos en la guía externa v2; su [procedencia y límites](docs/trazabilidad-etapa-3.md) se distinguen de una fuente académica original, no adjunta. No se atribuye una calificación. No hay claves privadas, credenciales ni certificados de esta instancia en el repositorio.

## Asistencia técnica

Se utilizó Codex CLI con Gentleman como herramienta de asistencia para preparar los archivos reproducibles, revisar las capturas y redactar la documentación. La instalación, el despliegue y las pruebas en Ubuntu fueron ejecutados por el responsable del laboratorio; la asistencia documental no sustituye las evidencias ni la validación humana.
