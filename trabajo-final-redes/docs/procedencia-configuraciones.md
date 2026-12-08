# Procedencia e integridad de la etapa 3

Las configuraciones de esta entrega proceden de Ubuntu Server, no de una reconstrucción del PDF. El responsable las exportó manualmente y las transfirió mediante SCP; la asistencia local no accedió a Ubuntu ni a claves privadas.

## Fuentes verificadas

- Repositorio: `rcd`, rama `avance/hardening-firewall`.
- Recuperación externa: `C:\Users\USER\Downloads\rcd-recuperacion-hardening`.
- Manifiesto original `SHA256SUMS`: SHA-256 `28cc8e700e8da11197b4d1c1b830c576133de170c4927b9351222c74c3fcb82e`.
- Los doce archivos enumerados por el manifiesto fueron verificados otra vez en Windows antes de utilizarlos. Las copias externas permanecen intactas.
- `contexto.txt` registra `2026-12-03T15:14:16+00:00`, hostname `http-server` y siete minutos de uptime. Es contexto de recuperación, no prueba completa de persistencia.
- PDF externo: `Guia_RCD_Etapa_3_Hardening_y_Firewall.pdf`, 29 páginas completas leídas por extracción de texto. SHA-256 calculado localmente: `a33c9fd54235e92695f9439a5fd05872e33fd2d449ef5bc2675f9b10c01eed4c`. Esta huella identifica el PDF leído; no había una huella independiente proporcionada para autenticarlo. No se incorpora al repositorio.
- La auditoría de cierre también contrastó `Guia_RCD_Etapa_3_Hardening_y_Firewall_v2.pdf`, 32 páginas, recuperado en la misma carpeta ahora ubicada en `C:\Users\USER\Downloads\redes [PARCIAL DE AHORA]\rcd-recuperacion-hardening`. SHA-256: `7a43ab3e347d182896489c3757878b90952f4d84c3b577db74a96613c3a53045`. Su página 32 reproduce los criterios y pesos informados por el responsable. Es una guía de aprendizaje, no la fuente académica original ni una calificación; no se dispone aquí del documento académico original para autenticar esa rúbrica. El PDF permanece externo.

La verificación local contrastó el manifiesto con la huella proporcionada y cada nombre con una lista explícita de doce archivos; rechazó nombres desconocidos o duplicados y comparó los hashes de los archivos. El responsable informó además de la comparación previa entre originales Ubuntu, exportaciones y recepción Windows.

## Configuraciones incorporadas

| Origen Ubuntu | Archivo del repositorio | SHA-256 recuperado |
|---|---|---|
| `/etc/ssh/sshd_config.d/00-hardening.conf` | [SSH](../configuracion/seguridad/ssh/00-hardening.conf) | `57c3dc59acbfc59d865d0c047d6dd5cb19b64425003dec47558986f0aadc9de3` |
| `/etc/netplan/00-installer-config.yaml` | [Netplan](../configuracion/seguridad/netplan/00-installer-config.yaml) | `fadfe12dbac4e7973d8b838a00241f8fcc0effd4cf4d782cedd8bc193094c24d` |
| `/etc/nginx/sites-available/rcd-http` | [Nginx](../configuracion/servidor/nginx/rcd-http.conf) | `abea49fb3a96540a204149292c931a63167141734d2ccdcb2eb5c95bcfd77f80` |
| `/home/favio/rcd-http/servidor/docker/httpd.conf` | [Apache](../configuracion/servidor/docker/httpd.conf) | `f9cbf38b99f9ea407b0596d4fed2f63ccb3812eb61cbcbd87536e68f83ffb6e4` |
| `/home/favio/rcd-http/servidor/docker/compose.yaml` | [Compose](../configuracion/servidor/docker/compose.yaml) | `ac66cecc72e0a96239b9e3dfc58eaf4e27e8bff4aa362b31d73820f8e37acfca` |
| `/home/favio/rcd-ca/server.ext` | [Extensiones TLS](../configuracion/seguridad/openssl/server.ext) | `5dde1858ab7c14b9715abe119c317366e615e164386b9ac10cc21f323448ce95` |

Los nombres destino difieren sólo donde lo requiere la organización existente, por ejemplo `rcd-http` → `nginx/rcd-http.conf`. La MAC de Netplan identifica esta VM y debe adaptarse al reproducir en otra máquina. Los comentarios originales de Apache se conservan.

### Normalización local explícita

Los hashes de la tabla identifican las fuentes recuperadas, intactas. En las copias del repositorio se eliminaron únicamente espacios al final de línea en Nginx y Apache para superar `git diff --check`; no se modificaron directivas. Sus hashes locales son distintos y no se presentan como copias byte-equivalentes:

| Copia normalizada | SHA-256 del repositorio |
|---|---|
| Nginx | `8a571ec0f4eb310998002e75b306676db75000cfe439586ba33fed56fc149289` |
| Apache | `f8d4e277b07b6bc67cd79fc6f2f88e33ad5d9d3d41d342b6b355784aeabed3a8` |

Las otras cuatro configuraciones se conservaron byte-equivalentes a sus fuentes. Los finales de línea de las configuraciones y scripts Linux son LF. La [validación local](validacion-etapa-3.md) registra el cotejo final, incluyendo cualquier ajuste posterior.

## Salidas UFW consultadas

`ufw-status-verbose.txt`, `ufw-status-numbered.txt`, `ufw-show-added.txt` y `ufw-show-raw.txt` respaldan el [informe de firewall](../configuracion/firewall/README.md). Se utilizan como fuentes de contraste; no se copia indiscriminadamente la carpeta externa.

La salida raw contiene cadenas Docker y reglas de logging con prefijo `[UFW BLOCK]`. Una regla LOG no es un evento registrado. En esa recuperación de etapa 3 no se obtuvo un journal o archivo de eventos que acreditara un bloqueo concreto. La [evidencia 56 de etapa 4](../evidencias/logs/56-firewall-registro-eventos-ufw-block.png) sí muestra tres eventos del 08/12/2026; es evidencia posterior, no contenido de la exportación histórica.

## Límites de integridad y ejecución

SHA-256 demuestra igualdad de bytes respecto del manifiesto identificado. No demuestra que el servidor cargara esos archivos, ni que otras inclusiones no alteren su comportamiento. SSH puede tener reglas `Match`; Netplan puede combinar YAML; Nginx puede incluir otros fragmentos; los contenedores pueden haberse creado con otra configuración. Las capturas y el contexto del responsable complementan los archivos, con los límites de la [matriz de trazabilidad](trazabilidad-etapa-3.md).

No se incorporan claves, certificados de esta instancia, `authorized_keys`, contraseñas o credenciales. Las rutas a claves aparecen únicamente como referencias operativas en configuraciones y procedimientos; sus contenidos permanecen fuera de Git.
