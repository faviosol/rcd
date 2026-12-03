#!/usr/bin/env bash
# Consulta requisitos y configuración instalada; no instala ni recarga servicios.
set -euo pipefail
usage() {
    echo 'Uso: sudo bash scripts/comprobar-requisitos.sh [--ca CERTIFICADO_RAIZ_PUBLICO]'
    echo 'Consulta Ubuntu, Docker, Compose, TLS instalado y Nginx; no valida el candidato Apache.'
}
ca=''
while (($#)); do
    case "$1" in
        --help|--ayuda) usage; exit 0 ;;
        --ca)
            [[ $# -ge 2 && $2 != --* ]] || { echo 'Falta el certificado público para --ca.' >&2; exit 2; }
            ca=$2; shift 2 ;;
        *) echo "Opción desconocida: $1" >&2; exit 2 ;;
    esac
done
base=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
[[ $EUID -eq 0 ]] || { echo 'Ejecute con sudo bash.' >&2; exit 1; }
source /etc/os-release
[[ $ID == ubuntu ]] || { echo 'Se requiere Ubuntu.' >&2; exit 1; }
for command in docker nginx curl openssl ss systemctl stat cmp; do
    command -v "$command" >/dev/null || { echo "Falta: $command" >&2; exit 1; }
done
if systemctl is-active --quiet apache2; then
    echo 'Apache2 nativo debe estar detenido antes del despliegue.' >&2
    exit 1
fi
version=$(docker --host unix:///var/run/docker.sock version --format '{{.Server.Version}}')
[[ ${version%%.*} -ge 28 ]] || { echo 'Se requiere Docker Engine 28 o superior.' >&2; exit 1; }
for file in docker/compose.yaml docker/httpd.conf nginx/rcd-http.conf nginx/index.html; do
    [[ -f $base/$file ]] || { echo "Falta archivo del proyecto: $file" >&2; exit 1; }
done
for number in 1 2 3; do
    [[ -d $base/docker/sitios/apache$number ]] || { echo "Falta contenido apache$number." >&2; exit 1; }
done
docker --host unix:///var/run/docker.sock compose -f "$base/docker/compose.yaml" config --quiet
[[ -s /etc/nginx/ssl/server.crt && -s /etc/nginx/ssl/server.key ]] || {
    echo 'Instale manualmente el certificado y su clave antes de desplegar; no se generan automáticamente.' >&2
    exit 1
}
# Solo se consulta metadatos de la clave; nunca se muestra su contenido.
[[ $(stat -c '%a' /etc/nginx/ssl/server.key) == 600 &&
   $(stat -c '%u' /etc/nginx/ssl/server.key) == 0 ]] || {
    echo 'La clave TLS debe pertenecer a root y tener permisos 600.' >&2; exit 1;
}
openssl x509 -in /etc/nginx/ssl/server.crt -noout -checkend 0 >/dev/null
if [[ -n $ca ]]; then
    [[ -f $ca && $ca != *.key ]] || { echo '--ca requiere un certificado raíz público.' >&2; exit 1; }
    openssl verify -CAfile "$ca" -purpose sslserver -verify_ip 192.168.56.10 /etc/nginx/ssl/server.crt
fi
nginx -t
echo 'Requisitos y configuración instalada comprobados; no acredita el candidato ni el reinicio real.'
ss -ltnp
