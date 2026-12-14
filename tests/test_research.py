import json
import tempfile
import unittest
from pathlib import Path

import numpy as np
from pydantic import ValidationError

from apps.api.app.schemas.analysis import Evidence, summarize
from apps.api.app.research import annotate, load_models
from packages.detector.inference.signals import extract, document
from packages.detector.inference.pilot import FIELDS, DIR
from research.training.evaluation.evaluate import audit
from research.training.fit_pilot import DATA, train, read_data
from scripts.integrity import WEB


@unittest.skipUnless(DIR.exists(), "Private weights not installed")
class PilotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.models = load_models((WEB / 'models/SHA256.txt').read_text().strip())
        cls.frame = bytes([201, 199, 143, 255]) * 224**2

    def process(self, **payload):
        data = Evidence(**payload)
        result = summarize(data)
        annotate(data, self.models, result)
        self.assertNotIn('tiles', json.dumps(result))
        self.assertNotIn('features', json.dumps(result))
        return result

    def test_media(self):
        row = [20, 55, 25]
        x, t = extract(self.frame, row)
        sample = {'features':x.tolist(), 'tiles':t.tolist()}
        for kind, n in [('image', 1), ('video', 20)]:
            data = dict(kind=kind, rows=[row]*n, samples=[sample]*n)
            self.assertLess(len(json.dumps(data)), 65536)
            result = self.process(**data)
            self.assertAlmostEqual(result['ai'], 75)
            self.assertAlmostEqual(sum(result['pilot']['scores'].values()), 100)
        self.assertNotIn('pilot', self.process(kind='video', rows=[row], samples=[sample]))

    def test_pdf_and_scans(self):
        scan = dict(page=1, features=document(self.frame).tolist())
        result = self.process(kind='pdf', pages=[1, 0], checked=1, discrepancies=1, scans=[scan])
        self.assertEqual(result['flagged_pages'], 1)
        self.assertNotIn('ai', result)
        comparison = self.process(kind='image', rows=[[1,2,97]], scans=[scan])
        self.assertEqual(result['scan_models'], comparison['scan_models'])
        with self.assertRaises(ValueError):
            self.process(kind='pdf', pages=[0], scans=[scan, scan])

    def test_invalid_features(self):
        with self.assertRaises(ValidationError):
            Evidence(kind='image', samples=[dict(features=[0]*9, tiles=[float('nan')]*64)])
        with self.assertRaises(ValueError):
            self.process(kind='image', rows=[[30,30,40]],
                         samples=[dict(features=[0]*9, tiles=[0]*64)])

    def test_leakage(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)/'sample.jsonl'
            path.write_text('\n'.join(json.dumps(dict(group='a',split=s,sha256=s))
                                      for s in ('train','test')))
            with self.assertRaisesRegex(ValueError, "leakage"):
                read_data(path, 'image')

    @unittest.skipUnless((DATA/'image.jsonl').is_file(), 'Private training data not installed')
    def test_reproducible_models(self):
        with tempfile.TemporaryDirectory() as d:
            for kind in FIELDS:
                measured = audit(kind)
                result = train(kind, output=Path(d))
                self.assertEqual(result['test']['confusion'], measured['confusion'])
                for field in ('mean','scale','weights'):
                    a,b = [json.loads((folder/(kind+'.json')).read_text())[field]
                           for folder in (DIR, Path(d))]
                    np.testing.assert_allclose(a, b, atol=1e-8)
