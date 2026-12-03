# Configuraciones públicas de seguridad

Estos archivos son copias recuperadas de la VM después de la etapa 3. No se aplican automáticamente: SSH y Netplan requieren consola de VirtualBox, respaldo, validación y autorización del responsable.

| Archivo | Destino Ubuntu | Condición de uso |
|---|---|---|
| [SSH](ssh/00-hardening.conf) | `/etc/ssh/sshd_config.d/00-hardening.conf` | Instalar sólo después de comprobar acceso mediante clave pública; conservar consola y sesión administrativa. |
| [Netplan](netplan/00-installer-config.yaml) | `/etc/netplan/00-installer-config.yaml` | Adaptar MAC e interfaces para otra VM; generar y probar desde consola. |
| [Extensiones OpenSSL](openssl/server.ext) | `~/rcd-ca/server.ext` | IP `192.168.56.10`, DNS `http-server`; no contiene claves. |

La [guía manual](../../docs/hardening-firewall.md) explica SSH, usuarios, red y certificados. La [procedencia](../../docs/procedencia-configuraciones.md) identifica los hashes de recuperación. Ningún script instala estas configuraciones ni genera una CA o una clave nueva.

No confundir algoritmo usado por el cliente con política del servidor: se utilizó Ed25519 con passphrase en Windows; el archivo SSH exige autenticación pública, pero no restringe todos los clientes a Ed25519. La contraseña local de Ubuntu continúa disponible para sudo y consola.

La evidencia [31c](../../evidencias/pruebas/31c-cadena-san-certificado.png) muestra SAN IP `192.168.56.10`, DNS `http-server` y verificación OpenSSL `OK` con CA explícita, propósito servidor e identidad IP. La [39b-Ubuntu](../../evidencias/firewall/39b-verificacion-consolidada-ubuntu.png) muestra `.10/24`, SSH activo y las cinco directivas efectivas tras el reinicio informado; no evalúa todos los bloques `Match` ni acredita por sí sola el contenido combinado de Netplan.
