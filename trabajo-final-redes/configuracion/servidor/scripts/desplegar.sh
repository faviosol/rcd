#!/usr/bin/env bash
# Instala el sitio del laboratorio; conserva un respaldo antes de cambiar Nginx.
set -euo pipefail
base=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
bash "$base/scripts/comprobar-requisitos.sh"
for site in /etc/nginx/sites-enabled/*; do
    [[ -e $site || -L $site ]] || continue
    case "$site" in
        /etc/nginx/sites-enabled/default|/etc/nginx/sites-enabled/rcd-http)
            [[ -L $site ]] || { echo "Se esperaba un enlace: $site" >&2; exit 1; } ;;
        *) echo "Sitio ajeno al laboratorio: $site. Revisar manualmente." >&2; exit 1 ;;
    esac
done
backup=$(mktemp -d /var/backups/rcd-http.XXXXXX)
cp -a /etc/nginx "$backup/nginx"
if [[ -e /var/www/rcd-http ]]; then
    cp -a /var/www/rcd-http "$backup/contenido"
fi
echo "Respaldo previo: $backup"
docker --host unix:///var/run/docker.sock compose -f "$base/docker/compose.yaml" pull
docker --host unix:///var/run/docker.sock compose -f "$base/docker/compose.yaml" up -d
install -d -m 0755 /var/www/rcd-http
install -m 0644 "$base/nginx/index.html" /var/www/rcd-http/index.html
install -m 0644 "$base/nginx/rcd-http.conf" /etc/nginx/sites-available/rcd-http
ln -sfn /etc/nginx/sites-available/rcd-http /etc/nginx/sites-enabled/rcd-http
if [[ -L /etc/nginx/sites-enabled/default ]]; then
    unlink /etc/nginx/sites-enabled/default
fi
if ! nginx -t; then
    echo "Configuración inválida; no se recargó Nginx. Restaurar desde $backup." >&2
    exit 1
fi
systemctl enable docker nginx
if systemctl is-active --quiet nginx; then
    systemctl reload nginx
else
    systemctl start nginx
fi
bash "$base/scripts/verificar.sh"
