"""Pruebas locales de las guardas públicas; no ejecutan cambios de Ubuntu."""

import os
from pathlib import Path
import subprocess
import unittest


ROOT = Path(__file__).resolve().parents[1]
BASH = os.environ.get("RCD_TEST_BASH", r"C:\Program Files\Git\bin\bash.exe")


class ScriptSafetyTests(unittest.TestCase):
    def run_script(self, name, *arguments):
        return subprocess.run(
            [BASH, str(ROOT / "scripts" / name), *arguments],
            capture_output=True, text=True, encoding="utf-8", timeout=10,
        )

    def test_help_is_available_without_privileges(self):
        for name in ("instalar-dependencias.sh", "desplegar.sh",
                     "comprobar-requisitos.sh", "verificar.sh"):
            with self.subTest(script=name):
                result = self.run_script(name, "--help")
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn("Uso:", result.stdout)

    def test_mutating_scripts_default_to_instructions(self):
        for name in ("instalar-dependencias.sh", "desplegar.sh"):
            with self.subTest(script=name):
                result = self.run_script(name)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn("--aplicar", result.stdout)

    def test_replacement_without_apply_is_rejected(self):
        result = self.run_script("desplegar.sh", "--reemplazar-sitio")
        self.assertEqual(result.returncode, 2, result.stderr)
        self.assertIn("--aplicar", result.stderr)

    def test_deploy_requires_public_ca_before_prerequisites(self):
        result = self.run_script("desplegar.sh", "--aplicar")
        self.assertEqual(result.returncode, 2, result.stderr)
        self.assertIn("--ca", result.stderr)

    def test_verifier_requires_public_ca(self):
        result = self.run_script("verificar.sh")
        self.assertEqual(result.returncode, 2, result.stderr)
        self.assertIn("--ca", result.stderr)

    def test_missing_ca_value_is_rejected_before_privileges(self):
        for name in ("desplegar.sh", "comprobar-requisitos.sh", "verificar.sh"):
            with self.subTest(script=name):
                result = self.run_script(name, "--ca")
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertIn("Falta el certificado público", result.stderr)

    def test_ca_without_apply_does_not_deploy(self):
        result = self.run_script("desplegar.sh", "--ca", "ca.crt")
        self.assertEqual(result.returncode, 2, result.stderr)
        self.assertIn("--aplicar", result.stderr)

    def test_unknown_options_are_rejected(self):
        for name in ("instalar-dependencias.sh", "desplegar.sh",
                     "comprobar-requisitos.sh", "verificar.sh"):
            with self.subTest(script=name):
                result = self.run_script(name, "--opcion-inexistente")
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertIn("Opción desconocida", result.stderr)


if __name__ == "__main__":
    unittest.main()
