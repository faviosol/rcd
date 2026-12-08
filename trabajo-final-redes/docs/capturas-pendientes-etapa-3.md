# Estado final de capturas de la etapa 3

La validación funcional de la etapa 3 terminó satisfactoriamente según el responsable. Se inspeccionaron las siete capturas adicionales siguientes; no se reemplaza ni renumera ninguna imagen original. Este registro conserva su ruta para mantener los enlaces existentes.

## Capturas aportadas

| Evidencia | Resultado visible | Limitación |
|---|---|---|
| [31b — redirección](../evidencias/pruebas/31b-redireccion-http-https.png) | HTTP 301, Location HTTPS conserva `/apache1/`, Nginx sin versión. | Una ruta probada. |
| [31c — certificado](../evidencias/pruebas/31c-cadena-san-certificado.png) | Sujeto/emisor/fechas, SAN IP `.10` y DNS `http-server`; OpenSSL verify con CA, propósito servidor e IP devuelve OK. | No prueba almacén Windows, huella raíz ni revocación. |
| [35b — montajes](../evidencias/pruebas/35b-montajes-solo-lectura.png) | Seis montajes con RW=false en tres Apache. | No es un sistema de archivos completo de solo lectura. |
| [35c — Apache directo](../evidencias/pruebas/35c-restricciones-apache-directo.png) | Tres raíces 200, Apache sin versión y TRACE 405; directorio 403 y archivo conocido 200 en 8081. | Directorio/archivo solo en apache1; no se bloquea el archivo conocido. |
| [39b — Ubuntu](../evidencias/firewall/39b-verificacion-consolidada-ubuntu.png) | Uptime 2 minutos, IP `.10/24`, cuatro servicios activos, UFW final y SSH efectivo. | Reinicio real informado; no aparece su orden ni todos los YAML/Match. |
| [39b — script](../evidencias/firewall/39b-verificacion-consolidada-script.png) | Verificador termina sus comprobaciones locales para los tres Apache; certificado y Nginx correctos. | Sus avisos genéricos de reinicio/Nmap se resuelven con evidencia complementaria, no con el script solo. |
| [39b — Windows](../evidencias/firewall/39b-verificacion-consolidada-windows.png) | HTTP 301, tres HTTPS 200, Nmap 22/80/443 open y 8081–8083 filtered. | Seis puertos TCP; revocación omitida con --ssl-no-revoke. |

La propuesta única `firewall/39b-verificacion-consolidada-reinicio.png` se concretó en las tres imágenes reales Ubuntu, script y Windows. No se requiere crear ese nombre adicional. Las clasificaciones anteriores de «obligatoria» eran necesidades documentales, no criterios de una rúbrica académica.

## Omisiones decididas y etapa siguiente

| Propuesta anterior | Decisión final | Límite conservado |
|---|---|---|
| 27b — continuidad tras actualización | Omitida por redundancia con la consolidación final. | El error `ystemctl` en 27 permanece; 39b no reconstruye el estado exacto de la actualización original. |
| 28b — SSH en IP vigente | Omitida por redundancia. | 28 usa `.101`; 39b muestra `.10` y SSH efectivo, pero no repite un intento de contraseña desde Windows ni todos los Match. |
| 39c — instantánea final | Omitida por insuficiente valor adicional. | Nombre y estado apagado de la instantánea siguen informados, sin captura propia. |
| 37b — evento UFW BLOCK | Análisis trasladado y completado en la [evidencia 56 de etapa 4](../evidencias/logs/56-firewall-registro-eventos-ufw-block.png). | Las reglas LOG de etapa 3 no acreditan eventos; 56 muestra tres eventos posteriores del 08/12/2026, sin crear ni reemplazar una captura 37b. |

No quedan capturas obligatorias abiertas para el cierre acordado de la etapa 3. Permanecen sin validación funcional en Ubuntu `instalar-dependencias.sh` y `desplegar.sh`; la validación de requisitos/verificador no los acredita. Consultar el [informe final](validacion-etapa-3.md), la [matriz](trazabilidad-etapa-3.md) y los índices de [pruebas](../evidencias/pruebas/README.md) y [firewall](../evidencias/firewall/README.md) para las fuentes y límites.
