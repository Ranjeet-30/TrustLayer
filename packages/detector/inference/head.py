"""Optional multinomial logistic correction on frozen ONNX predictions."""
import hashlib
import json
import numpy as np

LABELS = ["artificial", "deepfake", "real"]


def features(scores):
    p = np.asarray(scores, dtype=float).reshape(-1, 3) / 100
    return np.column_stack((p, np.ones(len(p))))


def probabilities(x, weights):
    logits = np.log(x[:, :3].clip(1e-12)) + x @ weights
    values = np.exp(logits - logits.max(axis=1, keepdims=True))
    return values / values.sum(axis=1, keepdims=True)


def load_head(path, fingerprint):
    raw = path.read_bytes()
    data = json.loads(raw)
    if data["base"] != fingerprint or data["labels"] != LABELS:
        raise ValueError("Checkpoint does not match this detector")
    w = np.asarray(data["weights"], dtype=float)
    if w.shape != (4, 3) or not np.isfinite(w).all() or abs(w).max() > 100:
        raise ValueError("Invalid classifier weights")
    return w, hashlib.sha256(raw).hexdigest()[:16]
