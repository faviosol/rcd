#!/usr/bin/env bash
# Instala dependencias solo tras autorización explícita; no configura hardening sensible.
set -euo pipefail
usage() {
    echo 'Uso: sudo bash scripts/instalar-dependencias.sh --aplicar'
    echo 'Sin --aplicar no se modifica el sistema. --help y --ayuda muestran esta información.'
    echo 'Instala Docker, Nginx, OpenSSL y UFW; puede iniciar servicios. Revise antes puertos y consola.'
    echo 'No ejecuta apt upgrade, no configura UFW/SSH/Netplan, no genera certificados ni modifica sudoers.'
}
apply=false
if (($# == 0)); then usage; exit 0; fi
while (($#)); do
    case "$1" in
        --help|--ayuda) usage; exit 0 ;;
        --aplicar) apply=true; shift ;;
        *) echo "Opción desconocida: $1" >&2; exit 2 ;;
    esac
done
[[ $apply == true ]] || { echo 'Se requiere --aplicar para instalar dependencias.' >&2; exit 2; }
[[ $EUID -eq 0 ]] || { echo 'Ejecute con sudo bash.' >&2; exit 1; }
source /etc/os-release
[[ $ID == ubuntu ]] || { echo 'Se requiere Ubuntu.' >&2; exit 1; }
if systemctl is-active --quiet apache2; then
    echo 'Apache2 nativo sigue activo. No se instalarán dependencias.' >&2
    exit 1
fi
# No eliminar paquetes existentes ni mezclar instalaciones incompatibles.
for package in docker.io docker-compose docker-compose-v2 podman-docker containerd runc; do
    if dpkg-query -W -f='${Status}' "$package" 2>/dev/null | grep -qx 'install ok installed'; then
        echo "Paquete potencialmente incompatible: $package. Revisar manualmente." >&2
        exit 1
    fi
done
apt-get update
apt-get install -y ca-certificates curl nginx openssl ufw iproute2
if [[ ! -e /etc/apt/sources.list.d/docker.sources && ! -e /etc/apt/sources.list.d/docker.list ]]; then
    install -d -m 0755 /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    cat > /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: ${UBUNTU_CODENAME:-$VERSION_CODENAME}
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
fi
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
systemctl enable --now docker
echo 'Dependencias instaladas. No se modificaron sudoers ni grupos de usuarios.'
