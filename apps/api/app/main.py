"""Local TrustLayer API. Start only on loopback."""
import hashlib
import os
import secrets
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import HTMLResponse, FileResponse, JSONResponse
from starlette.concurrency import run_in_threadpool
from starlette.middleware.trustedhost import TrustedHostMiddleware

from scripts.integrity import ROOT, WEB, verify
from packages.detector.inference.runtime import Detector, FRAME_BYTES
from .schemas.analysis import Sample, summarize
from .tickets import Tickets, Submission
from .db.session import archive
from . import truthscan
from .limits import install_limits
from .local_metrics import install_metrics, set_browser_cookie
from .research import load_models, annotate
from packages.detector.inference.signals import document, extract

@asynccontextmanager
async def lifespan(app):
    app.state.assets = verify()
    app.state.tickets = Tickets()
    checkpoint = ROOT / "research/training/checkpoints/head.json"
    enabled = os.getenv("TL_USE_HEAD") == "1"
    app.state.detector = Detector(ROOT / "packages/detector/models/onnx", checkpoint if enabled else None)
    # Never feed outputs from the older score adapter into the new models.
    app.state.pilots = {} if enabled or os.getenv("TL_PILOT") == "0" else load_models(
        app.state.detector.fingerprint)
    yield

app = FastAPI(title="TrustLayer local inference", version="1", lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])

