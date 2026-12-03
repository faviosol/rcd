#!/usr/bin/env bash
# Comprueba Ubuntu y las dependencias sin instalar ni modificar servicios.
set -euo pipefail
base=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
[[ $EUID -eq 0 ]] || { echo 'Ejecute con sudo bash.' >&2; exit 1; }
source /etc/os-release
[[ $ID == ubuntu ]] || { echo 'Se requiere Ubuntu.' >&2; exit 1; }
for command in docker nginx curl ss systemctl; do
    command -v "$command" >/dev/null || { echo "Falta: $command" >&2; exit 1; }
done
if systemctl is-active --quiet apache2; then
    echo 'Apache2 nativo debe estar detenido antes del despliegue.' >&2
    exit 1
fi
version=$(docker --host unix:///var/run/docker.sock version --format '{{.Server.Version}}')
[[ ${version%%.*} -ge 28 ]] || { echo 'Se requiere Docker Engine 28 o superior.' >&2; exit 1; }
docker --host unix:///var/run/docker.sock compose -f "$base/docker/compose.yaml" config --quiet
nginx -t
echo 'Requisitos y sintaxis verificados. Revise también los puertos antes de desplegar:'
ss -ltnp
