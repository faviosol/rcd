# Validación final de la etapa 3

La validación funcional de la etapa 3 terminó satisfactoriamente según el responsable del laboratorio. Esta actualización documental en `avance/hardening-firewall` incorpora la inspección de siete capturas nuevas y distingue resultados visibles de operaciones informadas. El asistente no ejecutó transferencias, comandos remotos ni cambios en Ubuntu; no se hicieron commits, push ni Pull Requests. `instalar-dependencias.sh` y `desplegar.sh` siguen sin validación funcional en Ubuntu.

## Archivos entregados

| Unidad | Archivos |
|---|---|
| Configuraciones públicas recuperadas | [SSH](../configuracion/seguridad/ssh/00-hardening.conf), [Netplan](../configuracion/seguridad/netplan/00-installer-config.yaml), [server.ext](../configuracion/seguridad/openssl/server.ext), [Nginx](../configuracion/servidor/nginx/rcd-http.conf), [Apache](../configuracion/servidor/docker/httpd.conf), [Compose](../configuracion/servidor/docker/compose.yaml) |
| Scripts existentes adaptados | [Requisitos](../configuracion/servidor/scripts/comprobar-requisitos.sh), [dependencias](../configuracion/servidor/scripts/instalar-dependencias.sh), [despliegue](../configuracion/servidor/scripts/desplegar.sh), [verificación](../configuracion/servidor/scripts/verificar.sh) |
| Pruebas y protección local | [Pruebas de guardas](../configuracion/servidor/tests/test_script_safety.py), [contrato Compose](../configuracion/servidor/tests/test_compose_model.py), [LF](../.gitattributes), [exclusión de material privado](../.gitignore) |
| Índices y operación | [README principal](../README.md), [servidor](../configuracion/servidor/README.md), [seguridad](../configuracion/seguridad/README.md), [firewall](../configuracion/firewall/README.md) |
| Procedimientos y trazabilidad | [Guía](hardening-firewall.md), [procedencia](procedencia-configuraciones.md), [matriz y discrepancias PDF](trazabilidad-etapa-3.md), [capturas pendientes](capturas-pendientes-etapa-3.md) |
| Evidencias y registro | Nuevos índices [27–35](../evidencias/pruebas/README.md) y [36–39](../evidencias/firewall/README.md). El registro de tareas es seguimiento local excluido de Git y no forma parte de la entrega pública. |

Las trece fotografías 27–39 ya estaban presentes al iniciar el trabajo y siguen sin modificaciones. No se incorporó el PDF ni se copiaron indiscriminadamente los archivos de recuperación. La diferencia entre hashes originales y copias normalizadas de Nginx/Apache está documentada en procedencia.

## Comprobaciones previas realizadas en Windows

Este apartado conserva los resultados de la integración anterior; sus conteos e inventarios corresponden a ese momento y no se presentan como comprobaciones repetidas en el cierre documental.

| Comprobación | Resultado observado |
|---|---|
| SHA-256 del manifiesto | Coincide con `28cc8e700e8da11197b4d1c1b830c576133de170c4927b9351222c74c3fcb82e`. |
| Doce archivos del manifiesto | Coinciden; lista explícita sin nombres desconocidos ni duplicados. |
| Lectura del PDF | Las 29 páginas completas tienen texto extraíble; algunas columnas se desalinean. No contiene rúbrica académica. Se contrastaron configuraciones y capturas, sin tratarlo como acta independiente. |
| Test-first de guardas | Se observaron seis pruebas fallidas sobre los scripts previos; después de adaptarlos pasan las ocho pruebas de interfaz pública. |
| Regresión derivada de la revisión | Una prueba adicional sobre el JSON real de Compose pasa para los tres servicios: loopback, puertos, dos bind mounts RO, existencia de fuentes y política de reinicio. No inicia contenedores. |
| Sintaxis de scripts | Los cuatro `bash -n` pasan; repetidos por el responsable de integración. |
| Compose | `docker compose -f trabajo-final-redes/configuracion/servidor/docker/compose.yaml config --quiet` pasa sin daemon. |
| YAML | Compose y Netplan analizados correctamente por el escritor de infraestructura. |
| Diferencial de interfaz | Doce invocaciones base/actual comparadas: cambios de ayuda/guardas autorizados; requisitos sin argumentos conserva rechazo sin root. No es una prueba de comportamiento Linux. |
| Documentación | El escritor verificó 26 bloques Bash y 11 bloques PowerShell por análisis sintáctico, sin ejecutar sus comandos. |
| Formato | LF en configuraciones/scripts; `git diff --check` pasa. Las reglas locales también conservan LF en Markdown. |
| Conservación e integridad final | Huellas agregadas idénticas: 33 archivos históricos versionados, 39 PNG, 29 archivos de la cuarta evidencia y 14 fuentes externas. |
| Correspondencia con fuentes | Cuatro configuraciones byte-equivalentes; Nginx y Apache difieren exclusivamente en espacios finales, con hashes separados documentados. |
| Enlaces y alcance | 168 enlaces/anclas relativos válidos; 26 archivos de texto nuevos/modificados dentro de `trabajo-final-redes/`, todos UTF-8/LF y sin marcadores de claves privadas. Los trece PNG preexistentes completan el inventario de 39 archivos en diff/sin seguimiento. |
| Revisión independiente | Completada sin bloqueadores confirmados para la entrega local: siete probes estáticos y tres comprobaciones sobre JSON normalizado de Compose correctos; revisión visual de las trece capturas. No acredita ejecución Ubuntu. |

