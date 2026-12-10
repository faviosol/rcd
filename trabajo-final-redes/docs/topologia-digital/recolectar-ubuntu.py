#!/usr/bin/env python3
"""Descubrimiento local y de solo lectura del laboratorio Ubuntu RCD.

Emite rcd.discovery/v1 por stdout; no requiere bibliotecas adicionales.
--plan enumera las consultas sin acceder a la infraestructura.
"""

import argparse
from datetime import datetime, timezone
import ipaddress
import json
import re
import subprocess
import sys


PROJECT = "rcd-http"
NETWORK = "rcd-http_default"
SERVICES = ("nginx", "docker", "ssh", "ufw")
APACHE_SERVICES = ("apache1", "apache2", "apache3")
DOCKER = ["docker", "--host", "unix:///var/run/docker.sock"]
INTERFACES_COMMAND = ["ip", "-j", "addr"]
ROUTES_COMMAND = ["ip", "-j", "route"]
LISTENERS_COMMAND = ["ss", "-H", "-ltn"]
UFW_COMMAND = ["ufw", "status", "numbered"]
SERVICE_PREFIX = ["systemctl", "show", "--property=ActiveState", "--value"]
NETWORK_FORMAT = (
    '{"id":{{json .Id}},"name":{{json .Name}},"driver":{{json .Driver}},'
    '"ipam":[{{range $i,$c := .IPAM.Config}}{{if $i}},{{end}}'
    '{"Subnet":{{json $c.Subnet}},"Gateway":{{json $c.Gateway}}}{{end}}],'
    '"containers":{ {{$first := true}}{{range $id,$c := .Containers}}'
    '{{if not $first}},{{end}}{{$first = false}}{{json $id}}:'
    '{"Name":{{json $c.Name}},"IPv4Address":{{json $c.IPv4Address}},'
    '"IPv6Address":{{json $c.IPv6Address}}}{{end}} }}'
)
CONTAINER_FORMAT = (
    '{"id":{{json .Id}},"name":{{json .Name}},"image":{{json .Config.Image}},'
    '"status":{{json .State.Status}},'
    '"project":{{json (index .Config.Labels "com.docker.compose.project")}},'
    '"service":{{json (index .Config.Labels "com.docker.compose.service")}},'
    '"ports":{"80/tcp":{{json (index .NetworkSettings.Ports "80/tcp")}}},'
    '"networks":{"rcd-http_default":'
    '{{$n := index .NetworkSettings.Networks "rcd-http_default"}}{{if $n}}'
    '{"IPAddress":{{json $n.IPAddress}},"IPPrefixLen":{{json $n.IPPrefixLen}},'
    '"GlobalIPv6Address":{{json $n.GlobalIPv6Address}},'
    '"GlobalIPv6PrefixLen":{{json $n.GlobalIPv6PrefixLen}}}{{else}}null{{end}} }}'
)
NETWORK_COMMAND = DOCKER + ["network", "inspect", "--format", NETWORK_FORMAT, NETWORK]
LAB_PORTS = {22, 80, 443, 8081, 8082, 8083}
ACTIVE_STATES = {"active", "reloading", "inactive", "failed", "activating",
                 "deactivating", "maintenance", "refreshing"}


def container_command(service):
    if service not in APACHE_SERVICES:
        raise ValueError("Servicio fuera del alcance RCD")
    return DOCKER + ["container", "inspect", "--format", CONTAINER_FORMAT,
                     PROJECT + "-" + service + "-1"]


def service_command(service):
    if service not in SERVICES:
        raise ValueError("Servicio fuera del alcance RCD")
    return SERVICE_PREFIX + [service]


def command_plan():
    return [NETWORK_COMMAND.copy()] + [container_command(s) for s in APACHE_SERVICES] + [
        INTERFACES_COMMAND.copy(), ROUTES_COMMAND.copy(), LISTENERS_COMMAND.copy(),
        UFW_COMMAND.copy()] + [service_command(s) for s in SERVICES]


def run_command(command):
    """Ejecuta una consulta acotada; descarta stderr y nunca invoca una shell."""
    return subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          text=True, encoding="utf-8", errors="strict", timeout=8,
                          check=False)


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def observation(command, data=None, status="ok", error=None):
    result = {"status": status, "observedAt": timestamp(),
              "command": list(command), "data": data}
    if error:
        result["error"] = error
    return result


