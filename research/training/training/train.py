"""Compatibility entry point for the original engineering layout."""
from research.training.fit_pilot import FIELDS, train, verify

if __name__ == "__main__":
    verify()
    for name in FIELDS:
        train(name)