Git Bash requirió ejecución autorizada fuera del aislamiento porque no podía crear su canal de señales (`Win32 error 5`). La repetición pasó. El primer intento de limpiar el temporal también fue rechazado por aislamiento; la limpieza autorizada posterior fue confirmada. Se retiró la caché Python creada durante las pruebas. No se utilizaron esos fallos de entorno como pruebas funcionales fallidas de Ubuntu.

El revisor inspeccionó todos los requisitos S1–S7 y confirmó el orden de guardas, validación de candidatos, respaldo público selectivo y corte antes de recargar si falla `nginx -t`. Sus copias temporales aisladas fueron eliminadas y se confirmó la limpieza. La limitación de despliegue no transaccional permanece: tras recrear contenedores, un fallo posterior puede necesitar restauración manual de archivos y una revisión separada de Docker.

La revisión nativa de Gentleman está desactivada por preferencia global y se mantuvo así. El intento informativo de evaluación devolvió `unassessable` porque hay archivos sin seguimiento que requieren una declaración de inventario; no se inició un ciclo de revisión nativa ni se afirma aprobación nativa. La revisión independiente solicitada se realiza sobre los archivos locales, con riesgo explícito por seguridad, interfaces de scripts y despliegue.

El primer comprobador local de whitespace detectó los saltos Markdown de dos espacios en los nuevos índices de evidencias. Se normalizaron esos dos archivos antes de la revisión; la repetición del control de texto y enlaces pasó. No se normalizó ni reescribió documentación histórica.

## Cómo repetir las comprobaciones locales

Desde la raíz del repositorio en PowerShell, con Git Bash instalado:

```powershell
python -B -m unittest discover -s trabajo-final-redes/configuracion/servidor/tests -p 'test_*.py' -v
Get-ChildItem trabajo-final-redes/configuracion/servidor/scripts/*.sh | ForEach-Object {
    & 'C:\Program Files\Git\bin\bash.exe' -n $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Sintaxis inválida: $($_.Name)" }
}
docker compose -f trabajo-final-redes/configuracion/servidor/docker/compose.yaml config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Compose no válido.' }
git diff --check
```

La suite contiene ocho pruebas de guardas y una del modelo Compose; la última requiere Docker CLI y el plugin Compose, pero no un daemon. Las pruebas de scripts permiten seleccionar otro Bash mediante `RCD_TEST_BASH`. No ejecutar los scripts con `--aplicar` para comprobar su sintaxis. Los tests ejercitan ayuda, opciones y rechazos previos a privilegios, además de invariantes de configuración; no demuestran por sí solos el despliegue, la negativa de sobrescritura en un Ubuntu real o la recuperación tras un fallo parcial.

## Resultados finales del laboratorio