def execute(runner, command, allow_inactive=False):
    try:
        result = runner(list(command))
        output = result.stdout
        if not isinstance(output, str) or len(output) > 2_000_000:
            return None, "error", "invalid_output"
        inactive = allow_inactive and result.returncode == 3 and output.strip() in {"inactive", "failed"}
        if result.returncode != 0 and not inactive:
            return None, "error", "command_failed"
        return output, "ok", None
    except FileNotFoundError:
        return None, "unavailable", "tool_unavailable"
    except subprocess.TimeoutExpired:
        return None, "error", "command_timeout"
    except (OSError, UnicodeError):
        return None, "error", "command_unavailable"


def query_json(runner, command, projector):
    output, status, error = execute(runner, command)
    if error:
        return observation(command, status=status, error=error)
    try:
        return observation(command, projector(json.loads(output)))
    except (ValueError, TypeError, KeyError):
        return observation(command, status="error", error="invalid_output")


def require_object(value):
    if not isinstance(value, dict):
        raise ValueError("Se esperaba un objeto")
    return value


def require_list(value):
    if not isinstance(value, list):
        raise ValueError("Se esperaba una lista")
    return value


def address(value, network=False, empty=False):
    if empty and value == "":
        return value
    parser = ipaddress.ip_interface if network else ipaddress.ip_address
    parser(value)
    if not isinstance(value, str):
        raise ValueError("Dirección no textual")
    return value


def identifier(value):
    if not isinstance(value, str) or not re.fullmatch(r"[a-f0-9]{12,64}", value):
        raise ValueError("Identificador inválido")
    return value


def project_network(value):
    value = require_object(value)
    if value.get("name") != NETWORK or value.get("driver") != "bridge":
        raise ValueError("Red fuera del alcance")
    ipam = []
    for config in require_list(value["ipam"]):
        ipam.append({"Subnet": address(config["Subnet"], network=True),
                     "Gateway": address(config["Gateway"], empty=True)})
    containers = {}
    allowed_names = {PROJECT + "-" + service + "-1" for service in APACHE_SERVICES}
    for container_id, item in require_object(value["containers"]).items():
        require_object(item)
        if item.get("Name") in allowed_names:
            containers[identifier(container_id)] = {
                "Name": item["Name"], "IPv4Address": address(item.get("IPv4Address", ""), network=True, empty=True),
                "IPv6Address": address(item.get("IPv6Address", ""), network=True, empty=True)}
    return {"id": identifier(value["id"]), "name": NETWORK, "driver": "bridge",
            "ipam": ipam, "containers": containers}


def project_container(value, service):
    value = require_object(value)
    name = value.get("name", "")
    if isinstance(name, str) and name.startswith("/"):
        name = name[1:]
    if (name != PROJECT + "-" + service + "-1" or value.get("project") != PROJECT
            or value.get("service") != service):
        raise ValueError("Contenedor fuera del alcance")
    image = value.get("image")
    if not isinstance(image, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._/:@-]{0,255}", image):
        raise ValueError("Imagen inválida")
    status = value.get("status")
    if status not in {"created", "running", "paused", "restarting", "removing", "exited", "dead"}:
        raise ValueError("Estado de contenedor inválido")
    ports = {}
    bindings = require_object(value.get("ports", {})).get("80/tcp")
    if bindings is not None:
        expected_port = str(8080 + int(service[-1]))
        ports["80/tcp"] = [
            {"HostIp": address(binding["HostIp"]), "HostPort": expected_port}
            for binding in require_list(bindings)
            if require_object(binding).get("HostPort") == expected_port]
    networks = {}
    network = require_object(value.get("networks", {})).get(NETWORK)
    if network is not None:
        require_object(network)
        ip4, ip6 = address(network["IPAddress"], empty=True), address(network["GlobalIPv6Address"], empty=True)
        prefix4, prefix6 = network["IPPrefixLen"], network["GlobalIPv6PrefixLen"]
        if (type(prefix4) is not int or not 0 <= prefix4 <= 32
                or type(prefix6) is not int or not 0 <= prefix6 <= 128):
            raise ValueError("Prefijo inválido")
        networks[NETWORK] = {"IPAddress": ip4, "IPPrefixLen": prefix4,
                             "GlobalIPv6Address": ip6, "GlobalIPv6PrefixLen": prefix6}
    return {"id": identifier(value["id"]), "name": name, "image": image, "status": status,
            "project": PROJECT, "service": service, "ports": ports, "networks": networks}


