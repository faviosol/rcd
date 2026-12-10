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

## Diagramas definitivos y prototipo de topología digital

### Topología de red

![Topología observada: Windows, VirtualBox, NAT, Host-Only, Ubuntu y red Docker](docs/topologia.png)

[PNG para el informe](docs/topologia.png) · [SVG vectorial](evidencias/topologia/visualizacion-2d/topologia.svg) · [Vista HTML](evidencias/topologia/visualizacion-2d/topologia.html).

### Arquitectura HTTP y administración

![Arquitectura HTTP: cliente, UFW, SSH, Nginx, TLS, publicaciones loopback y Apache](docs/arquitectura.png)

[PNG para el informe](docs/arquitectura.png) · [SVG vectorial](evidencias/topologia/visualizacion-2d/http.svg) · [Vista HTML](evidencias/topologia/visualizacion-2d/http.html).

El [prototipo de topología digital de nivel 2](docs/topologia-digital/README.md) genera estas vistas mediante HTML, SVG y JavaScript nativo a partir del modelo JSON existente. Utiliza observaciones reales de Windows (**09/12/2026, 02:46:17 UTC**) y Ubuntu (**09/12/2026, 02:52:06 UTC**). Las rutas HTTP y la terminación TLS proceden de la configuración versionada de Nginx, cuyo hash se contrasta con el modelo; no se presentan como una lectura de la configuración desplegada.

Los diagramas diferencian alojamiento, pertenencia a redes y comunicación configurada. Las relaciones inferidas están identificadas y ninguna flecha acredita conectividad comprobada. Es una instantánea IPv4: **no implementa sincronización automática ni simulación predictiva (niveles 3 y 4)**. Estos niveles de madurez son independientes de las etapas del proyecto HTTP. Las exportaciones incluyen fechas y procedencia; no requieren publicar las adquisiciones privadas. Su regeneración desde un clon limpio requiere aportar localmente un modelo revisado, ya que `observaciones/` se excluye de Git.

Shumoku CLI 0.2.28 se conserva como antecedente experimental y visualizador complementario. Sus [ejemplos históricos](evidencias/topologia/README.md#resultados-gráficos-de-prueba) usan fixtures o configuración esperada y no reemplazan estas figuras basadas en observaciones reales. La investigación permanece cerrada temporalmente.

## Estado de la entrega académica

| Elemento | Estado comprobado en el repositorio |
|---|---|
| Diagramas requeridos | Disponibles en `docs/topologia.png` y `docs/arquitectura.png`, con SVG y HTML complementarios. |
| Configuraciones, procedimientos y evidencias | Disponibles en los índices anteriores; la [matriz de trazabilidad](docs/trazabilidad-etapa-3.md) y el [informe de etapa 4](docs/trafico-incidentes.md) distinguen resultados, fuentes y límites. |
| Informe académico final en PDF | Disponible en [docs/informe.pdf](docs/informe.pdf). |
| Enlace del video | Video de exposición terminado, según el responsable, disponible en la [carpeta de Google Drive de la entrega](https://drive.google.com/drive/folders/1l1iHG77ggj5geETHgS91Pkrz-VfnjnWZ?usp=drive_link). Los permisos de acceso no se han verificado. |
| Pruebas mediante ping, Nmap y traceroute | La matriz respalda ping y Nmap. La [evidencia 62](evidencias/topologia/62-tracert-windows-ubuntu.png) complementa el criterio con `tracert -d 192.168.56.10` desde Windows: traza completa, un salto y tres mediciones de 2, 2 y 1 ms. La captura no aporta fecha/hora; no prueba HTTP/HTTPS ni otras rutas. |
| Rúbrica y sustentación | La matriz recoge los criterios y pesos informados por el responsable; no está adjunta la rúbrica académica original. No se acredita una calificación ni la sustentación individual de 5–10 minutos mediante los archivos. |
| Publicación final | La entrega técnica está registrada en el commit `e0684c8` de `docs/entrega-final`. El cierre documental del README y el PDF está pendiente del siguiente commit; la publicación e integración en `main` siguen pendientes de autorización. |

Los scripts operativos se encuentran en [`configuracion/servidor/scripts/`](configuracion/servidor/scripts/), con instrucciones en la [guía del servidor](configuracion/servidor/README.md#interfaces-de-los-scripts). El directorio superior `scripts/` permanece reservado y contiene únicamente `.gitkeep`.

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

Las [evidencias de topología](evidencias/topologia/README.md) conservan las consultas manuales 60–61, la prueba de ruta 62, los experimentos Shumoku y las exportaciones 2D definitivas, con sus distintas procedencias.

Se utilizó Codex CLI con Gentleman como herramienta de asistencia para preparar los archivos reproducibles, revisar las capturas y redactar la documentación. La instalación, el despliegue y las pruebas en Ubuntu fueron ejecutados por el responsable del laboratorio; la asistencia documental no sustituye las evidencias ni la validación humana.
