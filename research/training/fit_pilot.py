"""Reproduce the three research heads from the versioned numerical corpus, offline."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

from packages.detector.inference.pilot import CATEGORIES, FIELDS, softmax
from scripts.integrity import WEB, verify

HERE = Path(__file__).parent
DATA = HERE / "datasets" / "pilot"
OUTPUT = HERE / "checkpoints" / "pilot"
SPLITS = ("train", "validation", "test")


def metrics(y, p):
    labels = np.arange(p.shape[1])
    cm = np.zeros((len(labels), len(labels)), dtype=int)
    np.add.at(cm, (y, p.argmax(1)), 1)
    hits = np.diag(cm)
    recall = hits / np.maximum(cm.sum(1), 1)
    precision = hits / np.maximum(cm.sum(0), 1)
    f1 = 2 * hits / np.maximum(cm.sum(0) + cm.sum(1), 1)
    return dict(n=len(y), confusion=cm.tolist(), accuracy=float(hits.sum() / len(y)),
                precision=precision.tolist(), recall=recall.tolist(), f1=f1.tolist(),
                macro_f1=float(f1.mean()), balanced_accuracy=float(recall.mean()),
                log_loss=float(-np.log(p[np.arange(len(y)), y].clip(1e-12)).mean()))


def design(x, center, scale):
    return np.column_stack((np.clip((x - center) / scale, -5, 5), np.ones(len(x))))


def fit(x, y, classes, penalty):
    w = np.zeros((x.shape[1], classes))
    target = np.eye(classes)[y]
    # Fixed step bounded by the curvature of the regularised softmax loss.
    rate = 1 / (0.5 * np.linalg.norm(x, 2)**2 / len(y) + penalty)
    for _ in range(900):
        grad = x.T @ (softmax(x @ w) - target) / len(y)
        grad[:-1] += penalty * w[:-1]
        w -= rate * grad
    return w


def read_data(path, kind):
    rows = [json.loads(line) for line in path.read_text().splitlines()]
    groups, hashes = {}, set()
    for r in rows:
        if (r['split'] not in SPLITS or r['sha256'] in hashes or not r['group']
                or groups.setdefault(r['group'], r['split']) != r['split']):
            raise ValueError("Duplicate, invalid split or source leakage")
        hashes.add(r['sha256'])
    splits = {}
    for s in SPLITS:
        part = [r for r in rows if r['split'] == s]
        x = np.array([r['x'] for r in part], float)
        y = np.array([CATEGORIES[kind].index(r['label']) for r in part])
        if (x.shape != (len(part), len(FIELDS[kind])) or not np.isfinite(x).all()
                or len(set(y)) != len(CATEGORIES[kind])):
            raise ValueError(f"Invalid {kind} data or missing class in {s}")
        splits[s] = x, y
    return splits


def train(kind, dataset=DATA, output=OUTPUT):
    path = dataset / (kind + '.jsonl')
    split = read_data(path, kind)
    x, y = split["train"]
    center, scale = x.mean(0), np.maximum(x.std(0), 1e-7)
    design_train = design(x, center, scale)
    vx, vy = split["validation"]
    candidates = []
    for penalty in (0.001, 0.01, 0.1, 1.0):
        w = fit(design_train, y, len(CATEGORIES[kind]), penalty)
        val = metrics(vy, softmax(design(vx, center, scale) @ w))
        candidates.append((val['log_loss'], penalty, w, val))
    _, penalty, w, val = min(candidates, key=lambda row: row[0])
    tx, ty = split["test"]
    result = metrics(ty, softmax(design(tx, center, scale) @ w))
    report = dict(counts={s: np.bincount(a[1]).tolist() for s,a in split.items()},
                  penalty=penalty, validation=val, test=result)
    if kind != 'document':
        report['test_base'] = metrics(ty, tx[:, :3])
    model = dict(kind=kind, base=(WEB/'models/SHA256.txt').read_text().strip(),
                 labels=CATEGORIES[kind], fields=FIELDS[kind], mean=center.tolist(),
                 scale=scale.tolist(), weights=w.tolist(),
                 corpus=hashlib.sha256(path.read_bytes()).hexdigest())
    output.mkdir(parents=True, exist_ok=True)
    for suffix, data in (('.json', model), ('.metrics.json', report)):
        (output / (kind + suffix)).write_text(json.dumps(data, indent=2, allow_nan=False)+'\n',
                                               encoding='utf-8', newline='\n')
    print(kind, report['counts'], "test accuracy", round(result['accuracy'], 4),
          "macro F1", round(result['macro_f1'], 4), "L2", penalty)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--kind', choices=[*FIELDS, 'all'], default='all')
    args = parser.parse_args()
    verify()
    for kind in FIELDS if args.kind == 'all' else [args.kind]:
        train(kind)
    print('Saved candidates and metrics in', OUTPUT)
