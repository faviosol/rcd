# Prototipo RCD: descubrimiento y topología de nivel 2

## Visualización 2D nativa: resultado actual

Abrir [topologia.html](../../evidencias/topologia/visualizacion-2d/topologia.html) o [http.html](../../evidencias/topologia/visualizacion-2d/http.html) directamente en el navegador. Son archivos independientes y autosuficientes, sin servidor ni dependencias. Cada uno permite exportar SVG vectorial o PNG al doble de resolución y consultar procedencia, SHA-256, fechas por consulta y advertencias. Los SVG y PNG ya preparados están en [visualizacion-2d](../../evidencias/topologia/visualizacion-2d/).

Las salidas actuales reutilizan `observaciones/modelo-real/modelo.json`: Windows del **2026-12-09 02:46:17 UTC** y Ubuntu del **2026-12-09 02:52:06 UTC**. La fecha de transformación del JSON se muestra por separado. Las rutas HTTP y TLS se leen del archivo versionado `configuracion/servidor/nginx/rcd-http.conf`, comprobando su SHA-256 contra el modelo; no se atribuyen a una lectura de la configuración desplegada.

Desde la raíz del repositorio:

```powershell
node trabajo-final-redes/docs/topologia-digital/src/render-2d.mjs
node --test trabajo-final-redes/docs/topologia-digital/tests/*.test.mjs
node trabajo-final-redes/docs/topologia-digital/tests/check-2d-browser.mjs
```

El último comando utiliza Edge instalado, comprueba ambas vistas y escribe `topologia.png` (3840 × 3400) y `http.png` (3840 × 4080). Acepta la ruta de otro Chromium como primer argumento. Informa el perfil temporal creado fuera del repositorio para que se retire una vez cerrado el navegador. Alternativamente, usar los botones de exportación del HTML. `render-2d.mjs --help` documenta las rutas opcionales; nunca ejecuta los recolectores.

La implementación consta de `src/views-2d.mjs` (adaptación semántica, disposición y renderizadores puros) y `src/render-2d.mjs` (lectura local y generación). El modelo original permanece independiente y sin modificaciones. `buildPresentation` produce escenas con nodos, grupos, fuentes y relaciones tipadas que pueden consumir futuros renderizadores, incluido React Three Fiber, sin incorporarlo ahora.

La contención indica alojamiento, las líneas sin flecha indican pertenencia y las flechas discontinuas representan comunicación configurada. Las asociaciones entre NIC, interfaz y VM se señalan como inferidas. No hay pruebas de tráfico, certificados o aplicación efectiva de UFW. La vista resume IPv4; no inventa recursos fuera del alcance del JSON ni detalla veth/IPv6. No se encontraron imágenes en `referencias-diseno`. La disposición está preparada para este laboratorio, no es un motor general de grafos: contenido excesivo provoca un error antes de escribir, en lugar de reducir silenciosamente la fuente. El lector Nginx admite solo el subconjunto explícito de esta configuración, no toda su gramática.

Validación observada: 15 pruebas Node correctas; ambas vistas abiertas en Edge sin errores JavaScript, textos o tarjetas superpuestos, textos fuera de tarjetas ni conexiones que atraviesen otras tarjetas. Fuente mínima del SVG: 22 px. Exportaciones PNG comprobadas por firma y dimensiones, SVG independiente abierto como XML válido y controles de tamaño probados. Para conservar legibilidad en el informe, preferir SVG o una página dedicada por figura; reducir cualquier gráfico a una columna también reduce el texto. No hay sincronización ni simulación. No se instalaron dependencias ni se modificaron recolectores o infraestructura.

Risk: none. Presentación local añadida sin cambiar contratos existentes, datos observados, recolectores, dependencias o infraestructura. La revisión nativa estaba desactivada globalmente; no se activó ni ejecutó.

## Prototipo histórico conservado

