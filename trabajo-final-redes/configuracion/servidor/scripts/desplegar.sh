#!/usr/bin/env bash
# Despliega exclusivamente Nginx y los tres Apache, con autorización explícita.
set -euo pipefail
usage() {
    echo 'Uso: sudo bash scripts/desplegar.sh --aplicar --ca CERTIFICADO_RAIZ_PUBLICO [--reemplazar-sitio]'
    echo 'Sin argumentos solo muestra instrucciones. --help y --ayuda no requieren privilegios.'
    echo '--aplicar autoriza recrear contenedores e instalar/recargar el sitio del laboratorio.'
    echo '--reemplazar-sitio autoriza sustituir configuración o página existentes que sean diferentes.'
    echo 'Requiere TLS instalado e imagen Docker fijada ya descargada. No genera ni copia claves.'
    echo 'Mantenga consola de VirtualBox disponible. No hay reversión automática.'
}
apply=false
replace=false
ca=''
if (($# == 0)); then usage; exit 0; fi
while (($#)); do
    case "$1" in
        --help|--ayuda) usage; exit 0 ;;
        --aplicar) apply=true; shift ;;
        --reemplazar-sitio) replace=true; shift ;;
        --ca)
            [[ $# -ge 2 && $2 != --* ]] || { echo 'Falta el certificado público para --ca.' >&2; exit 2; }
            ca=$2; shift 2 ;;
        *) echo "Opción desconocida: $1" >&2; exit 2 ;;
    esac
done
[[ $apply == true ]] || { echo 'Se requiere --aplicar; no se realizaron cambios.' >&2; exit 2; }
[[ -n $ca ]] || { echo 'Se requiere --ca con el certificado raíz público.' >&2; exit 2; }
base=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
bash "$base/scripts/comprobar-requisitos.sh" --ca "$ca"
site_file=/etc/nginx/sites-available/rcd-http
content_file=/var/www/rcd-http/index.html
for path in "$site_file" /var/www/rcd-http "$content_file"; do
    [[ ! -L $path ]] || { echo "No se sobrescribe un enlace inesperado: $path" >&2; exit 1; }
done
for pair in "$site_file|$base/nginx/rcd-http.conf" "$content_file|$base/nginx/index.html"; do
    destination=${pair%%|*}
    source_file=${pair#*|}
    if [[ -e $destination ]] && ! cmp -s -- "$source_file" "$destination"; then
        [[ $replace == true ]] || {
            echo "Existe contenido diferente en $destination; revise y autorice --reemplazar-sitio." >&2
            exit 1
        }
    fi
done
for site in /etc/nginx/sites-enabled/*; do
    [[ -e $site || -L $site ]] || continue
    case "$site" in
        /etc/nginx/sites-enabled/default|/etc/nginx/sites-enabled/rcd-http)
            [[ -L $site && $(readlink -- "$site") == /etc/nginx/sites-available/"${site##*/}" ]] || {
                echo "Enlace inesperado: $site. Revisar manualmente." >&2; exit 1;
            } ;;
        *) echo "Sitio ajeno al laboratorio: $site. Revisar manualmente." >&2; exit 1 ;;
    esac
done

# Probar el candidato sin sustituir el sitio activo. Nginx abre internamente
# los archivos TLS instalados; el script no lee ni exporta la clave privada.
umask 077
candidate=$(mktemp -d /var/tmp/rcd-nginx.XXXXXX)
cleanup() {
    rm -f -- "$candidate/nginx.conf"
    rmdir -- "$candidate"
}
trap cleanup EXIT
cat > "$candidate/nginx.conf" <<EOF
include /etc/nginx/modules-enabled/*.conf;
pid "$candidate/nginx.pid";
error_log stderr;
events {}
http {
    include /etc/nginx/mime.types;
    include "$base/nginx/rcd-http.conf";
}
EOF
nginx -t -p "$candidate/" -c "$candidate/nginx.conf"
image=$(docker --host unix:///var/run/docker.sock compose -f "$base/docker/compose.yaml" config --images | sort -u)
[[ -n $image && $image != *$'\n'* ]] || { echo 'Se esperaba una única imagen Apache fijada.' >&2; exit 1; }
docker --host unix:///var/run/docker.sock image inspect "$image" >/dev/null || {
    echo "Descargue manualmente la imagen fijada antes de desplegar: $image" >&2; exit 1;
}
docker --host unix:///var/run/docker.sock run --rm --network none \
    --mount "type=bind,source=$base/docker/httpd.conf,target=/usr/local/apache2/conf/httpd.conf,readonly" \
    "$image" httpd -t

# Respaldar solo los archivos públicos que este despliegue puede sustituir.
backup=$(mktemp -d /var/backups/rcd-http.XXXXXX)
for file in "$site_file" "$content_file"; do
    if [[ -f $file ]]; then
        cp -p -- "$file" "$backup/$(basename -- "$file")"
    fi
done
for link in /etc/nginx/sites-enabled/default /etc/nginx/sites-enabled/rcd-http; do
    if [[ -L $link ]]; then
        cp -a -- "$link" "$backup/enlace-$(basename -- "$link")"
    fi
done
echo "Respaldo público previo: $backup. No hay reversión automática."
docker --host unix:///var/run/docker.sock compose -f "$base/docker/compose.yaml" up -d
install -d -m 0755 /var/www/rcd-http
install -m 0644 "$base/nginx/index.html" "$content_file"
install -m 0644 "$base/nginx/rcd-http.conf" "$site_file"
ln -sfn "$site_file" /etc/nginx/sites-enabled/rcd-http
if [[ -L /etc/nginx/sites-enabled/default ]]; then
    unlink /etc/nginx/sites-enabled/default
fi
if ! nginx -t; then
    echo "No se recargó Nginx. Revise archivos y restaure manualmente desde $backup." >&2
    exit 1
fi
systemctl enable docker nginx
if systemctl is-active --quiet nginx; then
    systemctl reload nginx
else
    systemctl start nginx
fi
bash "$base/scripts/verificar.sh" --ca "$ca"
