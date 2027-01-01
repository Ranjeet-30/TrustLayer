import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from apps.api.app.main import app

class LocalAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app).__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None,None,None)

    def test_inference(self):
        r=self.client.post('/api/v1/predict',content=bytes(200704),headers={'Content-Type':'application/octet-stream'})
        self.assertAlmostEqual(sum(r.json()['scores']),100)

    def test_invalid_frame(self):
        r=self.client.post('/api/v1/predict',content=b'invalid',headers={'Content-Type':'application/octet-stream'})
        self.assertEqual(r.status_code,422)

    @patch.dict(os.environ,{'DATABASE_URL':''})
    def test_session(self):
        frames = []
        for shade in (0, 128):
            response = self.client.post("/api/v1/predict?features=true",
                content=bytes([shade])*200704, headers={"Content-Type":"application/octet-stream"})
            self.assertEqual(response.status_code, 200)
            frames.append(response.json())
        payload = dict(kind="video", rows=[frame["scores"] for frame in frames],
                       samples=[frame["sample"] for frame in frames])
        r = self.client.post("/api/v1/reports", json=payload)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["storage"], "session")
        expected = sum(sum(row[:2]) for row in payload["rows"]) / 2
        self.assertAlmostEqual(r.json()["ai"], expected, delta=0.01)
        self.assertEqual(self.client.post("/api/v1/reports", json=payload).status_code, 422)

    def test_missing_tickets(self):
        result = self.client.post("/api/v1/reports", json={"kind":"video","rows":[[20,30,50],[10,20,70]]})
        self.assertEqual(result.status_code, 422)

    def test_bad_scores(self):
        self.assertEqual(self.client.post('/api/v1/reports',json={'kind':'image','rows':[[99,99,99]]}).status_code,422)

    def test_private_file(self):
        self.assertEqual(self.client.get('/apps/api/.env').status_code,404)