La investigación y los experimentos Shumoku quedan cerrados temporalmente. Las secciones siguientes documentan el prototipo anterior y su estado de validación histórico; la descripción de recolección pendiente no corresponde a la instantánea real utilizada arriba. No es necesario ejecutar Shumoku para las vistas 2D.

Este prototipo obtiene una instantánea de solo lectura y la transforma en una topología Shumoku CLI **0.2.28**. Es el **nivel 2 de madurez**, distinto de las etapas de implementación del proyecto HTTP. No constituye un gemelo digital completo: no implementa sincronización continua, control de infraestructura ni experimentación predictiva (niveles 3–4).

Los ejemplos y gráficos de prueba usan datos sintéticos. **No se ha ejecutado el recolector real en Ubuntu ni la recolección complementaria de Windows/VirtualBox.** Las capturas manuales 60–61 son referencias independientes y no se convierten en observaciones automatizadas.

## Archivos y responsabilidades

| Archivo | Responsabilidad |
|---|---|
| [expected.json](expected.json) | Configuración esperada, servicios y publicaciones extraídos de los archivos públicos del proyecto; fuentes y SHA-256. No contiene IP fijas de contenedores. |
| [recolectar-ubuntu.py](recolectar-ubuntu.py) | Consultas locales a iproute2, Docker por su socket local, ss, UFW y systemd; proyecta solo datos del laboratorio y emite JSON. |
| [recolectar-windows.ps1](recolectar-windows.ps1) | Adaptador con `192.168.56.1` y NIC de una VM nombrada explícitamente; no enumera otras VM. Requiere `-Collect` para recolectar. |
| [src/model.mjs](src/model.mjs) | Valida sobres y normaliza recursos, procedencia, fallos parciales y diferencias respecto de lo esperado. |
| [src/shumoku.mjs](src/shumoku.mjs) | Convierte el modelo al subconjunto YAML comprobado en 0.2.28; valida referencias y jerarquías y serializa YAML sin dependencias adicionales. |
| [src/cli.mjs](src/cli.mjs) | Lee archivos de observaciones y escribe `modelo.json` y `topologia.yaml`; nunca ejecuta recolectores ni SSH. |
| [fixtures/ubuntu-prueba.json](fixtures/ubuntu-prueba.json), [fixtures/windows-prueba.json](fixtures/windows-prueba.json) | Datos sintéticos con `provenance.kind=fixture` y fecha ficticia de 2000. Sus IP Docker `.31/.42/.53` son de prueba, no las de la captura 61. |
| [tests/model.test.mjs](tests/model.test.mjs), [tests/test_recolector_ubuntu.py](tests/test_recolector_ubuntu.py), [tests/test_recolector_windows.ps1](tests/test_recolector_windows.ps1) | Pruebas del modelo/transformación y recolectores con comandos simulados. |
| [ejemplos/prueba/modelo.json](ejemplos/prueba/modelo.json), [ejemplos/prueba/topologia.yaml](ejemplos/prueba/topologia.yaml) | Resultado de la transformación de fixtures, rotulado como prueba. |
| [ejemplos/esperado/modelo.json](ejemplos/esperado/modelo.json), [ejemplos/esperado/topologia.yaml](ejemplos/esperado/topologia.yaml) | Ejemplo conservado sin recolección: `expected-only`, observaciones nulas. No es un fixture de infraestructura activa. |
| [topologia-nivel2-base.yaml](topologia-nivel2-base.yaml) | Base compatible con 0.2.28, copiada del ejemplo esperado con autorización del responsable. |
| [topologia-fase2-base.yaml](topologia-fase2-base.yaml) | Preliminar original, conservado intacto como referencia histórica; su nomenclatura y campos no son el contrato vigente. No usarlo para renderizar. |

## Procedencia de la base y conservación

