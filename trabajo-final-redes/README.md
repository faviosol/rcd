# Trabajo Final — Administración y Seguridad de Servicios de Red

**Grupo 2 | Servicio:** HTTPS con Nginx nativo y tres Apache en Docker; HTTP redirige a HTTPS.

**Estado:** etapa3 de hardening y firewall implementada manualmente en Ubuntu por el responsable y documentada con las evidencias27–39 y configuraciones reales recuperadas. IP operativa: `192.168.56.10`. La instantánea final informada es `03-Hardening-Firewall-completado`, creada con Ubuntu apagado. La validación funcional de la etapa 3 terminó satisfactoriamente según el responsable, complementada por siete capturas nuevas (31b, 31c, 35b, 35c y tres 39b). `comprobar-requisitos.sh` y `verificar.sh` fueron validados funcionalmente en Ubuntu; `instalar-dependencias.sh` y `desplegar.sh` siguen sin validación funcional en Ubuntu.

## Índice de avances

1. [Inventario y reconocimiento (Parte I)](evidencias/auditoria/README.md#1-inventario-del-servidor).
2. [Auditoría y matriz de riesgos (Parte II)](evidencias/auditoria/README.md#6-matriz-de-riesgos).
3. [Infraestructura Docker, Nginx y conectividad](evidencias/docker-proxy/README.md) y [guía reproducible de instalación y despliegue](configuracion/servidor/README.md).
4. [Hardening y configuración segura](docs/hardening-firewall.md), [configuraciones públicas](configuracion/seguridad/README.md) y [evidencias27–35](evidencias/pruebas/README.md).
5. [Firewall y control de acceso](configuracion/firewall/README.md), con [evidencias36–39](evidencias/firewall/README.md).
6. Análisis de tráfico Wireshark y HTTPS (Partes V y VI): [captura HTTP inicial](evidencias/wireshark/http-inicial.pcapng) conservada; HTTPS operativo, análisis comparativo de tráfico aún pendiente.
7. Pruebas posteriores, registros, monitoreo e incidente (Partes VII a XI): pendientes. La caída controlada de Apache 2 documentada en esta etapa no sustituye esas actividades.

## Organización de evidencias

| Directorio | Contenido |
|---|---|
| `evidencias/auditoria/` | Estado inicial del servidor; capturas 01 a 15 y su informe |
| `evidencias/docker-proxy/` | Infraestructura Docker, Nginx y conectividad; capturas históricas16–26 |
| `evidencias/firewall/` | Reglas, bloqueo temporal, recuperación y persistencia; capturas36–39 y tres 39b |
| `evidencias/logs/` | Monitoreo, registros e incidentes |
| `evidencias/pruebas/` | Actualización, SSH, permisos, red, TLS y Apache; capturas27–35, 31b, 31c, 35b y 35c |
| `evidencias/wireshark/` | Análisis de tráfico y archivos PCAPNG |

Los registros01–26, sus informes y sus referencias a `192.168.56.101` permanecen históricos e intactos. La cuarta evidencia de pfSense no forma parte de esta actualización.

## Documentación de la etapa3

| Documento | Propósito |
|---|---|
| [Guía manual](docs/hardening-firewall.md) | Procedimientos reproducibles, orden seguro y límites de ejecución. |
| [Procedencia e integridad](docs/procedencia-configuraciones.md) | Hashes, fuentes recuperadas y exclusión de secretos. |
| [Matriz de trazabilidad](docs/trazabilidad-etapa-3.md) | PDF, configuración, procedimiento, evidencia y resultado; discrepancias separadas. |
| [Capturas pendientes](docs/capturas-pendientes-etapa-3.md) | Capturas aportadas, límites, omisiones decididas y análisis UFW BLOCK trasladado a la etapa 4. |
| [Validación y propuesta de commits](docs/validacion-etapa-3.md) | Resultados finales Ubuntu/Windows, fuentes de evidencia y scripts aún no validados. |

La guía PDF externa se contrastó completa y no se incorpora todavía a Git. No contiene una rúbrica académica con puntajes; no se inventaron criterios de evaluación. No hay claves privadas, credenciales ni certificados de esta instancia en el repositorio.

## Asistencia técnica

Se utilizó Codex CLI con Gentleman como herramienta de asistencia para preparar los archivos reproducibles, revisar las capturas y redactar la documentación. La instalación, el despliegue y las pruebas en Ubuntu fueron ejecutados por el responsable del laboratorio; la asistencia documental no sustituye las evidencias ni la validación humana.