def project_interfaces(value, bridge):
    value = require_list(value)
    allowed = {"lo", "enp0s3", "enp0s8", "docker0"}
    if bridge:
        allowed.add(bridge)
        bridge_indices = {item.get("ifindex") for item in value
                          if isinstance(item, dict) and item.get("ifname") == bridge
                          and type(item.get("ifindex")) is int}
        allowed.update(item["ifname"] for item in value if isinstance(item, dict)
                       and re.fullmatch(r"veth[a-zA-Z0-9]+", str(item.get("ifname", "")))
                       and (item.get("master") == bridge or item.get("master") in bridge_indices))
    result = []
    for item in value:
        require_object(item)
        if item.get("ifname") not in allowed:
            continue
        projected = {key: item[key] for key in ("ifindex", "ifname", "operstate", "master", "link_index")
                     if key in item}
        for key in ("ifindex", "link_index"):
            if key in projected and (type(projected[key]) is not int or projected[key] < 0):
                raise ValueError("Índice de interfaz inválido")
        if "operstate" in projected and projected["operstate"] not in {
                "UNKNOWN", "NOTPRESENT", "DOWN", "LOWERLAYERDOWN", "TESTING", "DORMANT", "UP"}:
            raise ValueError("Estado de interfaz inválido")
        if "master" in projected:
            master = projected["master"]
            if type(master) is int:
                if master < 0:
                    raise ValueError("Índice de interfaz inválido")
            elif master not in allowed:
                del projected["master"]
        addresses = []
        for info in require_list(item.get("addr_info", [])):
            require_object(info)
            if info.get("family") not in {"inet", "inet6"}:
                continue
            local = address(info["local"])
            prefix = info["prefixlen"]
            maximum = 32 if info["family"] == "inet" else 128
            version = 4 if info["family"] == "inet" else 6
            scope = info.get("scope", "global")
            if (type(prefix) is not int or not 0 <= prefix <= maximum
                    or ipaddress.ip_address(local).version != version):
                raise ValueError("Prefijo inválido")
            if scope not in {"global", "link", "host", "site", "nowhere"}:
                raise ValueError("Ámbito de dirección inválido")
            addresses.append({"family": info["family"], "local": local, "prefixlen": prefix,
                              "scope": scope})
        projected["addr_info"] = addresses
        result.append(projected)
    return result


def project_routes(value, allowed_devices):
    result = []
    for item in require_list(value):
        require_object(item)
        if item.get("dev") not in allowed_devices:
            continue
        projected = {key: item[key] for key in
                     ("dst", "gateway", "dev", "prefsrc", "protocol", "scope", "metric", "flags")
                     if key in item}
        for key in ("gateway", "prefsrc"):
            if key in projected:
                address(projected[key])
        if projected.get("dst", "default") != "default":
            address(projected["dst"], network=True)
        if "metric" in projected and (type(projected["metric"]) is not int or projected["metric"] < 0):
            raise ValueError("Métrica inválida")
        for key, values in (("scope", {"global", "link", "host", "site", "nowhere"}),
                            ("protocol", {"unspec", "redirect", "kernel", "boot", "static", "gated",
                                          "ra", "mrt", "zebra", "bird", "dhcp", "dnrouted", "xorp",
                                          "ntk", "babel", "bgp", "isis", "ospf", "rip", "eigrp"})):
            if key in projected:
                current = projected[key]
                if not ((type(current) is int and 0 <= current <= 255)
                        or (isinstance(current, str) and current in values)):
                    raise ValueError("Campo de ruta inválido")
        if "flags" in projected:
            for flag in require_list(projected["flags"]):
                if flag not in {"dead", "pervasive", "onlink", "offload", "linkdown", "unresolved", "trap"}:
                    raise ValueError("Indicador de ruta inválido")
        result.append(projected)
    return result


def collect_listeners(runner):
    output, status, error = execute(runner, LISTENERS_COMMAND)
    if error:
        return observation(LISTENERS_COMMAND, status=status, error=error)
    result = []
    try:
        for line in output.splitlines():
            fields = line.split()
            if len(fields) < 5 or fields[0] != "LISTEN":
                raise ValueError("Escucha inválida")
            host, port = fields[3].rsplit(":", 1)
            if int(port) not in LAB_PORTS:
                continue
            host = host.strip("[]")
            if host != "*":
                address(host)
            item = {"address": host, "port": int(port)}
            if item not in result:
                result.append(item)
        return observation(LISTENERS_COMMAND, result)
    except (ValueError, TypeError):
        return observation(LISTENERS_COMMAND, status="error", error="invalid_output")


def ufw_endpoint(value):
    """Admite únicamente destinos numéricos, Anywhere y la interfaz del laboratorio."""
    return bool(re.fullmatch(r"(?:Anywhere|[0-9a-fA-F.:/,+*-]+(?:/(?:tcp|udp))?)"
                             r"(?: \(v6\))?(?: on enp0s8)?(?: \(v6\))?", value))


