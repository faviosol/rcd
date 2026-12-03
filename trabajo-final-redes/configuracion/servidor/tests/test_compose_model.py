"""Comprueba el contrato de aislamiento sin iniciar contenedores."""

import json
from pathlib import Path
import subprocess
import unittest


class ComposeModelTest(unittest.TestCase):
    def test_backends_preserve_loopback_and_read_only_mounts(self):
        compose = Path(__file__).resolve().parents[1] / "docker/compose.yaml"
        result = subprocess.run(
            ["docker", "compose", "-f", str(compose), "config", "--format", "json"],
            check=True, capture_output=True, text=True, timeout=30,
        )
        services = json.loads(result.stdout)["services"]
        for number in range(1, 4):
            with self.subTest(service=f"apache{number}"):
                service = services[f"apache{number}"]
                ports = service["ports"]
                self.assertEqual(len(ports), 1)
                self.assertEqual(ports[0]["host_ip"], "127.0.0.1")
                self.assertEqual(int(ports[0]["published"]), 8080 + number)
                self.assertEqual(ports[0]["target"], 80)
                mounts = service["volumes"]
                self.assertEqual(len(mounts), 2)
                self.assertTrue(all(mount["type"] == "bind" for mount in mounts))
                self.assertTrue(all(mount["read_only"] for mount in mounts))
                self.assertTrue(all(Path(mount["source"]).exists() for mount in mounts))
                self.assertEqual(
                    {mount["target"] for mount in mounts},
                    {"/usr/local/apache2/htdocs", "/usr/local/apache2/conf/httpd.conf"},
                )
                self.assertEqual(service["restart"], "unless-stopped")


if __name__ == "__main__":
    unittest.main()
