import unittest
from unittest.mock import patch
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from apps.api.app.limits import install_limits, ProviderGuard
from apps.api.app.truthscan import matches_header
from apps.api.app.main import archive_enabled

class LocalProtections(unittest.TestCase):
    def test_no_archive_by_default(self):
        with patch.dict("os.environ", {"DATABASE_URL":"dummy","TL_RESEARCH_ARCHIVE":""}):
            self.assertFalse(archive_enabled())

    def test_limits(self):
        app = FastAPI()
        install_limits(app, maximum=1)
        with TestClient(app) as client:
            self.assertEqual(client.get("/api/test").status_code,404)
            self.assertEqual(client.get("/api/test").status_code,429)
            self.assertEqual(client.get("/other").status_code,404)

    def test_pause_and_recovery(self):
        guard = ProviderGuard()
        with patch("apps.api.app.limits.monotonic",return_value=0):
            for _ in range(3):
                with self.assertRaises(TimeoutError):
                    guard.run(lambda: self.fail_network())
            with self.assertRaises(HTTPException) as cm:
                guard.run(lambda: True)
            self.assertEqual(cm.exception.status_code,503)
        with patch("apps.api.app.limits.monotonic",return_value=61):
            self.assertTrue(guard.run(lambda: True))

    def fail_network(self):
        raise TimeoutError()

    def test_type_mismatch(self):
        self.assertFalse(matches_header(b"%PDF-1.7","image/jpeg"))
        self.assertTrue(matches_header(b"%PDF-1.7","application/pdf"))

    def test_upload_limits(self):
        from apps.api.app.truthscan import upload_limit
        for mime, mb in [("image/jpeg",30),("image/png",30),("image/webp",30),
                         ("video/mp4",100),("video/webm",100),("application/pdf",25)]:
            self.assertEqual(upload_limit(mime), mb * 1_000_000)
