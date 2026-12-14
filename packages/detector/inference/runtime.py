"""Use the same six verified V12 chunks without another model download."""
from pathlib import Path
from threading import Lock

import numpy as np
import onnxruntime as ort

SIDE = 224
FRAME_BYTES = SIDE * SIDE * 4

class Detector:
    def __init__(self, folder: Path):
        weights = b"".join((folder / f"model-{i:02d}").read_bytes() for i in range(6))
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self.session = ort.InferenceSession(weights, options, providers=["CPUExecutionProvider"])
        self.lock = Lock()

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
        return (weights * (100 / weights.sum())).tolist()
