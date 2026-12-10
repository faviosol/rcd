"""Pruebas del descubrimiento Ubuntu mediante respuestas simuladas."""

import importlib.util
import json
from pathlib import Path
import subprocess
import unittest


MODULE_PATH = Path(__file__).resolve().parents[1] / "recolectar-ubuntu.py"
SPEC = importlib.util.spec_from_file_location("rcd_ubuntu", MODULE_PATH)
collector = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(collector)

NETWORK_ID = "a" * 64
BRIDGE = "br-" + NETWORK_ID[:12]


def response(data, code=0):
    """Construye una respuesta sin invocar programas del sistema."""
    output = data if isinstance(data, str) else json.dumps(data)
    return subprocess.CompletedProcess([], code, stdout=output, stderr="NO_PUBLICAR")


class FakeRunner:
    def __init__(self):
        self.calls = []
        self.overrides = {}

    def __call__(self, command):
        self.calls.append(command)
        key = tuple(command)
        if key in self.overrides:
            value = self.overrides[key]
            if isinstance(value, Exception):
                raise value
            return value
        if command[:2] == ["ip", "-j"]:
            if command[2] == "addr":
                return response([
                    {"ifindex": 1, "ifname": "lo", "operstate": "UNKNOWN",
                     "address": "MAC_PRIVADA", "addr_info": [
                         {"family": "inet", "local": "127.0.0.1", "prefixlen": 8,
                          "scope": "host", "label": "NO_PUBLICAR"}]},
                    {"ifindex": 2, "ifname": "enp0s8", "operstate": "UP",
                     "addr_info": [{"family": "inet", "local": "192.168.56.10",
                                    "prefixlen": 24, "scope": "global"}]},
                    {"ifindex": 7, "ifname": BRIDGE, "operstate": "UP"},
                    {"ifindex": 8, "ifname": "vethabcd", "master": BRIDGE},
                    {"ifindex": 9, "ifname": "vethforeign", "master": "br-foreign"},
                    {"ifindex": 10, "ifname": "eth-private", "addr_info": []},
                ])
            return response([
                {"dst": "default", "gateway": "10.0.2.2", "dev": "enp0s3",
                 "protocol": "dhcp", "uid": "NO_PUBLICAR"},
                {"dst": "192.168.99.0/24", "dev": "eth-private"},
            ])
        if "network" in command:
            return response({"id": NETWORK_ID, "name": "rcd-http_default",
                             "driver": "bridge", "ipam": [
                                 {"Subnet": "172.30.0.0/16", "Gateway": "172.30.0.1",
                                  "Options": {"secret": "NO_PUBLICAR"}}],
                             "containers": {"b" * 64: {
                                 "Name": "rcd-http-apache1-1",
                                 "IPv4Address": "172.30.0.77/16", "IPv6Address": "",
                                 "MacAddress": "NO_PUBLICAR"},
                                 "c" * 64: {"Name": "foreign", "IPv4Address": "172.30.0.99/16"}},
                             "Options": {"secret": "NO_PUBLICAR"}})
        if command[0] == "docker":
            service = command[-1].split("-")[-2]
            number = int(service[-1])
            return response({"id": ("b" if number == 1 else str(number)) * 64,
                             "name": "/rcd-http-" + service + "-1", "image": "httpd:2.4",
                             "status": "running", "project": "rcd-http", "service": service,
                             "ports": {"80/tcp": [
                                 {"HostIp": "127.0.0.1", "HostPort": str(8080 + number)},
                                 {"HostIp": "127.0.0.1", "HostPort": "9999"}],
                                 "5432/tcp": [{"HostIp": "0.0.0.0", "HostPort": "5432"}]},
                             "networks": {"rcd-http_default": {
                                 "IPAddress": "172.30.0." + str(76 + number), "IPPrefixLen": 16,
                                 "GlobalIPv6Address": "", "GlobalIPv6PrefixLen": 0,
                                 "MacAddress": "NO_PUBLICAR"},
                                 "foreign": {"IPAddress": "10.9.0.1"}},
                             "Env": ["PASSWORD=NO_PUBLICAR"], "labels": {"secret": "NO_PUBLICAR"}})
        if command[0] == "ss":
            return response("LISTEN 0 4096 127.0.0.1:8081 0.0.0.0:*\n"
                            "LISTEN 0 4096 [::]:22 [::]:*\n"
                            "LISTEN 0 4096 127.0.0.1:5432 0.0.0.0:*\n")
        if command[0] == "ufw":
            return response("Status: active\nTo                         Action      From\n"
                            "[ 1] 80/tcp on enp0s8        ALLOW IN    192.168.56.0/24\n"
                            "[ 2] 443/tcp on eth-private   ALLOW IN    Anywhere\n")
        if command[0] == "systemctl":
            return response("inactive\n" if command[-1] == "ufw" else "active\n")
        raise AssertionError("Comando fuera del alcance: " + repr(command))


