// Only the FastAPI launcher inserts this marker. Start.cmd stays fully browser-based.
const apiBase = document.querySelector('meta[name="trustlayer-api"]')?.content;
const engineBadge = document.createElement("a");
if (apiBase) {
  engineBadge.href = apiBase + "/history";
  engineBadge.target = "_blank";
  engineBadge.rel = "noopener";
  engineBadge.style.cssText = "position:fixed;bottom:8px;left:8px;background:#10243b;color:white;padding:8px 14px;border-radius:20px;font:13px system-ui;z-index:9999";
  engineBadge.textContent = "Local FastAPI · History ↗";
  document.body.append(engineBadge);
}

async function predictFrame(pixels) {
  const res = await fetch(apiBase + "/predict", {
    method: "POST", headers: {"Content-Type": "application/octet-stream"},
    body: pixels, signal: AbortSignal.timeout(60000)
  });
  if (!res.ok) throw Error("Local inference failed. Check the API terminal.");
  return (await res.json()).scores;
}

async function submitSummary(report, token) {
  const evidence = report.kind === "pdf"
    ? {kind:"pdf", notes:report.notes.length, pages:report.pages.map(page => page.findings.length)}
    : {kind:report.frames.length ? "video" : "image",
       rows:report.frames.length ? report.frames.map(frame => frame.scores) : [report.scores]};
  try {
    const res = await fetch(apiBase + "/reports", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify(evidence), signal:AbortSignal.timeout(10000)
    });
    if (!res.ok) throw Error("Report rejected");
    const result = await res.json();
    if (token !== active) return;
    if (result.kind === "pdf") report.count = result.count;
    else Object.assign(report, {scores:result.scores, ai:result.ai});
    engineBadge.textContent = result.id ? "PostgreSQL · Report #" + result.id + " ↗"
      : result.warning ? "Database unavailable · Tab only" : "FastAPI · Tab only";
  } catch {
    if (token === active) engineBadge.textContent = "Report not confirmed · Check history ↗";
  }
}
