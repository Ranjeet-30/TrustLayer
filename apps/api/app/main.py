"""Local TrustLayer API. Start only on loopback."""
import hashlib
import os
import secrets
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import HTMLResponse, FileResponse
from starlette.concurrency import run_in_threadpool
from starlette.middleware.trustedhost import TrustedHostMiddleware

from scripts.integrity import WEB, verify
from packages.detector.inference.runtime import Detector, FRAME_BYTES
from .schemas.analysis import Evidence, summarize
from .db.session import archive

@asynccontextmanager
async def lifespan(app):
    app.state.assets = verify()
    app.state.detector = Detector(WEB / "models")
    yield

app = FastAPI(title="TrustLayer local inference", version="1", lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])

@app.middleware("http")
async def local_requests(request: Request, call_next):
    if request.method in {"POST", "DELETE"}:
        origin = request.headers.get("origin")
        if origin and origin != str(request.base_url).rstrip("/"):
            return Response(status_code=403)
        limit = FRAME_BYTES if request.url.path == "/api/v1/predict" else 16384
        size = request.headers.get("content-length", "")
        if not size.isdigit() or len(size) > 8 or int(size) > limit:
            return Response(status_code=413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    elif request.url.path not in {"/docs", "/redoc", "/docs/oauth2-redirect"}:
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; "
            "worker-src 'self' blob:; media-src 'self' blob:; connect-src 'self' https: blob:; "
            "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
    return response

@app.get("/api/v1/health")
def health():
    return {"engine":"ONNX Runtime CPU", "database_configured":bool(os.getenv("DATABASE_URL"))}

@app.post("/api/v1/predict")
async def predict(request: Request):
    """One uncompressed 224 x 224 RGBA frame. No original file is saved."""
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(415, "Expected application/octet-stream")
    frame = await request.body()
    if len(frame) != FRAME_BYTES:
        raise HTTPException(422, "Expected 200704 bytes")
    scores = await run_in_threadpool(request.app.state.detector.predict, frame)
    return {"scores": scores}

def browser_key(request, response):
    token = request.cookies.get("tl_browser")
    if not token:
        token = secrets.token_hex(32)
        response.set_cookie("tl_browser", token, httponly=True, samesite="strict", max_age=2592000)
    return hashlib.sha256(token.encode()).hexdigest()

@app.post("/api/v1/reports")
def report(data: Evidence, request: Request, response: Response):
    """Aggregate browser-submitted evidence. Reports are not signed attestations."""
    try:
        result = summarize(data)
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    result["storage"] = "session"
    if os.getenv("DATABASE_URL"):
        try:
            record = archive(browser_key(request,response), "save",
                             {k:v for k,v in result.items() if k != "storage"})
            result.update(storage="PostgreSQL", id=record)
        except Exception:
            result["warning"] = "Database unavailable"
    return result

@app.api_route("/api/v1/history", methods=["GET", "DELETE"])
def history(request: Request, response: Response):
    if not os.getenv("DATABASE_URL"):
        return {"database":"not configured","reports":[]}
    try:
        key = browser_key(request,response)
        if request.method == "DELETE":
            return {"deleted":archive(key,"clear")}
        return {"database":"PostgreSQL","reports":archive(key,"list")}
    except Exception:
        raise HTTPException(503,"Database unavailable")

@app.get("/", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
def home():
    page = (WEB/"index.html").read_text(encoding="utf-8")
    return HTMLResponse(page.replace("<head>",'<head><meta name="trustlayer-api" content="/api/v1">',1))

@app.get("/{path:path}", include_in_schema=False)
def public_asset(path: str, request: Request):
    if path not in request.app.state.assets or path.startswith("models/"):
        raise HTTPException(404)
    target = (WEB/path).resolve()
    if not target.is_relative_to(WEB):
        raise HTTPException(404)
    return FileResponse(target, media_type="text/javascript" if path.endswith((".js",".mjs")) else None)
