#!/usr/bin/env bash
# Prueba HTTP local, publicaciones, montajes y política de reinicio sin mutaciones.
set -euo pipefail
base=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
bash "$base/scripts/comprobar-requisitos.sh"
for service in docker nginx; do
    systemctl is-enabled --quiet "$service"
    systemctl is-active --quiet "$service"
done
for number in 1 2 3; do
    port=$((8080 + number))
    service="apache$number"
    id=$(docker --host unix:///var/run/docker.sock compose -f "$base/docker/compose.yaml" ps -q "$service")
    [[ -n $id ]] || { echo "No está activo: $service" >&2; exit 1; }
    binding=$(docker --host unix:///var/run/docker.sock inspect --format '{{json .HostConfig.PortBindings}}' "$id")
    [[ $binding == "{\"80/tcp\":[{\"HostIp\":\"127.0.0.1\",\"HostPort\":\"$port\"}]}" ]]
    policy=$(docker --host unix:///var/run/docker.sock inspect --format '{{.HostConfig.RestartPolicy.Name}}' "$id")
    [[ $policy == unless-stopped ]]
    writable=$(docker --host unix:///var/run/docker.sock inspect --format '{{range .Mounts}}{{if eq .Destination "/usr/local/apache2/htdocs"}}{{.RW}}{{end}}{{end}}' "$id")
    [[ $writable == false ]]
    for url in "http://127.0.0.1:$port/" "http://127.0.0.1/$service/"; do
        body=$(curl --fail --silent --show-error --retry 5 --retry-connrefused --max-time 10 "$url")
        [[ $body == *"<h1>Apache $number</h1>"* ]]
    done
    code=$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' "http://127.0.0.1/$service")
    [[ $code == 301 ]]
    echo "$service: identidad, rutas, publicación local, montaje y reinicio correctos."
done
body=$(curl --fail --silent --show-error http://127.0.0.1/)
[[ $body == *'Servidores HTTP — Grupo 2'* ]]
for prefix in http://127.0.0.1:8081 http://127.0.0.1/apache1; do
    body=$(curl --fail --silent --show-error "$prefix/auditoria/")
    [[ $body == *'ejemplo.txt'* ]]
    body=$(curl --fail --silent --show-error "$prefix/auditoria/ejemplo.txt")
    [[ $body == *'Archivo de prueba sin información confidencial.'* ]]
done
echo 'Pruebas locales de Ubuntu completadas. Faltan Nmap externo y prueba de reinicio real.'