@app.middleware("http")
async def local_requests(request: Request, call_next):
    if request.method in {"POST", "DELETE"}:
        origin = request.headers.get("origin")
        if origin and origin != str(request.base_url).rstrip("/"):
            if request.url.path.startswith("/api/v1/truthscan/"):
                print("TrustLayer HTTP 403: browser origin mismatch. No provider request.")
                return JSONResponse({"detail":"TrustLayer blocked a different browser origin. Reopen the app on the API address."},status_code=403)
            return Response(status_code=403)
        limit = FRAME_BYTES + 384*384*4 if request.query_params.get("second")=="true" and request.url.path=="/api/v1/predict" else FRAME_BYTES if request.url.path == "/api/v1/predict" else 65536
        if request.url.path.startswith("/api/v1/truthscan/"):
            limit = truthscan.upload_limit(request.headers.get("content-type", ""))
        size = request.headers.get("content-length", "")
        if not size.isdigit() or len(size) > 9 or int(size) > limit:
            return Response(status_code=413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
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

install_limits(app)
install_metrics(app)

@app.get("/api/v1/health")
def health():
    return {"truthscan_transport":"direct-v1","workflow":"hybrid-fast","truthscan_configured":truthscan.configured(), "detectra":app.state.detector.second is not None, "research": {k:v.version for k,v in app.state.pilots.items()}, "model": app.state.detector.version, "engine":"ONNX Runtime CPU", "database_configured":bool(os.getenv("DATABASE_URL"))}

@app.post("/api/v1/predict")
async def predict(request: Request, response: Response, features: bool = False, scan: bool = False):
    """One uncompressed 224 x 224 RGBA frame. No original file is saved."""
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(415, "Expected application/octet-stream")
    frame = await request.body()
    generation = None
    if request.query_params.get("second") == "true":
        if len(frame)!=FRAME_BYTES+384*384*4 or scan or not features:
            raise HTTPException(422,"Expected paired media crops")
        model = request.app.state.detector
        if model.second is not None:
            generation = await run_in_threadpool(model.generation,frame[FRAME_BYTES:])
        frame = frame[:FRAME_BYTES]
    if len(frame) != FRAME_BYTES:
        raise HTTPException(422, "Expected 200704 bytes")
    detector = request.app.state.detector
    result = {"model": detector.version}
    if scan and request.app.state.pilots:
        values = (await run_in_threadpool(document, frame)).tolist()
        result["document"] = request.app.state.tickets.issue(browser_key(request, response), values)
    if not scan or features:
        scores = await run_in_threadpool(detector.predict, frame)
        result["scores"] = scores
        if features and not scan:
            x, tiles = await run_in_threadpool(extract, frame, scores)
            sample = Sample(generation=generation, frame_sha256=hashlib.sha256(frame).hexdigest(), features=x.tolist(), tiles=tiles.tolist())
            result["sample"] = request.app.state.tickets.issue(browser_key(request, response), sample)
    return result

def browser_key(request, response):
    token = request.cookies.get("tl_browser")
    if not token:
        token = secrets.token_hex(32)
        set_browser_cookie(request, response, token)
    return hashlib.sha256(token.encode()).hexdigest()

def archive_enabled():
    # Browser history is independent of research data collection.
    return os.getenv("TL_RESEARCH_ARCHIVE") == "1" and bool(os.getenv("DATABASE_URL"))


@app.post("/api/v1/reports")
def report(payload: Submission, request: Request, response: Response):
    """Aggregate browser-submitted evidence. Reports are not signed attestations."""
    try:
        owner = browser_key(request, response)
        data = request.app.state.tickets.resolve(owner, payload)
        if data.kind != "pdf" and (not data.samples or len(data.samples)!=len(data.rows)):
            raise ValueError("Run inference first. Reload the page before scanning.")
        if data.samples:
            # Ignore client score values. Use only scores held in single-use server tickets.
            data.rows = [tuple(100*v for v in sample.features[:3]) for sample in data.samples]
        result = summarize(data)
        if data.samples and not payload.cropped_face and all(s.generation is not None for s in data.samples):
            result["detectra"] = sum(s.generation for s in data.samples)/len(data.samples)
            result["generation_model"] = "Detectra v3 1414b9aa"
            if data.kind == "image":
                score = result["detectra"]
                result["generation_label"] = "Likely photographic" if score < 20 else "Likely synthetic" if score >= 80 else "Inconclusive"
        result["filename"] = payload.filename
        result["details"] = payload.details
        if data.samples:
            result["frame_sha256"] = [sample.frame_sha256 for sample in data.samples]
            result["evidence"] = "server_inference"
        else:
            result["evidence"] = "browser_document_checks"
        if data.kind != 'pdf':
            result['model'] = request.app.state.detector.version
        if request.app.state.pilots:
            annotate(data, request.app.state.pilots, result)
        if payload.cropped_face and data.kind=="image" and "pilot" in result:
            pilot = result.pop("pilot")
            result["base_scores"] = result["scores"]
            result["scores"] = [pilot["scores"][key] for key in ("generated","face_swap","real")]
            result["ai"] = sum(result["scores"][:2])
            result["model"] += " + cropped-face " + pilot["version"]
            result["deep"] = True
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    result["storage"] = "session"
    if archive_enabled():
        try:
            record = archive(owner, "save",
                             {k:v for k,v in result.items() if k != "storage"})
            result.update(storage="PostgreSQL", id=record)
        except Exception as error:
            print("Report write failed:", type(error).__name__, getattr(getattr(error,"orig",None),"sqlstate",None))
            result["warning"] = "Database unavailable"
    duration=request.headers.get("x-video-duration-ms","")
    truthscan.offer(owner,result,int(duration) if duration.isascii() and duration.isdigit() and len(duration)<=6 else 0)
    return result


@app.post("/api/v1/truthscan/{token}")
@app.get("/api/v1/truthscan/{token}")
async def review(token: str, request: Request, response: Response, mode: str="generic", fast: bool=False):
    if not truthscan.configured():
        raise HTTPException(503,"TruthScan is disabled")
    owner=browser_key(request,response)
    if request.method=="POST":
        if (request.headers.get("origin")!=str(request.base_url).rstrip("/") or
                request.headers.get("x-truthscan-consent")!="original"):
            print("TrustLayer HTTP 403: missing origin or upload confirmation. No provider request.")
            raise HTTPException(403,"TrustLayer could not verify the upload request. Refresh the app and use Start Analysis.")
        return await run_in_threadpool(truthscan.process,owner,token,await request.body(),
                                       request.headers.get("content-type",""),mode,fast)
    return await run_in_threadpool(truthscan.process,owner,token)


@app.delete("/api/v1/history/{record_id}")
def delete_report(record_id: int, request: Request, response: Response):
    if not 0 < record_id < 2**63:
        raise HTTPException(422, "Invalid report ID")
    if not archive_enabled():
        raise HTTPException(503, "Database unavailable")
    owner = browser_key(request, response)
    try:
        return {"deleted": archive(owner, "remove", record_id)}
    except Exception:
        raise HTTPException(503, "Database unavailable")

@app.get("/api/v1/history")
@app.delete("/api/v1/history")
def history(request: Request, response: Response):
    if not archive_enabled():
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
    if archive_enabled():
        page=page.replace("<head>",'<head><meta name="tl-archive" content="enabled">',1)
    if truthscan.shutil.which("ffmpeg"):
        page=page.replace("<head>",'<head><meta name="tl-fast" content="1">',1)
    if truthscan.configured():
        page=page.replace("<head>",'<head><meta name="tl-online" content="truthscan">',1)
    return HTMLResponse(page.replace("<head>",'<head><meta name="trustlayer-api" content="/api/v1">',1))

@app.get("/{path:path}", include_in_schema=False)
def public_asset(path: str, request: Request):
    if path not in request.app.state.assets or path.startswith("models/"):
        raise HTTPException(404)
    target = (WEB/path).resolve()
    if not target.is_relative_to(WEB):
        raise HTTPException(404)
    return FileResponse(target, media_type="text/javascript" if path.endswith((".js",".mjs")) else None)
