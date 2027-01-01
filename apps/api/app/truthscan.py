"""TruthScan only. Original uploads are opt-in. Job IDs and credentials stay server-side."""
import shutil, tempfile, subprocess
from pathlib import Path
import json, os, re, secrets, threading, time
from collections import OrderedDict, deque
from urllib.parse import urlsplit, unquote
from urllib.request import Request, HTTPRedirectHandler, build_opener
from urllib.error import HTTPError
from fastapi import HTTPException
from .db.session import archive

from .limits import ProviderGuard
from . import scan_budget

provider_guard = ProviderGuard()

LIMIT = 100_000_000
UPLOAD_LIMITS = {"image": 30_000_000, "video": LIMIT, "application": 25_000_000}


def upload_limit(mime):
    return UPLOAD_LIMITS.get(mime.split("/", 1)[0].lower(), 0)
jobs = OrderedDict()
lock = threading.Lock()
slots = threading.BoundedSemaphore(2)
starts = deque()
pdf_retry_after = 0.0
formats = {"image/jpeg":("image","jpg"),"image/png":("image","png"),"image/webp":("image","webp"),
           "application/pdf":("pdf","pdf"),"video/mp4":("video","mp4"),"video/webm":("video","webm")}


def configured():
    return bool(os.getenv("TRUTHSCAN_API_KEY","").strip())


def offer(owner, result, duration_ms=0):
    if not configured():
        return
    if not scan_budget.available():
        result["review_note"] = scan_budget.NOTE
        return
    frame_only = False
    if result["kind"] == "video":
        try:
            note = video_note(duration_ms)
        except HTTPException as exc:
            if exc.status_code != 503:
                raise
            result["review_note"] = "Online review paused. Local results are available."
            return
        if note:
            result["review_note"] = note
            if note != EMPTY_VIDEO and not note.startswith(LOW_VIDEO):
                return
            frame_only = True
    token = secrets.token_hex(32)
    with lock:
        if len(jobs)>=256:
            jobs.popitem(last=False)
        jobs[token] = dict(owner=owner,kind="image" if frame_only else result["kind"],frame_only=frame_only,record=result.get("id"),expires=time.monotonic()+900)
    result["frame_ticket" if frame_only else "review_ticket"] = token


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None


def call(url, body=None, headers=None, method=None):
    headers = dict(headers or {})
    if isinstance(body,dict):
        headers["Content-Type"]="application/json"
        body=json.dumps(body).encode()
    req=Request(url,body,headers,method=method)
    def send():
        with build_opener(NoRedirect()).open(req,timeout=4 if url.endswith("/check-user-credits") else 360 if method=="PUT" or url.endswith(("/detect-file","/v1/detect")) else 25) as res:
            return {} if method=="PUT" else json.loads(res.read(1_000_000))
    
    
    try:
        response = provider_guard.run(send)
    except HTTPError as exc:
        if method == "PUT" or exc.code not in (400, 402, 403, 429):
            raise
        import io
        body = exc.read(8192)
        exc.close()
        if exc.code == 402 or exhausted(body):
            scan_budget.stop()
            raise HTTPException(503, scan_budget.NOTE) from None
        # Preserve the existing error mapping for permission and rate errors.
        raise HTTPError(url, exc.code, exc.reason, exc.headers, io.BytesIO(body)) from None
    if isinstance(response, dict) and method != "PUT":
        message = " ".join(str(response.get(k, "")) for k in ("error","message","detail","code"))
        if exhausted(message.encode()):
            scan_budget.stop()
            raise HTTPException(503, scan_budget.NOTE)
    return response


def exhausted(body):
    message = body.lower().replace(b"_", b" ").replace(b"-", b" ")
    return any(term in message for term in (
        b"insufficient credit", b"not enough credit", b"out of credits", b"no credits",
        b"credits exhausted", b"credit limit exceeded", b"insufficient balance",
        b"quota exhausted", b"scan limit reached", b"free scans exhausted",
    ))


def base(kind):
    return "https://detect-"+kind+".truthscan.com"


EMPTY_VIDEO = "TruthScan video unavailable · No video credits. Full video upload skipped."


