"""Numerical features shared between offline training and the local API."""
import numpy as np

FRAME = ("artificial", "deepfake", "real", "contrast", "edges", "residual",
         "high_frequency", "saturation", "neighbour_product")
VIDEO = tuple("mean_" + n for n in FRAME) + (
    "variation_ai", "peak_swap", "step_ai", "step_luma", "variation_luma")
_FREQ = np.hypot(np.fft.fftfreq(224)[:, None], np.fft.rfftfreq(224)) > 0.32


def extract(frame, scores):
    rgb = np.frombuffer(frame, dtype=np.uint8).reshape(224, 224, 4)[:, :, :3].astype(np.float32) / 255
    gray = rgb @ np.array([.299, .587, .114], dtype=np.float32)
    dx, dy = np.diff(gray, axis=1), np.diff(gray, axis=0)
    lap = np.diff(dx, axis=1)[1:-1] + np.diff(dy, axis=0)[:, 1:-1]
    energy = np.abs(np.fft.rfft2(gray - gray.mean())) ** 2
    features = [v / 100 for v in scores] + [
        gray.std(), (np.abs(dx).mean() + np.abs(dy).mean()) / 2,
        lap.std(), energy[_FREQ].sum() / (energy.sum() + 1e-6),
        (rgb.max(2) - rgb.min(2)).mean(), (dx[:, 1:] * dx[:, :-1]).mean()]
    return np.asarray(features, dtype=float), gray.reshape(8, 28, 8, 28).mean((1, 3)).flatten()


def aggregate(frames):
    """One feature vector per clip. Temporal changes use successive sampled frames."""
    x = np.stack([r[0] for r in frames])
    tiles = np.stack([r[1] for r in frames])
    steps = np.abs(np.diff(tiles, axis=0)).mean(axis=1) if len(x) > 1 else np.zeros(1)
    return np.r_[x.mean(0), x[:, 2].std(), x[:, 1].max(),
                 np.abs(np.diff(x[:, 2])).mean() if len(x) > 1 else 0,
                 steps.mean(), steps.std()]

DOCUMENT = FRAME[3:] + ("paper", "ink", "texture_spread", "edge_spread")


def document(frame):
    signals, _ = extract(frame, [0, 0, 0])
    rgb = np.frombuffer(frame, np.uint8).reshape(224, 224, 4)[:, :, :3]
    y = rgb.mean(axis=2) / 255
    blocks = y.reshape(8, 28, 8, 28)
    return np.r_[signals[3:], (y > .90).mean(), (y < .15).mean(),
                 blocks.std(axis=(1, 3)).std(),
                 np.abs(np.diff(blocks, axis=3)).mean(axis=(1, 3)).std()]
