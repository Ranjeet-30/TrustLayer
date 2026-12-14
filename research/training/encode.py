"""Optional raw-data preprocessing. Runtime inference needs no video or PDF server decoder."""

from PIL import Image, ImageOps

from packages.detector.inference.signals import aggregate, document, extract


def pixels(image):
    return image.convert("RGBA").resize((224, 224), Image.Resampling.BILINEAR).tobytes()


def encode(path, kind, detector):
    if kind == "video":
        return clip(path, detector)
    with Image.open(path) as im:
        if im.width * im.height > 32000000 or getattr(im, "is_animated", False):
            raise ValueError("Need a still under 32 MP")
        rgba = pixels(ImageOps.exif_transpose(im))
        if kind == "document":
            return document(rgba)
        return extract(rgba, detector.predict(rgba))[0]


def clip(path, detector):
    import av
    import math
    with av.open(str(path)) as stream:
        source = stream.streams.video[0]
        if source.width * source.height > 10000000 or not stream.duration:
            raise ValueError("Unsupported clip")
        seconds = stream.duration / av.time_base
        if not 0 < seconds <= 600:
            raise ValueError("Unsupported duration")
        n = min(20, math.ceil(seconds))
        samples = []
        for frame in stream.decode(source):
            end = float(frame.time) + 1 / float(source.average_rate)
            while len(samples) < n and end > seconds * (len(samples) + .5) / n:
                raw = pixels(frame.to_image())
                samples.append(extract(raw, detector.predict(raw)))
            if len(samples) == n:
                break
    if len(samples) != n:
        raise ValueError("Incomplete clip")
    return aggregate(samples)
