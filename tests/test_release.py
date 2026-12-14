import http.client
import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from run_v12 import create_server
from integrity import verify

class ReleaseChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = create_server(0)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def request(self, path, host=None):
        client = http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=5)
        try:
            client.request("HEAD",path,headers={"Host":host} if host else {})
            response = client.getresponse()
            return response.status, response.headers
        finally:
            client.close()

    def test_page(self):
        status,headers = self.request('/')
        self.assertEqual(status,200)
        self.assertIn("frame-ancestors 'none'",headers['Content-Security-Policy'])
        self.assertEqual(headers['X-Content-Type-Options'],'nosniff')

    def test_private_paths(self):
        for path in ('/apps/api/app/main.py','/.env','/scripts/public-files.json','/models/','/src/'):
            self.assertEqual(self.request(path)[0],404)

    def test_host(self):
        self.assertEqual(self.request('/', 'unrecognized.invalid')[0],403)

    def test_modified_asset(self):
        with patch('integrity.digest',return_value='changed'),self.assertRaises(SystemExit):
            verify()

if __name__ == '__main__':
    unittest.main()
