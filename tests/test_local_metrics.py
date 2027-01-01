import json
import unittest
from unittest.mock import patch
from fastapi import FastAPI, Request, Response
from fastapi.testclient import TestClient
from apps.api.app.local_metrics import install_metrics, set_browser_cookie


class LocalMetrics(unittest.TestCase):
    def setUp(self):
        self.app = FastAPI()
        install_metrics(self.app)

        @self.app.get("/api/test/{ticket}")
        async def review(request: Request, response: Response):
            set_browser_cookie(request, response, "dummy-session")
            return {"ok": True}

    def test_log_omits_ticket_and_query(self):
        with self.assertLogs("uvicorn.error", level="INFO") as log:
            with TestClient(self.app) as client:
                client.get("/api/test/dummy-ticket?key=dummy-query")
        line = log.records[-1].getMessage()
        self.assertNotIn("dummy", line)
        self.assertEqual(json.loads(line)["endpoint"], "review")

    def test_cookie(self):
        for scheme in ("http", "https"):
            with TestClient(self.app, base_url=scheme + "://testserver") as client:
                header = client.get("/api/test/abc").headers["set-cookie"].lower()
                self.assertIn("httponly", header)
                self.assertIn("samesite=strict", header)
                self.assertEqual("secure" in header, scheme == "https")

    def test_p95(self):
        with TestClient(self.app) as client, self.assertLogs("uvicorn.error", level="INFO") as log:
            with patch("apps.api.app.local_metrics.perf_counter",
                       side_effect=[v for i in range(1, 21) for v in (0, i/1000)]):
                for i in range(20):
                    client.get("/api/test/sample")
        self.assertEqual(json.loads(log.records[-1].getMessage())["p95_ms"], 19)
