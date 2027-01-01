"""Bounded per-process limits for a single local API instance."""
from collections import OrderedDict, deque
from time import monotonic
from urllib.error import HTTPError
from threading import Lock
from fastapi import HTTPException
from starlette.responses import JSONResponse


def install_limits(app, maximum=180):
    windows = OrderedDict()

    @app.middleware("http")
    async def limit_requests(request, call_next):
        if request.url.path.startswith("/api/"):
            host = request.client.host if request.client else "unknown"
            now = monotonic()
            times = windows.setdefault(host, deque())
            windows.move_to_end(host)
            if len(windows) > 2048:
                windows.popitem(last=False)
            while times and times[0] <= now - 60:
                times.popleft()
            if len(times) >= maximum:
                return JSONResponse({"detail": "Too many requests. Wait a minute and retry."},
                                    status_code=429, headers={"Retry-After":"60","Cache-Control":"no-store"})
            times.append(now)
        return await call_next(request)


class ProviderGuard:
    """Pause new calls after consecutive network or server failures. Never replay uploads."""
    def __init__(self):
        self.lock = Lock()
        self.failures = 0
        self.until = 0

    def run(self, operation):
        with self.lock:
            if monotonic() < self.until:
                raise HTTPException(503, "Online review paused. Retry in one minute.")
        try:
            result = operation()
        except OSError as error:
            if not isinstance(error, HTTPError) or error.code >= 500:
                with self.lock:
                    self.failures += 1
                    if self.failures >= 3:
                        self.until = monotonic() + 60
            raise
        with self.lock:
            self.failures = 0
        return result
