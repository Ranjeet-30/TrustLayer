"""Local, per-process API timing. Never log the raw request URL."""
import json
import logging
import math
from collections import defaultdict, deque
from time import perf_counter

logger = logging.getLogger("uvicorn.error")


def install_metrics(app):
    windows = defaultdict(lambda: deque(maxlen=100))

    @app.middleware("http")
    async def log_api(request, call_next):
        if not request.url.path.startswith("/api/"):
            return await call_next(request)
        start = perf_counter()
        status = 500
        try:
            response = await call_next(request)
            status = response.status_code
            return response
        finally:
            # Only registered endpoint names, never path parameters or queries.
            endpoint = getattr(request.scope.get("endpoint"), "__name__", "unmatched")
            elapsed = round((perf_counter() - start) * 1000, 2)
            window = windows[endpoint]
            window.append(elapsed)
            logger.info(json.dumps(dict(event="api_response", endpoint=endpoint,
                status=status, ms=elapsed, samples=len(window),
                p95_ms=sorted(window)[math.ceil(.95 * len(window)) - 1])))


def set_browser_cookie(request, response, token):
    response.set_cookie("tl_browser", token, httponly=True, samesite="strict",
                        secure=request.url.scheme == "https", max_age=2592000)
