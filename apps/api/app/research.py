"""Pilot outputs stay separate from general AI scores and document rules."""
from packages.detector.inference.pilot import Classifier, FIELDS, DIR
from packages.detector.inference.signals import aggregate


def load_models(base):
    if not DIR.exists():
        return {}
    return {kind: Classifier(kind, base) for kind in FIELDS}


def annotate(data, models, result):
    if data.scans:
        result["scan_models"] = [
            dict(page=s.page, **models["document"].score(s.features)) for s in data.scans
        ]
    elif data.samples:
        if data.kind == 'video':
            if len(data.samples) < 2:
                return
            features = aggregate([(s.features, s.tiles) for s in data.samples])
        else:
            features = data.samples[0].features
        result["pilot"] = models[data.kind].score(features)
