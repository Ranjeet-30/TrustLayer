"""Run from repository root with python -m research.training.train_head."""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

from packages.detector.inference.head import LABELS, features, probabilities
from packages.detector.inference.runtime import Detector
from scripts.integrity import MODEL, verify

HERE = Path(__file__).resolve().parent


def fit(x, y):
    # Fixed hyperparameters. The test partition never enters the gradient.
    target = np.eye(3)[y]
    w = np.zeros((4, 3))
    for _ in range(600):
        error = probabilities(x, w) - target
        w -= 0.3 * (x.T @ error / len(y) + 0.02 * w)
    return w


def evaluate(x, y, w):
    p = probabilities(x, w)
    matrix = np.zeros((3, 3), dtype=int)
    np.add.at(matrix, (y, p.argmax(axis=1)), 1)
    recall = matrix.diagonal() / matrix.sum(axis=1)
    return dict(n=len(y), accuracy=float(matrix.trace()/len(y)),
                balanced_accuracy=float(recall.mean()),
                log_loss=float(-np.log(p[np.arange(len(y)), y].clip(1e-12)).mean()),
                confusion=matrix.tolist())


def dataset(detector, split, seen):
    scores, labels = [], []
    for index, label in enumerate(LABELS):
        folder = HERE / "datasets" / split / label
        files = sorted(p for p in folder.glob("*") if p.suffix.lower() in
                       {".png", ".jpg", ".jpeg", ".webp"})
        if not files:
            raise SystemExit(f"Missing labelled images in {folder}")
        for path in files:
            with Image.open(path) as im:
                if im.width * im.height > 25000000 or getattr(im, "is_animated", False):
                    raise ValueError(f"Use a still image under 25 MP: {path}")
                rgba = ImageOps.exif_transpose(im).convert("RGBA")
                if rgba.getextrema()[3][0] < 255:
                    raise ValueError(f"Use opaque images: {path}")
                frame = rgba.resize((224, 224), Image.Resampling.BILINEAR).tobytes()
            key = hashlib.sha256(frame).digest()
            if key in seen:
                raise ValueError(f"Duplicate input: {path} and {seen[key]}")
            seen[key] = path
            scores.append(detector.predict(frame))
            labels.append(index)
        print(split, label, len(files), flush=True)
    return features(scores), np.array(labels)


def main():
    verify()
    detector = Detector(MODEL)
    seen = {}
    x, y = dataset(detector, "train", seen)
    w = fit(x, y)
    test, truth = dataset(detector, "test", seen)
    metrics = dict(base=evaluate(test, truth, np.zeros_like(w)),
                   adapted=evaluate(test, truth, w))
    out = HERE / "checkpoints/candidate.json"
    out.parent.mkdir(exist_ok=True)
    data = dict(base=detector.fingerprint, labels=LABELS, weights=w.tolist(),
                training_counts=np.bincount(y).tolist(), metrics=metrics)
    out.write_text(json.dumps(data, indent=2, allow_nan=False), encoding="utf-8")
    print(json.dumps(metrics, indent=2), out)


if __name__ == "__main__":
    main()