El responsable autorizó crear el YAML corregido **sin sobrescribir** el preliminar ni eliminar `ejemplos/esperado`. `topologia-nivel2-base.yaml` es copia byte-equivalente de `ejemplos/esperado/topologia.yaml`, generado por el transformador a partir de `expected.json` y sin sobres de adquisición. Su nombre corrige «fase 2» por «nivel 2»; se conserva el nombre histórico del preliminar por instrucción expresa.

| Archivo conservado o creado | SHA-256 |
|---|---|
| `topologia-fase2-base.yaml` (original) | `785b77890b3bf08e00345a09dfc818500957d607824413b5be76794503fb5310` |
| `ejemplos/esperado/modelo.json` (conservado) | `42ac7e5011351e34971455f009979510080949c4ffa77711a9008949e55717f3` |
| `ejemplos/esperado/topologia.yaml` (conservado) | `70d8ddc9c72eb75310e6d68cc2d0817039017c94d2392b67a2f4169be02fed13` |
| `topologia-nivel2-base.yaml` (copia nueva) | `70d8ddc9c72eb75310e6d68cc2d0817039017c94d2392b67a2f4169be02fed13` |

## Esquema y compatibilidad exacta

Se contrastó el paquete local `@shumoku/cli@0.2.28` (`package.json`, ayuda y parser incluido en `dist/shumoku.js`). Context7 devolvió documentación 0.2.6 al solicitar 0.2.28; no se tomó esa versión como contrato de aceptación. La validación funcional corresponde al render con la CLI exacta, no solo al validador local.

El YAML vigente usa `version: "2.0.0"` como versión del documento, **no como versión de la CLI**; `nodes`, `links.from/to` con extremos `{node: id}`, y `subgraphs` planos con `parent`. Los nodos usan `label`, `shape`, `parent` y `metadata`. `groups`, `segments`, `endpoints`, `group`, `host`, `software` y `virtual` del preliminar no se usan: el parser no los interpreta como relaciones funcionales. Las IP se expresan en etiquetas del recurso normalizado.

El paquete CLI no expone una API pública de parser importable. El validador del prototipo comprueba su subconjunto y referencias; **el render real con 0.2.28 es el contraste del parser externo**. Se genera YAML porque la entrada JSON de la CLI sigue otro camino y no debe suponerse equivalente al esquema abreviado YAML.

## Modelo y límites de observación

`rcd.discovery/v1` identifica los sobres de adquisición, `rcd.expected/v1` la configuración esperada y `rcd.topology/v1` el modelo normalizado. Cada consulta registra fecha UTC, comando, estado y datos; los agregados incluyen `commands` con sus consultas individuales. Los fallos se expresan mediante códigos fijos sin stderr arbitrario. Un estado `error/unavailable` no se convierte en `active` ni se completa con datos esperados.

El modelo separa `expected`, `observed.ubuntu`, `observed.windows`, `sources`, `warnings` y `dataKind`. `generatedAt` es la fecha de transformación, no la de observación. `observedAt` conserva la fecha de cada sobre y consulta. `sources.path` se interpreta desde este directorio del prototipo, aunque el JSON de salida se guarde en otra carpeta. `schemaVersion` y el espacio `extensions` permiten evolucionar el formato sin implementar todavía niveles superiores.

- Las IP y prefijos de contenedores proceden de la inspección Docker, no del número del servicio ni de la captura 61. Se prueban cambios de IP sin modificar `expected.json`.
- La red `rcd-http_default` es distinta de `docker0`; la primera aloja los tres backends. El estado DOWN de `docker0` no implica caída de la red RCD.
- NAT y Host-Only son redes distintas; las interfaces guest y el gateway se observan en Ubuntu, mientras el modo de NIC requiere la observación complementaria de VirtualBox. No se comprueba automáticamente la identidad entre la VM nombrada y el guest.
- Loopback representa las publicaciones `127.0.0.1:8081–8083`, que Docker reenvía al puerto 80 de cada contenedor sobre bridge. No se presentan los puertos 8081–8083 como puertos del contenedor.
- Los grupos y líneas discontinuas expresan alojamiento/configuración. Las líneas de comunicación no acreditan conexiones probadas, TLS válido ni reglas efectivamente aplicadas a un paquete. La agrupación visual depende del layout de Shumoku; no es una frontera de aislamiento.
- Las consultas no son atómicas: recursos pueden cambiar entre comandos. La ausencia de resultados no acredita ausencia global de exposición o de recursos fuera del alcance.
- Se filtran interfaces de laboratorio, rutas asociadas, servicios indicados y puertos 22/80/443/8081–8083. No es un inventario de toda la máquina, escaneo externo, auditoría IPv6 ni verificación de todas las reglas nftables/Docker.

