// Persist only bounded report summaries. Originals, snippets, provider notes,
// previews and review tickets must never be serialized here.
function createHistoryStore(storage) {
  const key = "trustlayer.scan-summaries.v1";
  let memory = [], unavailable = false;
  function summary(r) {
    const count = x => Number.isSafeInteger(x) && x >= 0 ? x : 0;
    const label = x => typeof x === "string" ? x.slice(0, 255) : "";
    const kind = r.kind === "pdf" ? "pdf" :
      (r.kind === "video" || r.frames?.length ? "video" : "image");
    const item = {kind, stored:true, scanId:r.scanId, date:r.date,
      name:label(r.name), filename:label(r.name)};
    if (kind === "pdf") {
      const pages = Array.isArray(r.pages) ? r.pages : null;
      item.pages = pages ? pages.length : count(r.pages);
      item.count = count(r.count);
      item.checked = pages ? pages.filter(p=>p.math).length : count(r.checked);
      item.discrepancies = pages ? pages.filter(p=>p.math && !p.math.matches).length : count(r.discrepancies);
    } else {
      item.samples = r.frames?.length || count(r.samples) || 1;
      item.scores = r.scores.slice(0,3);
      item.ai = item.scores[0]+item.scores[1];
      item.model = label(r.model);
      if (Number.isFinite(r.detectra)) item.detectra = r.detectra;
      if (r.generation_label) item.generation_label = label(r.generation_label);
    }
    if (r.frameReview && typeof r.frameReview.label === "string") {
      item.frameReview = {kind:"image",label:label(r.frameReview.label), notes:[]};
      if (Number.isFinite(r.frameReview.score)) item.frameReview.score=r.frameReview.score;
    }
    const t = r.truthscan;
    if (t && typeof t.label === "string") {
      item.truthscan = {kind, label:label(t.label), mode:label(t.mode),notes:[]};
      if (Number.isFinite(t.score)) item.truthscan.score=t.score;
    }
    return item;
  }
  function valid(r) {
    return r && typeof r.name==="string" && typeof r.scanId==="string" &&
      typeof r.date==="string" && Number.isFinite(Date.parse(r.date)) &&
      (r.kind==="pdf" || (["video","image"].includes(r.kind) &&
        Array.isArray(r.scores) && r.scores.length===3 && r.scores.every(Number.isFinite)));
  }
  function read() {
    if (!unavailable) {
      try {
        const rows = JSON.parse(storage().getItem(key) || "[]");
        memory = Array.isArray(rows) ? rows.filter(valid).slice(0,10).map(summary) : [];
      } catch (err) {
        if (err instanceof SyntaxError) memory=[];
        else unavailable=true;
      }
    }
    return memory;
  }
  function write(rows) {
    memory = rows.slice(0,10).map(summary);
    try {
      if (memory.length) storage().setItem(key,JSON.stringify(memory));
      else storage().removeItem(key);
      unavailable=false;
    } catch { unavailable=true; }
  }
  return {key, read, get temporary(){return unavailable;},
    add(row) {
      row.scanId=Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,"0")).join("");
      write([row,...read()]);
    },
    refresh(live) { write(read().map(row=>live.get(row.scanId) || row)); },
    remove(id) { write(id ? read().filter(r=>r.scanId!==id) : []); }
  };
}
