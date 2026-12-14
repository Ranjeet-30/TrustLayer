"""Use the same six verified V12 chunks without another model download."""
from pathlib import Path
from threading import Lock

import hashlib
from .head import features, load_head, probabilities

import numpy as np
import onnxruntime as ort

ort.disable_telemetry_events()

SIDE = 224
FRAME_BYTES = SIDE * SIDE * 4

class Detector:
    def __init__(self, folder: Path, checkpoint=None):
        weights = b"".join((folder / f"model-{i:02d}").read_bytes() for i in range(6))
        self.fingerprint = hashlib.sha256(weights).hexdigest()
        self.head = None
        self.version = "base-" + self.fingerprint[:16]
        if checkpoint:
            self.head, tag = load_head(checkpoint, self.fingerprint)
            self.version = "adapted-" + tag
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self.session = ort.InferenceSession(weights, options, providers=["CPUExecutionProvider"])
        self.lock = Lock()

        self.second = None
        path = folder.parent / "detectra.onnx"
        if path.exists():
            raw = path.read_bytes()
            if hashlib.sha256(raw).hexdigest() != "1414b9aafaa01a644ed706224973f09b53a1388282104409862df9893b1b962b":
                raise RuntimeError("Detectra checksum mismatch")
            self.second = ort.InferenceSession(raw, options, providers=["CPUExecutionProvider"])

    def generation(self, crop):
        rgb = np.frombuffer(crop, np.uint8).reshape(384,384,4)[:,:,:3].astype(np.float32)/255
        rgb -= [.485,.456,.406]
        rgb /= [.229,.224,.225]
        with self.lock:
            out = self.second.run(None, {"pixel_values":np.ascontiguousarray(rgb.transpose(2,0,1)[None])})[0]
        if out.size != 1 or not np.isfinite(out).all():
            raise RuntimeError("Invalid Detectra output")
        return float(100 / (1 + np.exp(-np.clip(float(out.item()), -60., 60.))))

    def predict(self, frame: bytes):
        if len(frame) != FRAME_BYTES:
            raise ValueError("Expected one 224 × 224 RGBA frame")
        rgb = np.frombuffer(frame, np.uint8).reshape(SIDE, SIDE, 4)[:, :, :3]
        tensor = np.ascontiguousarray(rgb.transpose(2, 0, 1), dtype=np.float32)
        tensor /= 127.5
        tensor -= 1
        with self.lock:
            logits = self.session.run(None, {"pixel_values": tensor[None]})[0].reshape(-1)
        if logits.size != 3 or not np.isfinite(logits).all():
            raise RuntimeError("Unexpected classifier output")
        weights = np.exp(logits.astype(float) - logits.max())
        scores = weights * (100 / weights.sum())
        if self.head is not None:
            scores = 100 * probabilities(features(scores), self.head)[0]
        return scores.tolist()