Se inspeccionaron las siete capturas nuevas sin modificarlas. Los índices de [pruebas](../evidencias/pruebas/README.md#capturas-adicionales-de-cierre) y [firewall](../evidencias/firewall/README.md#39b-verificación-consolidada-final) registran el detalle visible y sus límites.

| Fuente | Resultado confirmado visualmente | Límite |
|---|---|---|
| [31b](../evidencias/pruebas/31b-redireccion-http-https.png) | HTTP301, Location HTTPS conserva `/apache1/`; Nginx sin versión. | Una ruta probada, no todas las rutas/parámetros. |
| [31c](../evidencias/pruebas/31c-cadena-san-certificado.png) | Sujeto/emisor/validez y SAN IP `.10`/DNS `http-server`; OpenSSL con CA explícita, propósito sslserver e IP devuelve OK. | No muestra huella de la raíz ni prueba almacén Windows o revocación. |
| [35b](../evidencias/pruebas/35b-montajes-solo-lectura.png) | Contenido y httpd.conf con RW=false en los tres contenedores: seis montajes. | No prueba escritura intentada ni sistema de archivos completo RO. |
| [35c](../evidencias/pruebas/35c-restricciones-apache-directo.png) | Tres Apache directos HEAD200, Server Apache sin versión y TRACE405; directorio GET403 y archivo conocido GET200 en 8081. | Directorio/archivo solo en apache1; se impide listar, no descargar el archivo conocido. |
| [39b-Ubuntu](../evidencias/firewall/39b-verificacion-consolidada-ubuntu.png) | Uptime 2 minutos, `.10/24`, Nginx/Docker/SSH/UFW activos, política y tres allow finales, sshd -t seguido de cinco directivas efectivas. | Reinicio y secuencia informados; no orden de reinicio visible, todos los YAML Netplan ni todos los Match SSH. |
| [39b-script](../evidencias/firewall/39b-verificacion-consolidada-script.png) | verificar.sh con CA: certificado OK, Nginx válido, requisitos/configuración instalada y comprobaciones satisfactorias en tres Apache; backends en loopback. | Sin código de salida numérico ni captura separada de bash -n o ejecución individual de comprobar-requisitos.sh. |
| [39b-Windows](../evidencias/firewall/39b-verificacion-consolidada-windows.png) | HTTP301, tres HTTPS200; Nmap TCP22/80/443 open y8081–8083 filtered. | Seis puertos desde ese origen, no evaluación completa ni IPv6; curl usa --ssl-no-revoke. |

**Informado por el responsable:** revisión, transferencia mediante SCP y respaldo de `comprobar-requisitos.sh` y `verificar.sh`; ambos superaron `bash -n` y ejecución funcional en Ubuntu. También confirma un reinicio real y persistencia de la IP estática, SSH, Nginx, Docker, UFW y reglas finales; el verificador volvió a superar todas sus comprobaciones después del reinicio. La salida visible corrobora las comprobaciones locales, pero no documenta por sí sola la transferencia, respaldo o reinicio. Estos pasos no fueron ejecutados por el asistente.

El verificador mantiene el mensaje genérico «Pendientes: Nmap externo y validación consolidada tras reinicio». El script no realiza esas operaciones; el responsable informa que ya se completaron y las imágenes Ubuntu/Windows aportan la evidencia complementaria. No se modifica el script para cambiar ese mensaje. La discordancia de tiempos de la captura 39 original se conserva, sin utilizarla como demostración exacta del arranque.

## Pendientes y límites conservados

- `instalar-dependencias.sh` y `desplegar.sh` siguen sin validación funcional en Ubuntu. Las comprobaciones sintácticas previas y el éxito de requisitos/verificador no acreditan su instalación o despliegue. El despliegue sigue sin transacción ni reversión automática.
- 27b, 28b y 39c se omiten por redundancia o insuficiente valor adicional. El error `ystemctl` de 27 y la IP histórica de 28 permanecen; la instantánea apagada sigue informada, sin captura propia. No quedan capturas obligatorias abiertas para el cierre acordado.
- La etapa 3 no aportó eventos reales `UFW BLOCK`; una regla LOG no equivale a un evento. El análisis trasladado se completó después, el 08/12/2026, con tres eventos visibles en la [evidencia 56 de etapa 4](../evidencias/logs/56-firewall-registro-eventos-ufw-block.png).
- Se conservan la ausencia de CRL/OCSP, la excepción de revocación Windows y la retirada posterior de la CA. No se evaluó completamente IPv6 ni se atribuye a UFW todo el aislamiento Docker. No se repitió la auditoría integral anterior.

## Comprobación de esta actualización documental

Se revisaron visualmente las siete capturas adicionales y se leyeron los diez documentos actualizados. Los 205 enlaces/anclas locales de esos documentos resuelven correctamente, incluidas las siete imágenes nuevas. `git diff --check` pasó. La comparación SHA-256 con el estado inicial de esta actualización confirma que solo cambiaron esos diez Markdown: scripts, configuraciones, imágenes, documentación histórica y registro ODD previo permanecen intactos.

No se ejecutaron pruebas funcionales ni sintácticas de scripts en este cierre: es una actualización documental; sus resultados Ubuntu proceden de las fuentes indicadas. No se repitió la auditoría integral ni se ejecutaron commits, push o Pull Requests.

## Separación propuesta de commits, sin ejecutarlos

| Propuesta | Unidad y archivos |
|---|---|
| `feat(seguridad): reproducir el despliegue endurecido con guardas` | Seis configuraciones, cuatro scripts, pruebas, reglas LF y exclusión de material privado; incluir la guía operativa del servidor y la documentación de procedencia/adaptación necesaria. Así no queda una revisión intermedia con configuración HTTPS y scripts HTTP antiguos. |
| `docs(redes): documentar la etapa 3 y su trazabilidad` | Guía manual, matriz, discrepancias, capturas propuestas, índices de evidencias y README principal; incluir las fotografías 27–39 ya existentes sólo después de revisión del responsable. |

Distribuir los README de seguridad/firewall con la unidad que describen; el registro de tareas y este informe acompañan el cierre documental. La unidad `feat` es mayor que la referencia orientativa de 400 líneas porque conserva Apache completo y mantiene configuración, comportamiento y pruebas coherentes; no se recortaron archivos para ajustarlos a una cifra. Revisar cada diff antes de seleccionar archivos. No se prepararon cambios en el índice ni se realizaron commits. Las unidades son propuestas de revisión, no una autorización de publicación.

**Riesgo de la implementación previa: items 2, 3 y 5** — configuración de seguridad, interfaces compartidas de scripts y despliegue. Las pruebas funcionales informadas solo cubren requisitos/verificador; instalador/desplegador siguen pendientes.

**Risk: none** — esta actualización modifica únicamente documentación vigente; no cambia scripts, configuraciones, imágenes ni registros históricos.