## Pruebas locales sin infraestructura

Desde la raíz del repositorio, con Python 3, Windows PowerShell 5.1 y Node 22 disponibles:

```powershell
python -B -m unittest discover -s trabajo-final-redes/docs/topologia-digital/tests -p test_recolector_ubuntu.py
powershell -NoProfile -ExecutionPolicy Bypass -File trabajo-final-redes/docs/topologia-digital/tests/test_recolector_windows.ps1
node --test trabajo-final-redes/docs/topologia-digital/tests/model.test.mjs
```

No requieren Pester, Docker Desktop, servicios nuevos ni dependencias npm del prototipo. Los comandos del sistema se simulan en las pruebas de adquisición. Las pruebas no sustituyen la ejecución real del recolector en Ubuntu o Windows/VirtualBox.

## Revisión y recolección real: ejecución manual posterior

No hay ejecución remota automática ni transferencia realizada por este prototipo. Revisar el código y transferir únicamente el recolector público a una carpeta elegida en Ubuntu mediante un canal autorizado. No copiar claves ni carpetas de certificados. No ejecutar por SSH una cadena automática de instalación/recolección.

En una **consola Ubuntu**, situada en la carpeta que contiene el archivo revisado:

```bash
less recolectar-ubuntu.py
python3 -B recolectar-ubuntu.py --help
python3 -B recolectar-ubuntu.py --plan
# Solo tras revisar el plan; crea un resultado con nombre nuevo.
snapshot_file="observacion-ubuntu-$(date -u +%Y%m%dT%H%M%SZ).json"
(set -C; sudo python3 -B recolectar-ubuntu.py > "$snapshot_file")
collection_status=$?
python3 -B -m json.tool "$snapshot_file" > /dev/null
printf 'Archivo: %s; salida del recolector: %s\n' "$snapshot_file" "$collection_status"
```

Las consultas Docker seleccionan explícitamente `unix:///var/run/docker.sock`; no usan un contexto remoto ambiental. La ejecución con privilegios permite consultar Docker/UFW: revisar el script antes de usar sudo. El recolector no instala servicios ni aplica configuraciones. Salida 0 indica consultas satisfactorias; 1 indica colección parcial: conservar el JSON y revisar `status/error`, sin inventar datos faltantes. No ejecutar una colección real desde las pruebas.

En Windows, desde este directorio, después de revisar el archivo y tener `VBoxManage` en PATH:

```powershell
Get-Content .\recolectar-windows.ps1
.\recolectar-windows.ps1 -Plan
$RcdVmName = Read-Host 'Nombre exacto de la VM Ubuntu del laboratorio'
New-Item -ItemType Directory -Path .\observaciones -Force | Out-Null
$RcdWindowsSnapshot = Join-Path .\observaciones ("windows-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.json')
.\recolectar-windows.ps1 -Collect -VMName $RcdVmName | Out-File -LiteralPath $RcdWindowsSnapshot -Encoding utf8
Get-Content -LiteralPath $RcdWindowsSnapshot -Raw | ConvertFrom-Json | Select-Object schemaVersion, platform, observedAt
```