def collect_ufw(runner):
    output, status, error = execute(runner, UFW_COMMAND)
    if error:
        return observation(UFW_COMMAND, status=status, error=error)
    state = "unknown"
    rules, invalid = [], False
    for line in output.splitlines():
        if line.strip() in {"Status: active", "Status: inactive"}:
            state = line.strip().split(": ")[1]
        if "enp0s8" not in line:
            continue
        match = re.fullmatch(r"\s*\[\s*(\d+)\]\s+(.+?)\s{2,}(ALLOW|DENY|REJECT|LIMIT)"
                             r"(?: (IN|OUT|FWD))?\s{2,}(.+?)\s*", line)
        if not match or not ufw_endpoint(match[2]) or not ufw_endpoint(match[5]):
            invalid = True
            continue
        rules.append({"number": int(match[1]), "to": match[2],
                      "action": match[3] + (" " + match[4] if match[4] else ""), "from": match[5]})
    invalid = invalid or state == "unknown"
    return observation(UFW_COMMAND, {"status": state, "rules": rules},
                       status="error" if invalid else "ok", error="ufw_parse_error" if invalid else None)


def collect_services(runner):
    data, failures = {}, []
    commands = [service_command(service) for service in SERVICES]
    for service, command in zip(SERVICES, commands):
        output, status, error = execute(runner, command, allow_inactive=True)
        if error:
            failures.append(status)
        elif output.strip() not in ACTIVE_STATES:
            failures.append("error")
        else:
            data[service] = output.strip()
    status = "unavailable" if len(failures) == len(SERVICES) and set(failures) == {"unavailable"} else "error"
    result = observation(SERVICE_PREFIX, data, status=status if failures else "ok",
                         error="service_query_failed" if failures else None)
    result["commands"] = commands
    return result


def collect(runner=run_command, provenance_kind="collection"):
    if provenance_kind not in {"collection", "fixture"}:
        raise ValueError("Procedencia inválida")
    network = query_json(runner, NETWORK_COMMAND, project_network)
    bridge = "br-" + network["data"]["id"][:12] if network["status"] == "ok" else None
    containers, failures = [], []
    commands = [container_command(service) for service in APACHE_SERVICES]
    for service, command in zip(APACHE_SERVICES, commands):
        item = query_json(runner, command, lambda value: project_container(value, service))
        if item["status"] == "ok":
            containers.append(item["data"])
        else:
            failures.append(item["status"])
    status = "unavailable" if len(failures) == 3 and set(failures) == {"unavailable"} else "error"
    container_observation = observation(DOCKER + ["container", "inspect"], containers,
                                        status=status if failures else "ok",
                                        error="container_query_failed" if failures else None)
    container_observation["commands"] = commands
    if network["data"]:
        verified_ids = {container["id"] for container in containers}
        network["data"]["containers"] = {key: value for key, value in network["data"]["containers"].items()
                                          if key in verified_ids}
    interfaces = query_json(runner, INTERFACES_COMMAND, lambda value: project_interfaces(value, bridge))
    devices = {"lo", "enp0s3", "enp0s8", "docker0"}
    if bridge:
        devices.add(bridge)
    devices.update(item["ifname"] for item in interfaces["data"] or [])
    return {"schemaVersion": "rcd.discovery/v1", "platform": "ubuntu", "observedAt": timestamp(),
            "scope": {"project": PROJECT},
            "provenance": {"kind": provenance_kind, "collector": "recolectar-ubuntu.py"},
            "observations": {"interfaces": interfaces,
                             "routes": query_json(runner, ROUTES_COMMAND, lambda value: project_routes(value, devices)),
                             "dockerNetwork": network, "containers": container_observation,
                             "listeners": collect_listeners(runner), "ufw": collect_ufw(runner),
                             "services": collect_services(runner)}}


def exit_code(document):
    return int(any(item["status"] != "ok" for item in document["observations"].values()))


def main(argv=None):
    parser = argparse.ArgumentParser(description="Recolecta únicamente datos locales del laboratorio RCD; salida JSON por stdout.")
    parser.add_argument("--plan", action="store_true", help="Muestra las consultas previstas sin ejecutarlas.")
    arguments = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    document = {"commands": command_plan()} if arguments.plan else collect()
    print(json.dumps(document, ensure_ascii=False, indent=2))
    return 0 if arguments.plan else exit_code(document)


if __name__ == "__main__":
    sys.exit(main())
