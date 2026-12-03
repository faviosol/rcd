# Trabajo Final — Administración y Seguridad de Servicios de Red

**Grupo 2 | Servicio:** HTTP con Apache y Nginx; HTTPS pendiente.

**Estado:** auditoría inicial documentada e infraestructura Docker/Nginx desplegada y probada por el responsable del laboratorio. Las capturas 16 a 25 registran el funcionamiento, la exposición de puertos, la caída de un backend, el estado tras reiniciar y la conectividad, con sus límites de evidencia. HTTPS, hardening y firewall aún no se implementan en esta etapa.

## Índice de avances

1. [Inventario y reconocimiento (Parte I)](evidencias/auditoria/README.md#1-inventario-del-servidor).
2. [Auditoría y matriz de riesgos (Parte II)](evidencias/auditoria/README.md#6-matriz-de-riesgos).
3. [Infraestructura Docker, Nginx y conectividad](evidencias/docker-proxy/README.md) y [guía reproducible de instalación y despliegue](configuracion/servidor/README.md).
4. Hardening y configuración segura (Parte III): pendiente.
5. Firewall y control de acceso (Parte IV): pendiente.
6. Análisis de tráfico Wireshark y HTTPS (Partes V y VI): [captura HTTP inicial](evidencias/wireshark/http-inicial.pcapng) conservada; pruebas de HTTPS pendientes.
7. Pruebas posteriores, registros, monitoreo e incidente (Partes VII a XI): pendientes. La caída controlada de Apache 2 documentada en esta etapa no sustituye esas actividades.

## Organización de evidencias

| Directorio | Contenido |
|---|---|
| `evidencias/auditoria/` | Estado inicial del servidor; capturas 01 a 15 y su informe |
| `evidencias/docker-proxy/` | Infraestructura Docker, Nginx y conectividad; capturas 16 a 25 |
| `evidencias/firewall/` | Reglas de firewall y restricciones de acceso |
| `evidencias/logs/` | Monitoreo, registros e incidentes |
| `evidencias/pruebas/` | Validaciones posteriores al hardening |
| `evidencias/wireshark/` | Análisis de tráfico y archivos PCAPNG |

La auditoría inicial se conserva como registro histórico. Las verificaciones de archivos realizadas en Windows se distinguen de las pruebas del laboratorio en Ubuntu dentro del [informe de Docker y Nginx](evidencias/docker-proxy/README.md#8-verificaciones-locales-en-windows-y-límites-documentales).

## Asistencia técnica

Se utilizó Codex CLI con Gentleman como herramienta de asistencia para preparar los archivos reproducibles, revisar las capturas y redactar la documentación. La instalación, el despliegue y las pruebas en Ubuntu fueron ejecutados por el responsable del laboratorio; la asistencia documental no sustituye las evidencias ni la validación humana.