No se enumera el conjunto de VM. `showvminfo` se proyecta a NIC; UUID, discos, carpetas compartidas, opciones VRDE y campos ajenos se descartan. Las observaciones reales se guardan en `observaciones/`, excluida de Git. Conservar y revisar allí el JSON Ubuntu transferido manualmente, sin incorporarlo indiscriminadamente a evidencias públicas.

## Transformación y gráficos reproducibles

Desde la raíz del repositorio, el ejemplo sintético se regenera únicamente en `ejemplos/prueba`:

```powershell
node trabajo-final-redes/docs/topologia-digital/src/cli.mjs --ubuntu trabajo-final-redes/docs/topologia-digital/fixtures/ubuntu-prueba.json --windows trabajo-final-redes/docs/topologia-digital/fixtures/windows-prueba.json --output trabajo-final-redes/docs/topologia-digital/ejemplos/prueba
npx.cmd --offline --yes @shumoku/cli@0.2.28 --version
npx.cmd --offline --yes @shumoku/cli@0.2.28 render trabajo-final-redes/docs/topologia-digital/ejemplos/prueba/topologia.yaml -f svg -o trabajo-final-redes/evidencias/topologia/topologia-nivel2-prueba.svg
npx.cmd --offline --yes @shumoku/cli@0.2.28 render trabajo-final-redes/docs/topologia-digital/ejemplos/prueba/topologia.yaml -f png -o trabajo-final-redes/evidencias/topologia/topologia-nivel2-prueba.png
npx.cmd --offline --yes @shumoku/cli@0.2.28 render trabajo-final-redes/docs/topologia-digital/ejemplos/prueba/topologia.yaml -f html -o trabajo-final-redes/evidencias/topologia/topologia-nivel2-prueba.html
```

`--offline` exige que 0.2.28 ya esté en caché. Si no lo está, detenerse y autorizar por separado su descarga; no sustituirlo por una versión diferente. PNG usa la dependencia de rasterizado de esa CLI; no necesita un navegador ni una aplicación React. No se incorporan dependencias nuevas al prototipo.

Para validar o visualizar la base conservada, sin regenerarla:

```powershell
npx.cmd --offline --yes @shumoku/cli@0.2.28 render trabajo-final-redes/docs/topologia-digital/topologia-nivel2-base.yaml -f svg -o trabajo-final-redes/evidencias/topologia/topologia-nivel2-base.svg
```

Después de obtener y revisar **observaciones reales**, desde este directorio, sustituir solo el nombre del archivo Ubuntu por el transferido:

```powershell
$RcdUbuntuSnapshot = Read-Host 'Ruta del JSON Ubuntu revisado'
node .\src\cli.mjs --ubuntu $RcdUbuntuSnapshot --windows $RcdWindowsSnapshot --output .\observaciones\modelo-real
npx.cmd --offline --yes @shumoku/cli@0.2.28 render .\observaciones\modelo-real\topologia.yaml -f html -o .\observaciones\modelo-real\topologia.html
```

El nombre `modelo-real` no acredita la autenticidad del archivo: comprobar `provenance`, fechas, origen y errores antes de interpretar o publicar. Un modelo que mezcla un fixture con datos reales conserva el rótulo de prueba. No sobrescribir los ejemplos esperados, el preliminar ni las capturas manuales.

## Evidencias y estado de validación

Consultar [el índice de evidencias](../../evidencias/topologia/README.md) para las capturas 60–61, sus hashes, comparación con el modelo y gráficos de prueba. No se atribuye fecha de observación automatizada a una captura que no la aporta.

La validación propia comprende 10 pruebas Python de adquisición simulada, pruebas PowerShell simuladas y 9 pruebas Node. El render con la CLI exacta se realiza por separado. La verificación independiente detectó una pérdida de escuchas comodín: el normalizador ahora conserva `address: "*"` sin inventar una IP o familia, con prueba de regresión. La evaluación Gentleman y la verificación independiente se registran al cierre sin confundirlas con un descubrimiento real ni con aprobación para publicar o hacer commits.
