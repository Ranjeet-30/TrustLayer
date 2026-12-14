// Only the FastAPI launcher inserts this marker. Both launchers run FastAPI.
const apiBase = document.querySelector('meta[name="trustlayer-api"]')?.content;
const engineBadge = document.createElement("a");
if (apiBase) {
  engineBadge.href = apiBase + "/history";
  engineBadge.onclick = event => { event.preventDefault(); $("historyBtn").click(); };
  engineBadge.rel = "noopener";
  engineBadge.style.cssText = "position:fixed;bottom:8px;left:8px;background:#10243b;color:white;padding:8px 14px;border-radius:20px;font:13px system-ui;z-index:9999";
  engineBadge.textContent = "Scan history ↗";
  document.body.append(engineBadge);
}

async function inferPixels(pixels, query) {
  const res = await fetch(apiBase + "/predict" + query, {
    method: "POST", headers: {"Content-Type": "application/octet-stream"},
    body: pixels, signal: AbortSignal.timeout(60000)
  });
  if (!res.ok) throw Error("Local inference failed. Check the API terminal.");
  return res.json();
}

async function predictFrame(pixels, evidence) {
  const query = evidence ? "?features=true" + (evidence.document ? "&scan=true" : "") : "";
  const result = await inferPixels(pixels, query+(pixels.length>224*224*4?"&second=true":""));
  if (evidence) {
    if (evidence.model && evidence.model !== result.model)
      throw Error("The model changed. Restart the scan.");
    evidence.model = result.model;
    if (result.sample) evidence.samples.push(result.sample);
    if (result.document) evidence.scans.push({page:1, ticket:result.document});
  }
  return result.scores;
}

async function submitSummary(report, token, signals = {}) {
  const evidence = report.kind === "pdf"
    ? {kind:"pdf", checked: report.pages.filter(p => p.math).length,
       discrepancies: report.pages.filter(p => p.math && !p.math.matches).length, notes:report.notes.length, pages:report.pages.map(page => page.findings.length)}
    : {kind:report.frames.length ? "video" : "image",
       rows:report.frames.length ? report.frames.map(frame => frame.scores) : [report.scores]};
  if (signals.model) report.model = signals.model;
  evidence.cropped_face = report.check==="face";
  evidence.filename = (report.name||"").slice(0,255);
  evidence.details = (report.details||"").slice(0,400);
  evidence.samples = signals.samples || [];
  evidence.scans = signals.scans || [];
  try {
    const res = await fetch(apiBase + "/reports", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify(evidence), signal:AbortSignal.timeout(10000)
    });
    if (!res.ok) throw Error("Report rejected");
    const result = await res.json();
    if (token !== active) return;
    if(Number.isFinite(result.detectra)) report.detectra=result.detectra;
    if(result.generation_label) report.generation_label=result.generation_label;
    if(result.base_scores){
      report.base_scores=result.base_scores;
      delete report.check;
    }
    if (result.id) report.recordId = result.id;
    report.frame_sha256=result.frame_sha256;
    if(result.frame_sha256) report.evidence=result.evidence;
    if (result.model) report.model = result.model;
    if (result.pilot && report.check) report.pilot = result.pilot;
    if (result.scan_models) report.scanModels = result.scan_models;
    if (result.kind === "pdf") report.count = result.count;
    else Object.assign(report, {scores:result.scores, ai:result.ai});
    engineBadge.textContent = result.id ? "Saved to history ↗"
      : result.warning ? "Database unavailable · Tab only" : "FastAPI · Tab only";
  } catch {
    if (token === active) engineBadge.textContent = "Report not confirmed · Check history ↗";
  }
}
