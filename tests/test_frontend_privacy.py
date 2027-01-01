import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from scripts import integrity


class FrontendPrivacy(unittest.TestCase):
    def test_private_files(self):
        for name in (".env", "src/.env.local", "keys/demo.pem", "service-account.json",
                     ".cache/test.key", "public/.npmrc", "test.pfx"):
            with self.subTest(name=name), tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp) / name
                path.parent.mkdir(exist_ok=True)
                path.touch()
                with self.assertRaises(SystemExit):
                    integrity.check_frontend(Path(tmp))

    def test_client_code(self):
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp) / "app.js"
            script.write_text("const url = import.meta.env.VITE_API_BASE_URL")
            integrity.check_frontend(Path(tmp))
            for value in ("import.meta.env.VITE_API_KEY", "import.meta.env.VITE_DATABASE_URL", 'clientSecret = "dummy-test-value"'):
                script.write_text(value)
                with self.assertRaises(SystemExit) as error:
                    integrity.check_frontend(Path(tmp))
                self.assertNotIn(value, str(error.exception))

    def test_hidden_folder(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(integrity, "WEB", Path(tmp)):
            (Path(tmp) / ".cache").mkdir()
            (Path(tmp) / ".cache/notes.txt").touch()
            (Path(tmp) / "index.html").touch()
            self.assertEqual(list(integrity.public_files()), ["index.html"])