def video_headers(upload=False):
    key=os.getenv("TRUTHSCAN_VIDEO_API_KEY","").strip() or os.environ["TRUTHSCAN_API_KEY"].strip()
    headers={"key" if upload else "apikey":key,"Accept":"application/json"}
    org=os.getenv("TRUTHSCAN_ORGANIZATION_ID","").strip()
    if org:
        headers["x-organization-id"]=org
    return headers


def video_rejection(exc):
    # Map known provider errors without exposing response bodies or credentials.
    try:
        reason=exc.read(8192).lower()
    except (OSError,AttributeError):
        reason=b""
    if any(x in reason for x in (b"invalid api key",b"verification failed",b"expired key",b"invalid key",b"invalid or expired",b"missing api key")):
        return "Video key rejected. Verify or replace the video API key."
    if exc.code==402 or any(x in reason for x in (b"insufficient credit",b"not enough credit",b"insufficient balance",b"no credits",b"out of credits",b"credit limit",b"insufficient funds",b"not_enough_credits",b"insufficient_credits")):
        return "Insufficient video credits for this scan. Check your TruthScan video balance."
    if b"organization" in reason or b"workspace" in reason:
        return "Video workspace access denied. Verify the organization ID and key."
    return "Video access denied. TruthScan did not specify a recognized reason. Check video permissions and balance."


LOW_VIDEO = "TruthScan video balance below estimated cost"

