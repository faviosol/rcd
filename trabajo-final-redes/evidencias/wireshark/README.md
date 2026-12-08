# Evidencias de tráfico HTTP y HTTPS

Ejecución del 08/12/2026. El [informe de etapa 4](../../docs/trafico-incidentes.md) contiene los comandos, resultados, correlación y limitaciones. Se conservan los nombres de etapa 4; la corrección de formato y procedencia de la auditoría inicial se detalla al final.

| Evidencia | Archivo |
|---|---|
| 40 | [40-trafico-http.pcapng](40-trafico-http.pcapng) |
| 40 | [40-wireshark-http-texto-plano.png](40-wireshark-http-texto-plano.png) |
| 41 | [41-trafico-https.pcapng](41-trafico-https.pcapng) |
| 41 | [41-wireshark-https-handshake-tls.png](41-wireshark-https-handshake-tls.png) |
| 42 | [42-wireshark-https-datos-cifrados.png](42-wireshark-https-datos-cifrados.png) |
| 43.1 | [43.1-tcpdump-http-interno-reverse-proxy.png](43.1-tcpdump-http-interno-reverse-proxy.png) |
| 43.2 | [43.2-tcpdump-http-interno-reverse-proxy.png](43.2-tcpdump-http-interno-reverse-proxy.png) |

Total etapa 4: cinco PNG (43 se divide en 43.1 y 43.2) y dos PCAPNG. Las evidencias históricas siguientes pertenecen a la auditoría inicial, no a esta ejecución.

## Auditoría inicial: captura y flujo textual

| Archivo histórico | Procedencia y contenido | SHA-256 |
|---|---|---|
| [wirercd.pcapng](wirercd.pcapng) | Copia íntegra del archivo externo `rcd-recuperacion-hardening/prueba del wiresharl/wirercd.pcapng`; 14 400 bytes y 26 paquetes Ethernet. | `ea32d99a7fc4e91610be30f507d060bdfa9d826332476edc26fb7aaf97c60d62` |
| [http-inicial-flujo.txt](http-inicial-flujo.txt) | Exportación textual antes denominada `http-inicial.pcapng`. Se cambió únicamente el nombre/extensión; conserva sus 11 370 bytes y no es un archivo de paquetes. | `62709e6ef526a82dc6e9ce15e18faa6b9e01734dd129ae6585f9e1ffba7729e7` |

La copia procede de `C:\Users\USER\Downloads\redes [PARCIAL DE AHORA]\rcd-recuperacion-hardening\prueba del wiresharl\wirercd.pcapng`. El original externo no se modificó. Su SHA-256 coincide con el de la copia incorporada; identifica los bytes recuperados, sin autenticar por sí solo la captura original.

La sesión del 03/12/2026, 02:12:34.908174600–02:12:45.848004800 UTC (02/12 en Perú), registra GET `/` y HTTP 200 entre Windows `192.168.56.1` y la IP histórica Ubuntu `192.168.56.101`. Coincide con la secuencia de [13](../auditoria/13-trafico-http.png) y el flujo de [14](../auditoria/14-http-sin-cifrado.png). El PCAPNG contiene 18 paquetes TCP y 2 HTTP, además de 2 ARP y 4 búsquedas SSDP `M-SEARCH` hacia `239.255.255.250:1900`; este tráfico incidental no constituye una prueba adicional del servidor HTTP.

El flujo TCP reconstruido coincide con el texto conservado al normalizar finales de línea y retirar una línea vacía adicional. No son archivos intercambiables: el texto no conserva paquetes, tiempos ni metadatos de captura. Tampoco duplican las sesiones de etapa 4.

La regla específica `-text` de [.gitattributes](../../.gitattributes) evita que Git normalice los finales de línea de `http-inicial-flujo.txt`, para conservar sus bytes y SHA-256 también al incorporarlo y recuperarlo en otro clon.

**Revisión previa a su incorporación:** `capinfos` y `tshark` reconocen el PCAPNG y leen sus 26 paquetes. No se detectaron paquetes truncados o malformados, encabezados HTTP de autorización/cookies, claves privadas ni bloques de secretos de descifrado. Se revisaron los metadatos de hardware, versión de Windows, aplicación de captura e interfaz Ethernet, así como el tráfico SSDP incidental. La copia conserva esos metadatos, IP privadas, MAC e identificador de interfaz; no fue anonimizada ni filtrada, para mantener la integridad del original. Esta revisión no equivale a una garantía universal de ausencia de datos sensibles ni a una publicación remota.
