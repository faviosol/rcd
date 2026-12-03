#!/usr/bin/env bash
# Comprueba HTTP/HTTPS y Apache local sin alterar reglas, servicios o certificados.
set -euo pipefail
usage() {
    echo 'Uso: sudo bash scripts/verificar.sh --ca CERTIFICADO_RAIZ_PUBLICO'
    echo 'Comprueba confianza/IP TLS, redirecciones, métodos, encabezados, Apache y montajes.'
    echo 'No usa -k, no bloquea UFW, no reinicia y no demuestra persistencia por sí solo.'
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
[[ -n $ca ]] || { echo 'Se requiere --ca con el certificado raíz público.' >&2; exit 2; }
base=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
bash "$base/scripts/comprobar-requisitos.sh" --ca "$ca"
for service in docker nginx; do
    systemctl is-enabled --quiet "$service"
    systemctl is-active --quiet "$service"
done
curl_options=(--silent --show-error --connect-timeout 5 --max-time 10 --noproxy '*')
tls_options=(--cacert "$ca" --resolve 192.168.56.10:443:127.0.0.1)
origin=https://192.168.56.10
fail() { echo "Comprobación fallida: $*" >&2; exit 1; }
check_headers() {
    local headers=$1
    grep -Fxiq 'X-Content-Type-Options: nosniff' <<< "$headers" || fail 'X-Content-Type-Options'
    grep -Fxiq 'X-Frame-Options: DENY' <<< "$headers" || fail 'X-Frame-Options'
    grep -Fxiq 'Referrer-Policy: no-referrer' <<< "$headers" || fail 'Referrer-Policy'
    grep -Fxiq "Content-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'" <<< "$headers" || fail 'Content-Security-Policy'
    grep -Fxiq 'Server: nginx' <<< "$headers" || fail 'Server sin versión'
}
for number in 1 2 3; do
    port=$((8080 + number))
    service="apache$number"
    id=$(docker --host unix:///var/run/docker.sock compose -f "$base/docker/compose.yaml" ps -q "$service")
    [[ -n $id ]] || fail "$service no está activo"
    binding=$(docker --host unix:///var/run/docker.sock inspect --format '{{json .HostConfig.PortBindings}}' "$id")
    [[ $binding == "{\"80/tcp\":[{\"HostIp\":\"127.0.0.1\",\"HostPort\":\"$port\"}]}" ]] || fail "$service publicación loopback"
    policy=$(docker --host unix:///var/run/docker.sock inspect --format '{{.HostConfig.RestartPolicy.Name}}' "$id")
    [[ $policy == unless-stopped ]] || fail "$service política de reinicio"
    for destination in /usr/local/apache2/htdocs /usr/local/apache2/conf/httpd.conf; do
        writable=$(docker --host unix:///var/run/docker.sock inspect --format "{{range .Mounts}}{{if eq .Destination \"$destination\"}}{{.RW}}{{end}}{{end}}" "$id")
        [[ $writable == false ]] || fail "$service montaje $destination"
    done
    for method in GET HEAD; do
        method_options=()
        if [[ $method == HEAD ]]; then method_options=(--head); fi
        code=$(curl "${curl_options[@]}" "${tls_options[@]}" "${method_options[@]}" \
            --output /dev/null --write-out '%{http_code}' "$origin/$service/")
        [[ $code == 200 ]] || fail "$service $method=$code"
    done
    body=$(curl "${curl_options[@]}" "${tls_options[@]}" --fail "$origin/$service/")
    [[ $body == *"<h1>Apache $number</h1>"* ]] || fail "$service identidad HTTPS"
    body=$(curl "${curl_options[@]}" --fail "http://127.0.0.1:$port/")
    [[ $body == *"<h1>Apache $number</h1>"* ]] || fail "$service identidad backend"
    headers=$(curl "${curl_options[@]}" --head "http://127.0.0.1/$service/" | tr -d '\r')
    [[ $headers == HTTP/*' 301 '* ]] || fail "$service HTTP no redirige"
    grep -Fxiq "Location: $origin/$service/" <<< "$headers" || fail "$service Location"
    grep -Fxiq 'Server: nginx' <<< "$headers" || fail "$service Server HTTP sin versión"
    headers=$(curl "${curl_options[@]}" "${tls_options[@]}" --head "$origin/$service/" | tr -d '\r')
    check_headers "$headers"
    headers=$(curl "${curl_options[@]}" "${tls_options[@]}" --head "$origin/$service" | tr -d '\r')
    [[ $headers == HTTP/*' 301 '* ]] || fail "$service barra final"
    for method in POST PUT DELETE OPTIONS TRACE; do
        headers=$(curl "${curl_options[@]}" "${tls_options[@]}" --request "$method" \
            --dump-header - --output /dev/null "$origin/$service/" | tr -d '\r')
        [[ $headers == HTTP/*' 405 '* ]] || fail "$service $method no devuelve 405"
        grep -Fxiq 'Allow: GET, HEAD' <<< "$headers" || fail "$service $method Allow"
        check_headers "$headers"
    done
    echo "$service: identidad, métodos, encabezados, loopback, montajes y política correctos."
done
body=$(curl "${curl_options[@]}" "${tls_options[@]}" --fail "$origin/")
[[ $body == *'Servidores HTTP — Grupo 2'* ]] || fail 'página inicial'
for prefix in http://127.0.0.1:8081 "$origin/apache1"; do
    options=()
    if [[ $prefix == https:* ]]; then options=("${tls_options[@]}"); fi
    code=$(curl "${curl_options[@]}" "${options[@]}" --output /dev/null \
        --write-out '%{http_code}' "$prefix/auditoria/")
    [[ $code == 403 ]] || fail "$prefix listado de directorio=$code"
    body=$(curl "${curl_options[@]}" "${options[@]}" --fail "$prefix/auditoria/ejemplo.txt")
    [[ $body == *'Archivo de prueba sin información confidencial.'* ]] || fail "$prefix archivo conocido"
done
headers=$(curl "${curl_options[@]}" --head http://127.0.0.1:8081/ | tr -d '\r')
grep -Fxiq 'Server: Apache' <<< "$headers" || fail 'ServerTokens Prod de Apache'
code=$(curl "${curl_options[@]}" --request TRACE --output /dev/null \
    --write-out '%{http_code}' http://127.0.0.1:8081/)
[[ $code == 405 ]] || fail 'TraceEnable Off de Apache'
echo 'Comprobaciones locales completadas. Pendientes: Nmap externo y validación consolidada tras reinicio.'