def video_note(duration_ms=0):
    try:
        balance = call(base("video")+"/check-user-credits",
                       headers=video_headers())
        value=balance.get("credits") if isinstance(balance,dict) else None
        if isinstance(value,str) and value.strip().isdigit():
            value=int(value)
        if type(value) in (float,int) and 0<=value<=10**15:
            if value==0:
                return EMPTY_VIDEO
            if 0<duration_ms<=600000 and value < (duration_ms//1000)*1000:
                return f"{LOW_VIDEO} · {value} available, about {duration_ms} needed. Full video upload skipped."
    except HTTPError as exc:
        if exc.code in (401,402,403):
            return "Video balance check HTTP "+str(exc.code)+" · "+video_rejection(exc)+" Upload skipped."
    except (OSError,ValueError):
        pass  # An unavailable balance is not proof of zero credits.
    return None


stage=threading.local()


def submission_id(data):
    if not isinstance(data,dict):
        raise ValueError
    nested=data.get("data")
    for obj in (data,nested):
        if isinstance(obj,dict):
            for field in ("id","document_id","job_id"):
                value=obj.get(field)
                if isinstance(value,str) and 0<len(value)<=256:
                    return value
    raise KeyError("id")


def submit(kind, mime, raw, mode):
    stage.name="Prepare "+kind
    key=os.environ["TRUTHSCAN_API_KEY"].strip()
    url=base(kind)
    name="scan-"+secrets.token_hex(8)+"."+formats[mime][1]
    if kind in ("image","video"):
        # Image v1 and video accept the original file directly. No storage PUT.
        boundary=secrets.token_hex(24)
        fields={"model":mode}
        if kind=="image":
            fields.update(generate_analysis_details="true",generate_preview="false",
                          generate_heatmap="false")
        head="".join(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'
                     for k,v in fields.items())
        head+=f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\nContent-Type: {mime}\r\n\r\n'
        body=b"".join((head.encode(),raw,f"\r\n--{boundary}--\r\n".encode()))
        endpoint,auth=("/v1/detect","apikey") if kind=="image" else ("/detect-file","key")
        stage.name="Submit "+kind
        headers=video_headers(upload=True) if kind=="video" else {auth:key}
        headers["Content-Type"]="multipart/form-data; boundary="+boundary
        data=call(url+endpoint,body,headers)
        return submission_id(data)
    global pdf_retry_after
    stage.name="Request upload URL"
    if time.monotonic()<pdf_retry_after:
        raise HTTPException(403,"PDF access previously denied. Using local document checks for one minute")
    try:
        info=call(url+"/get-presigned-url?file_name="+name+"&expiration=3600",headers={"apikey":key,"Accept":"application/json"})
    except HTTPError as exc:
        if exc.code not in (401,402,403):
            raise
        pdf_retry_after=time.monotonic()+60
        try:
            reason=exc.read(8192).lower()
        except OSError:
            reason=b""
        if b"credit" in reason or b"balance" in reason:
            detail="Insufficient PDF balance"
        elif b"invalid" in reason and b"key" in reason:
            detail="PDF service rejected the API key"
        else:
            detail="PDF access denied. Check PDF permissions and balance"
        raise HTTPException(exc.code,detail+" · No document uploaded") from None
    stage.name="Validate upload URL"
    signed=info["presigned_url"]
    p=urlsplit(signed)
    path=info["file_path"].lstrip("/")
    if (p.scheme!="https" or not re.fullmatch(r"[a-z0-9.-]+[.]digitaloceanspaces[.]com",p.netloc)
            or not path or not p.path.strip("/") or not p.query or p.fragment
            or ".." in unquote(path).split("/") or ".." in unquote(p.path).split("/")):
        raise ValueError("Unexpected upload destination")
    stage.name="Upload PDF"
    headers={"Content-Type":mime,"x-amz-acl":"private"}
    call(signed,raw,headers,"PUT")
    stage.name="Submit PDF"
    unsigned=p._replace(query="",fragment="")
    if len(p.netloc.split("."))==3:
        bucket,sep,obj=p.path.lstrip("/").partition("/")
        if sep and re.fullmatch("[a-z0-9-]+",bucket):
            unsigned=unsigned._replace(netloc=bucket+"."+p.netloc,path="/"+obj)
    return submission_id(call(url+"/detect-pdf",{"url":unsigned.geturl(),"key":key}))


def clean(value,size=140):
    return " ".join(value.split())[:size] if isinstance(value,str) else ""


class VideoResultError(ValueError):
    pass


class MissingVideoScore(VideoResultError):
    pass


def video_probability(value):
    if isinstance(value,str):
        value=value.strip()
        if len(value)>64:
            return None
        percent=value.endswith("%")
        try:
            value=float(value[:-1] if percent else value)
        except ValueError:
            return None
        if percent:
            value/=100
    if type(value) in (int,float) and 0<=value<=1:
        return value
    return None


def video_score(data,details,notes):
    if data.get("is_valid") is False or details.get("is_valid") is False:
        raise VideoResultError("TruthScan marked this video invalid. No verdict returned.")
    metadata=details.get("metadata")
    if isinstance(metadata,dict) and metadata.get("status")=="reject":
        raise VideoResultError("TruthScan rejected the video metadata. Check the original video format.")
    raw=data.get("result")
    if isinstance(raw,dict):
        raw=raw.get("prob_fake",raw.get("score",raw))
    score=video_probability(raw)
    if score is not None:
        return score
    ml=details.get("ml")
    agg=ml.get("aggregate") if isinstance(ml,dict) else None
    if isinstance(agg,dict) and str(details.get("final_stage","ml")).lower()=="ml":
        label=str(agg.get("label","")).lower()
        if label in ("ai_generated","no_detection","") and str(ml.get("status","done")).lower() in ("done","completed","ok"):
            prob=video_probability(agg.get("prob_fake"))
            if prob is not None and (not label or (label=="ai_generated")== (prob>=0.5)):
                notes.append("Score from TruthScan's video ML aggregate.")
                return prob
    if raw is None or raw=="":
        raise MissingVideoScore("TruthScan completed without a usable video score.")
    raise VideoResultError("Unrecognized TruthScan video score ("+type(raw).__name__+"). No verdict inferred.")


def normalize(kind,data,mode):
    details=data.get("result_details") or {}
    if kind=="video" and not isinstance(details,dict):
        raise VideoResultError("Unexpected video details format.")
    if kind!="video" and details.get("is_valid") is False:
        raise ValueError
    out={"kind":kind,"mode":mode,"notes":[]}
    if kind=="pdf":
        summary=data.get("summary") or details.get("summary") or {"label":data.get("label") or details.get("label")}
        out["label"]=clean(summary["label"])
        if not out["label"]:
            raise ValueError
        for module in ("metadata","structure"):
            item=(data.get("modules") or details.get("modules") or {}).get(module) or {}
            note=clean(item.get("detailed_explanation"),280) or clean((item.get("result_details") or {}).get("prediction"))
            if note:
                out["notes"].append(module.title()+" · "+note)
        return out
    score=video_score(data,details,out["notes"]) if kind=="video" else data["result"]
    if type(score) not in (float,int) or not 0<=score<=(1 if kind=="video" else 100):
        raise ValueError
    out["score"]=round(score*(100 if kind=="video" else 1),2)
    if kind=="video":
        out["label"]="Face swap score" if mode=="faceswap" else "Video AI score"
        if clean(details.get("final_stage")):
            out["notes"].append("Final stage · "+clean(details["final_stage"]))
    else:
        out["label"]=clean(details.get("final_result")) or "Image AI score"
        confidence=details.get("final_label_confidence")
        if type(confidence) in (float,int) and 0<=confidence<=100:
            out["confidence"]=round(confidence,2)
        extra=details.get("analysis_results") or {}
        out["reason"]=clean(extra.get("detailedReasoning"),540)
        for field in ("keyIndicators","visualPatterns"):
            values=extra.get(field)
            if isinstance(values,list):
                out["notes"].extend(clean(v,100) for v in values[:3] if clean(v))
    return out


def acquire(owner,token,start):
    with lock:
        now=time.monotonic()
        job=jobs.get(token)
        if not job or job["owner"]!=owner or job["expires"]<now:
            raise HTTPException(404,"Review expired")
        if job.get("busy") or start==("remote" in job):
            raise HTTPException(409,"Review already started or unavailable")
        if start:
            while starts and now-starts[0]>60:
                starts.popleft()
            if len(starts)>=6:
                raise HTTPException(429,"Wait one minute before another upload")
            starts.append(now)
        elif job.get("next",0)>now:
            raise HTTPException(429,"Wait before polling")
        job.update(busy=True,next=now+1.5)
        return job


def compact_video(raw,mime):
    exe=shutil.which("ffmpeg")
    if not exe:
        raise HTTPException(503,"Fast video requires FFmpeg. Select Original instead")
    with tempfile.TemporaryDirectory(prefix="trustlayer-") as folder:
        src=Path(folder)/("clip."+formats[mime][1])
        dst=Path(folder)/"out.mp4"
        src.write_bytes(raw)
        cmd=[exe,"-nostdin","-v","error","-protocol_whitelist","file",
             "-f","mov" if mime=="video/mp4" else "matroska","-i",str(src),
             "-map","0:v:0","-an","-sn","-dn","-map_metadata","-1","-map_chapters","-1",
             "-vf","scale=w='min(1280,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
             "-c:v","libx264","-threads","4","-preset","veryfast","-crf","25",
             "-maxrate","1700k","-bufsize","3400k","-pix_fmt","yuv420p","-movflags","+faststart",str(dst)]
        try:
            subprocess.run(cmd,timeout=120,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,
                           creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        except (subprocess.SubprocessError,OSError):
            raise HTTPException(422,"Compression failed. Original was not uploaded") from None
        if not dst.is_file() or not 0<dst.stat().st_size<=LIMIT:
            raise HTTPException(422,"Invalid compressed video")
        return dst.read_bytes()


def matches_header(data, mime):
    if mime == "image/webp":
        return data.startswith(b"RIFF") and data[8:12] == b"WEBP"
    if mime == "video/mp4":
        return data[4:8] == b"ftyp"
    signatures = {"image/jpeg":bytes.fromhex("ffd8ff"), "image/png":bytes.fromhex("89504e470d0a1a0a"),
                  "video/webm":bytes.fromhex("1a45dfa3"), "application/pdf":b"%PDF-"}
    return mime in signatures and data.startswith(signatures[mime])


def process(owner,token,raw=None,mime="",mode="generic",fast=False):
    if not slots.acquire(False):
        raise HTTPException(429,"Review busy")
    stage.name="Prepare request"
    job=None
    try:
        job=acquire(owner,token,raw is not None)
        kind=job["kind"]
        if raw is not None:
            if (not raw or len(raw)>upload_limit(mime) or not matches_header(raw,mime) or mime not in formats or formats[mime][0]!=kind or
                mode not in (("generic","faceswap") if kind=="video" else ("generic",))):
                raise HTTPException(400,"Unsupported upload")
            if fast and kind=="video":
                stage.name="Compress video"
                original=len(raw)
                raw=compact_video(raw,mime)
                mime="video/mp4"
                job["compression"]=f"Fast copy · {original/1e6:.1f} MB to {len(raw)/1e6:.1f} MB · no audio. Re-encoding can affect detection."
            if not scan_budget.reserve():
                raise HTTPException(503, scan_budget.NOTE)
            job.update(remote=submit(kind,mime,raw,mode),mode=mode)
            if not job["remote"]:
                raise ValueError
            return {"status":"pending"}
        stage.name="Query "+kind
        try:
            data=call(base(kind)+"/query",{"id":job["remote"]})
        except (OSError,ValueError) as exc:
            if isinstance(exc,HTTPError) and exc.code not in (429,500,502,503,504):
                raise
            job["read_errors"]=job.get("read_errors",0)+1
            if job["read_errors"]<=2:
                return {"status":"pending"}
            raise
        if data is None:
            return {"status":"pending"}
        if kind=="video" and isinstance(data,dict) and isinstance(data.get("data"),dict):
            nested=data["data"]
            if "status" in nested or "result" in nested:
                if data.get("id",job["remote"])!=job["remote"]:
                    raise ValueError
                data={**data,**nested}
        if data.get("id",job["remote"])!=job["remote"]:
            raise ValueError
        data["status"]=str(data["status"]).lower()
        if data["status"] in ("pending","analyzing","processing","queued","in_progress","submitted"):
            return {"status":"pending"}
        if data["status"] not in ("done","completed"):
            raise HTTPException(502,stage.name+" · "+("provider reported failure" if data["status"]=="failed" else "unknown job status"))
        stage.name="Read "+kind+" result"
        try:
            result=normalize(kind,data,job["mode"])
        except VideoResultError as exc:
            if isinstance(exc,MissingVideoScore) and job.get("score_reads",0)<2:
                job["score_reads"]=job.get("score_reads",0)+1
                return {"status":"pending"}
            job["expires"]=0
            print("TruthScan video result:",str(exc))
            return {"status":"unavailable","detail":str(exc),"saved":False}
        except (ValueError,KeyError,TypeError,AttributeError):
            if job.get("partial"):
                result=job["partial"]
            else:
                raise
        if job.get("compression") and job["compression"] not in result["notes"]:
            result["notes"].append(job["compression"])
        job["partial"]=result
        if kind=="image" and (data.get("result_details") or {}).get("analysis_results_status")=="pending":
            job["extra"]=job.get("extra",0)+1
            if job["extra"]<=2:
                return {"status":"pending"}
        field = "frameReview" if job.get("frame_only") else "truthscan"
        saved=False
        if job["record"]:
            try:
                saved=bool(archive(owner,field,{"id":job["record"],"value":result}))
            except Exception:
                pass
        job["expires"]=0
        return {"status":"done",field:result,"saved":saved}
    except HTTPError as exc:
        if stage.name=="Submit video" and exc.code in (401,402,403):
            detail=video_rejection(exc)
            print("TruthScan video HTTP",exc.code,detail)
            raise HTTPException(exc.code,"TruthScan video HTTP "+str(exc.code)+" · "+detail) from None
        if stage.name=="Upload PDF":
            raise HTTPException(502,"PDF storage upload rejected · HTTP "+str(exc.code)+" · No detection submitted") from None
        raise HTTPException(exc.code if exc.code in (402,403,429) else 502,stage.name+" · HTTP "+str(exc.code)+" · "+{401:"Check TruthScan credentials",403:"Check access or remaining credits",402:"Insufficient TruthScan credits",429:"TruthScan rate limit reached"}.get(exc.code,"TruthScan rejected this request")) from None
    except (KeyError,TypeError,ValueError,AttributeError,OSError) as exc:
        cause=type(getattr(exc,"reason",exc)).__name__
        if isinstance(exc,KeyError) and exc.args[0] in ("id","status","presigned_url","file_path","summary","label","result"):
            cause="missing "+exc.args[0]
        if isinstance(exc,ValueError) and str(exc)=="Unexpected upload destination":
            cause="unsupported storage URL"
        raise HTTPException(502,stage.name+" · "+cause) from None
    finally:
        if job is not None:
            with lock:
                if raw is not None and "remote" not in job:
                    job["expires"]=0
                job["busy"]=False
        slots.release()
