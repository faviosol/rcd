# Evidencias del prototipo de topología: nivel 2

## Figuras definitivas de la entrega

| Vista | PNG requerido | Exportaciones complementarias |
|---|---|---|
| Topología de red | [docs/topologia.png](../../docs/topologia.png) | [SVG](visualizacion-2d/topologia.svg), [HTML](visualizacion-2d/topologia.html), [PNG original](visualizacion-2d/topologia.png) |
| Arquitectura HTTP | [docs/arquitectura.png](../../docs/arquitectura.png) | [SVG](visualizacion-2d/http.svg), [HTML](visualizacion-2d/http.html), [PNG original](visualizacion-2d/http.png) |

Las copias de entrega son idénticas a los PNG originales. Las figuras utilizan el modelo normalizado de las observaciones reales de Windows del 09/12/2026 a las 02:46:17 UTC y Ubuntu a las 02:52:06 UTC. Las rutas HTTP y TLS se contrastan con la configuración versionada de Nginx por SHA-256. Representan una instantánea, sin pruebas de conectividad, sincronización automática o simulación predictiva. La [guía del prototipo](../../docs/topologia-digital/README.md#visualización-2d-nativa-resultado-actual) explica la generación y sus límites. El modelo real y las adquisiciones privadas permanecen excluidos de Git; las exportaciones son autosuficientes para su revisión.

## Capturas manuales conservadas

Las capturas 60–61 fueron aportadas por el responsable después de sus consultas exploratorias manuales en Ubuntu; la 62 registra una prueba de ruta desde Windows. Se inspeccionaron visualmente y se conservan intactas. No proceden de la ejecución del recolector automatizado; no se conoce una fecha UTC explícita de observación en las imágenes.

| Evidencia | Resultado visible | SHA-256 |
|---|---|---|
| [60: interfaces y rutas](60-descubrimiento-interfaces-y-rutas.png) | NAT en `enp0s3` con `10.0.2.15/24`, gateway `10.0.2.2`; Host-Only `enp0s8` con `192.168.56.10/24`; loopback; `docker0` DOWN en `172.17.0.1/16` y bridge RCD UP en `172.18.0.1/16`; veth y rutas asociadas. | `27e4993c381d4701512600c18357a24fa96ac9a18428a6dc07c3ae3cb3814a2b` |
| [61: red Docker](61-descubrimiento-red-interna-docker.png) | `rcd-http_default`, subnet `172.18.0.0/16`, gateway `172.18.0.1`; apache1 `.3/16`, apache2 `.4/16`, apache3 `.2/16` en esa toma. | `a213ea8a5705b9614d005f262bce563205a535cfe095fd1355f41557b83bc088` |
| [62: ruta Windows → Ubuntu](62-tracert-windows-ubuntu.png) | `tracert -d 192.168.56.10`; un salto al destino, mediciones de `2 ms`, `2 ms` y `1 ms`, y «Traza completa». | `81199914422ce32b3b254f9b591b795d6ba31d83e890fa98c1fcfacec87d3d08` |

La evidencia 62 acredita únicamente la finalización de esa traza desde Windows al destino indicado. No acredita fecha/hora, otras rutas, conectividad HTTP/HTTPS ni el estado actual de los servicios. Es una evidencia manual complementaria para el criterio de ping, Nmap y traceroute; no se incorpora retrospectivamente al modelo JSON ni cambia el carácter configurado o inferido de los enlaces de los diagramas.

## Contraste con el modelo

La [configuración esperada](../../docs/topologia-digital/expected.json) coincide con la separación NAT/Host-Only y el nombre de la red Compose. No fija las IP Docker de 61: las direcciones del modelo observado se obtienen de la inspección real. Las capturas 60–61 se incluyen como fuentes manuales con hash, sin rellenar por ellas `observed.ubuntu`; la 62 permanece como evidencia complementaria independiente.

La [base de nivel 2](../../docs/topologia-digital/topologia-nivel2-base.yaml) declara que no hubo recolección; su procedencia y conservación se detallan en la [guía del prototipo](../../docs/topologia-digital/README.md#procedencia-de-la-base-y-conservación). `docker0` no se confunde con el bridge del proyecto ni con su gateway. Las publicaciones loopback son distintas de las IP y del puerto 80 interno de los contenedores.

## Resultados gráficos de prueba

| Archivo | Procedencia |
|---|---|
| [SVG de prueba](topologia-nivel2-prueba.svg) | Shumoku CLI 0.2.28 y YAML transformado desde fixtures. |
| [PNG de prueba](topologia-nivel2-prueba.png) | El mismo YAML, rasterizado por la CLI. |
| [HTML interactivo de prueba](topologia-nivel2-prueba.html) | El mismo YAML; representación navegable, sin sincronización con Ubuntu. |
| [SVG de la base esperada](topologia-nivel2-base.svg) | YAML base conservado, sin observaciones automatizadas. |

**Estos gráficos no son evidencias de descubrimiento real.** El ejemplo usa fecha ficticia de 2000, VM `VM-RCD-PRUEBA` e IP Docker sintéticas `.31/.42/.53`, distintas de la captura 61. El gráfico de prueba incluye una anotación visible de procedencia. Las relaciones de comunicación son configuradas, no sondeos de conectividad.

Los archivos se generan con los [comandos reproducibles](../../docs/topologia-digital/README.md#transformación-y-gráficos-reproducibles). La agrupación, cruces de líneas y distribución pertenecen al layout del renderizador; no acreditan aislamiento ni prestaciones de la infraestructura.
