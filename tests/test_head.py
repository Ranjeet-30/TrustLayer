import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from PIL import Image

from research.training import train_head as train
from packages.detector.inference.runtime import Detector


class TrainingTest(unittest.TestCase):
    def test_synthetic_roundtrip(self):
        # Arbitrary fixtures exercise plumbing only. Never use for evaluation.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for i, split in enumerate(["train", "test"]):
                for j, name in enumerate(train.LABELS):
                    dest = root / "datasets" / split / name
                    dest.mkdir(parents=True)
                    Image.new("RGB", (224, 224), (30*i, 80*j, 100)).save(dest / "a.png")
            with patch.object(train, "HERE", root), patch("builtins.print"):
                train.main()
            path = root / "checkpoints/candidate.json"
            model = Detector(train.MODEL, path)
            self.assertTrue(model.version.startswith("adapted-"))
            frame = bytes([0, 0, 100, 255]) * 224**2
            result = model.predict(frame)
            self.assertAlmostEqual(sum(result), 100)
            self.assertFalse(np.allclose(result, Detector(train.MODEL).predict(frame)))
            from apps.api.app import main
            from fastapi.testclient import TestClient
            # The patched application root needs the same base weights as training.
            weights = root / "packages/detector/models/onnx"
            weights.mkdir(parents=True)
            for i in range(6):
                chunk = f"model-{i:02d}"
                shutil.copyfile(train.MODEL / chunk, weights / chunk)
            active = root / "research/training/checkpoints/head.json"
            active.parent.mkdir(parents=True)
            active.write_bytes(path.read_bytes())
            with patch.object(main, "ROOT", root), patch.dict("os.environ", {"TL_USE_HEAD":"1"}):
                with TestClient(main.app) as client:
                    response = client.post("/api/v1/predict", content=frame,
                                           headers={"Content-Type":"application/octet-stream"})
                    self.assertEqual(response.json()["model"], model.version)
                    np.testing.assert_allclose(response.json()["scores"], result)
            data = json.loads(path.read_text())
            data["base"] = "wrong"
            path.write_text(json.dumps(data))
            with self.assertRaises(ValueError):
                Detector(train.MODEL, path)
