"""Small, separately identified research classifiers. No pickle or executable weights."""
from hashlib import sha256
import json
from pathlib import Path
import numpy as np

from .signals import FRAME, VIDEO, DOCUMENT

DIR = Path(__file__).resolve().parents[1] / 'models' / 'pilot'
FIELDS = {'image': FRAME, 'video': VIDEO, 'document': DOCUMENT}
CATEGORIES = {'image': ('generated', 'face_swap', 'real'),
              'video': ('generated', 'face_swap', 'real'),
              'document': ('altered', 'original')}


def softmax(logits):
    e = np.exp(logits - logits.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)


class Classifier:
    def __init__(self, kind, fingerprint, directory=DIR):
        raw = (directory / (kind + '.json')).read_bytes()
        data = json.loads(raw)
        self.version = kind + '-' + sha256(raw).hexdigest()[:12]
        self.labels = CATEGORIES[kind]
        if (data['base'] != fingerprint or data['kind'] != kind
                or tuple(data['fields']) != FIELDS[kind] or tuple(data['labels']) != self.labels):
            raise ValueError("Mismatched research checkpoint")
        self.mean, self.scale, self.w = [np.array(data[k], float) for k in ('mean','scale','weights')]
        n = len(FIELDS[kind])
        if (self.mean.shape != (n,) or self.scale.shape != (n,)
                or self.w.shape != (n + 1, len(self.labels))
                or not all(np.isfinite(t).all() for t in (self.mean, self.scale, self.w))
                or self.scale.min() < 1e-8 or abs(self.w).max() > 100):
            raise ValueError("Invalid research weights")

    def score(self, x):
        z = np.clip((np.asarray(x) - self.mean) / self.scale, -5, 5)
        p = softmax(np.r_[z, 1.] @ self.w)
        return {'version': self.version, 'scores': dict(zip(self.labels, (p * 100).tolist()))}