class UbuntuCollectorTests(unittest.TestCase):
    def collect(self, runner=None):
        runner = runner or FakeRunner()
        return collector.collect(runner=runner, provenance_kind="fixture"), runner

    def test_scope_projection_and_dynamic_addresses(self):
        document, runner = self.collect()
        self.assertEqual(document["schemaVersion"], "rcd.discovery/v1")
        self.assertEqual(document["platform"], "ubuntu")
        self.assertEqual(document["provenance"]["kind"], "fixture")
        self.assertTrue(document["observedAt"].endswith("Z"))
        self.assertEqual(collector.exit_code(document), 0)
        observed = document["observations"]
        self.assertEqual({item["ifname"] for item in observed["interfaces"]["data"]},
                         {"lo", "enp0s8", BRIDGE, "vethabcd"})
        self.assertEqual(len(observed["routes"]["data"]), 1)
        self.assertEqual(observed["dockerNetwork"]["data"]["containers"]["b" * 64]
                         ["IPv4Address"], "172.30.0.77/16")
        self.assertEqual(len(observed["dockerNetwork"]["data"]["containers"]), 1)
        first = observed["containers"]["data"][0]
        self.assertEqual(first["networks"]["rcd-http_default"]["IPAddress"], "172.30.0.77")
        self.assertEqual(first["ports"], {"80/tcp": [{"HostIp": "127.0.0.1", "HostPort": "8081"}]})
        self.assertEqual(len(observed["listeners"]["data"]), 2)
        self.assertEqual(observed["ufw"]["data"]["rules"], [
            {"number": 1, "to": "80/tcp on enp0s8", "action": "ALLOW IN", "from": "192.168.56.0/24"}])
        self.assertEqual(observed["services"]["data"]["ufw"], "inactive")
        self.assertEqual(len(observed["services"]["commands"]), 4)
        rendered = json.dumps(document)
        for forbidden in ("NO_PUBLICAR", "MAC_PRIVADA", "foreign", "PASSWORD", "5432", "9999"):
            self.assertNotIn(forbidden, rendered)
        for command in runner.calls:
            self.assertNotIn(command[0], {"ssh", "sudo", "sh", "bash", "curl"})
            if command[0] == "docker":
                self.assertEqual(command[1:3], ["--host", "unix:///var/run/docker.sock"])
                self.assertIn("--format", command)
                self.assertNotIn(".Config.Env", " ".join(command))
                self.assertNotIn("json .Config.Labels", " ".join(command))

    def test_missing_tools_timeouts_and_arbitrary_errors_are_partial(self):
        runner = FakeRunner()
        runner.overrides[tuple(collector.INTERFACES_COMMAND)] = FileNotFoundError("SECRET")
        runner.overrides[tuple(collector.ROUTES_COMMAND)] = subprocess.TimeoutExpired("SECRET", 8)
        runner.overrides[tuple(collector.LISTENERS_COMMAND)] = response("SECRET", 2)
        document, _ = self.collect(runner)
        self.assertEqual(collector.exit_code(document), 1)
        observed = document["observations"]
        self.assertEqual(observed["interfaces"]["status"], "unavailable")
        self.assertEqual(observed["interfaces"]["error"], "tool_unavailable")
        self.assertEqual(observed["routes"]["error"], "command_timeout")
        self.assertEqual(observed["listeners"]["error"], "command_failed")
        self.assertEqual(observed["dockerNetwork"]["status"], "ok")
        self.assertNotIn("SECRET", json.dumps(document))

    def test_foreign_container_is_rejected_without_disclosing_its_metadata(self):
        runner = FakeRunner()
        runner.overrides[tuple(collector.container_command("apache1"))] = response({
            "name": "/private-database", "project": "foreign", "service": "apache1",
            "image": "PASSWORD=SECRET", "networks": {}})
        document, _ = self.collect(runner)
        observation = document["observations"]["containers"]
        self.assertEqual(observation["status"], "error")
        self.assertEqual(len(observation["data"]), 2)
        self.assertEqual(collector.exit_code(document), 1)
        self.assertNotIn("SECRET", json.dumps(document))

    def test_network_failure_does_not_admit_unverified_bridge_or_veth(self):
        runner = FakeRunner()
        runner.overrides[tuple(collector.NETWORK_COMMAND)] = response("invalid-json")
        document, _ = self.collect(runner)
        observed = document["observations"]
        self.assertEqual(observed["dockerNetwork"]["status"], "error")
        self.assertEqual({item["ifname"] for item in observed["interfaces"]["data"]}, {"lo", "enp0s8"})

    def test_unknown_ufw_rule_remains_explicitly_partial(self):
        runner = FakeRunner()
        runner.overrides[tuple(collector.UFW_COMMAND)] = response(
            "Status: active\n[ ? ] malformed enp0s8 SECRET\n")
        document, _ = self.collect(runner)
        observation = document["observations"]["ufw"]
        self.assertEqual(observation["status"], "error")
        self.assertEqual(observation["error"], "ufw_parse_error")
        self.assertEqual(observation["data"], {"status": "active", "rules": []})
        self.assertNotIn("SECRET", json.dumps(document))

    def test_partial_service_failure_never_becomes_active(self):
        runner = FakeRunner()
        runner.overrides[tuple(collector.service_command("ssh"))] = response("SECRET", 1)
        document, _ = self.collect(runner)
        observation = document["observations"]["services"]
        self.assertEqual(observation["status"], "error")
        self.assertNotIn("ssh", observation["data"])
        self.assertEqual(observation["data"]["ufw"], "inactive")
        self.assertEqual(collector.exit_code(document), 1)
        self.assertNotIn("SECRET", json.dumps(document))

    def test_plan_uses_only_fixed_read_queries(self):
        plan = collector.command_plan()
        self.assertEqual(len(plan), 12)
        self.assertTrue(all(isinstance(command, list) for command in plan))
        self.assertEqual({command[0] for command in plan}, {"ip", "docker", "ss", "ufw", "systemctl"})

    def test_unexpected_iproute_types_are_partial_without_disclosing_values(self):
        runner = FakeRunner()
        runner.overrides[tuple(collector.INTERFACES_COMMAND)] = response([
            {"ifname": "lo", "operstate": "SECRET", "addr_info": []}])
        runner.overrides[tuple(collector.ROUTES_COMMAND)] = response([
            {"dst": "default", "dev": "enp0s3", "protocol": {"password": "SECRET"}}])
        document, _ = self.collect(runner)
        self.assertEqual(document["observations"]["interfaces"]["status"], "error")
        self.assertEqual(document["observations"]["routes"]["status"], "error")
        self.assertNotIn("SECRET", json.dumps(document))

    def test_malformed_nested_output_and_inactive_nonzero_are_safe(self):
        runner = FakeRunner()
        runner.overrides[tuple(collector.INTERFACES_COMMAND)] = response([
            {"ifname": "lo", "addr_info": ["SECRET"]}])
        runner.overrides[tuple(collector.service_command("ufw"))] = response("inactive\n", 3)
        document, _ = self.collect(runner)
        self.assertEqual(document["observations"]["interfaces"]["status"], "error")
        self.assertEqual(document["observations"]["services"]["status"], "ok")
        self.assertEqual(document["observations"]["services"]["data"]["ufw"], "inactive")
        self.assertNotIn("SECRET", json.dumps(document))

    def test_veth_without_master_is_excluded_and_ipv6_ufw_is_retained(self):
        runner = FakeRunner()
        runner.overrides[tuple(collector.INTERFACES_COMMAND)] = response([
            {"ifname": BRIDGE}, {"ifname": "vethprivate", "addr_info": [
                {"family": "inet", "local": "10.99.0.1", "prefixlen": 24, "scope": "global"}]}])
        runner.overrides[tuple(collector.UFW_COMMAND)] = response(
            "Status: active\n[ 7] 80/tcp (v6) on enp0s8   ALLOW IN    Anywhere (v6)\n")
        document, _ = self.collect(runner)
        self.assertEqual([item["ifname"] for item in document["observations"]["interfaces"]["data"]], [BRIDGE])
        self.assertEqual(document["observations"]["ufw"]["status"], "ok")
        self.assertEqual(document["observations"]["ufw"]["data"]["rules"][0]["number"], 7)
        self.assertNotIn("10.99.0.1", json.dumps(document))


if __name__ == "__main__":
    unittest.main()
