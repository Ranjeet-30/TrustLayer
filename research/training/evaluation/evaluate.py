"""Audit the bundled models against the supplied test labels without fitting."""
import hashlib
import json

import numpy as np

from packages.detector.inference.pilot import Classifier, FIELDS, DIR
from research.training.fit_pilot import DATA, metrics, read_data
from scripts.integrity import WEB


def audit(kind):
    source = DATA / (kind + ".jsonl")
    expected = json.loads((DIR / (kind + ".json")).read_text())
    if hashlib.sha256(source.read_bytes()).hexdigest() != expected["corpus"]:
        raise ValueError(f"{kind} data changed since fitting")
    m = Classifier(kind, (WEB / 'models/SHA256.txt').read_text().strip())
    x, y = read_data(source, kind)['test']
    p = np.asarray([list(m.score(v)["scores"].values()) for v in x]) / 100
    measured = metrics(y, p)
    saved = json.loads((DIR / (kind + ".metrics.json")).read_text())['test']
    if measured['confusion'] != saved['confusion']:
        raise ValueError("Test predictions differ from the recorded confusion matrix")
    print(m.version, " | ".join(m.labels), "test cases", len(y))
    print(np.array(measured['confusion']))
    print(f"Accuracy {measured['accuracy']:.1%}   Macro F1 {measured['macro_f1']:.3f}")
    return measured


if __name__ == '__main__':
    for kind in FIELDS:
        audit(kind)
