import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from apps.api.app.main import app
from scripts.integrity import WEB


class Private(unittest.TestCase):
    def test_boundary(self):
        with patch("apps.api.app.main.Detector") as ctor, patch.dict('os.environ',{'DATABASE_URL':'','TL_USE_HEAD':'0'}):
            model = ctor.return_value
            model.fingerprint = (WEB/'models/SHA256.txt').read_text().strip()
            model.version = 'stub'
            model.predict.return_value = [50.,20.,30.]
            with TestClient(app) as c:
                for path in ['models/model-00','packages/detector/models/pilot/image.json','src/media/worker.js','research/training/datasets/pilot/image.jsonl']:
                    self.assertEqual(c.get('/'+path).status_code,404)
                def frame(q):
                    return c.post('/api/v1/predict?'+q,content=bytes(200704),
                                  headers={'content-type':'application/octet-stream'}).json()
                f = frame('features=true')
                self.assertIsInstance(f['sample'], str)
                data = dict(kind='image',samples=[f['sample']],rows=[f['scores']])
                other = TestClient(app)
                self.assertEqual(other.post('/api/v1/reports',json=data).status_code,422)
                self.assertIn('pilot',c.post('/api/v1/reports',json=data).json())
                self.assertEqual(c.post('/api/v1/reports',json=data).status_code,422)
                ticket = frame('scan=true')['document']
                self.assertIsInstance(ticket,str)
                data = dict(kind='pdf',pages=[1],scans=[dict(page=1,ticket=ticket)])
                self.assertIn('scan_models',c.post('/api/v1/reports',json=data).json())
