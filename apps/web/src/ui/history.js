function updateBadge() {
  $("badge").textContent = entries.length;
  $("badge").hidden = !entries.length;
}
updateBadge();
let records = [], statusText = "";
const mediaType = r => r.kind === "pdf" ? "PDF" : r.kind === "video" || r.frames?.length ? "Video" : "Image";
function generationOnly(r){
  return Number.isFinite(r.detectra) && !!r.generation_label && !r.frames?.length && r.kind!=="video" && r.kind!=="pdf";
}
function verdict(r) {
  if(generationOnly(r))return r.generation_label;
  if (r.kind === "pdf" && (r.discrepancies || (Array.isArray(r.pages) && r.pages.some(p=>p.math && !p.math.matches)))) return "Arithmetic mismatch";
  if (r.kind === "pdf") return r.count ? "Review needed" : "No issues detected";
  const [generated,swap,real]=r.scores;
  if(Number.isFinite(r.detectra)){
    if(real>50 && r.detectra<50)return "Real";
    if(generated>50 && r.detectra>50)return "Synthetic";
    return "Inconclusive";
  }
  if(real>50)return "Real";
  if(generated>50 || swap>50)return "Synthetic";
  return "Inconclusive";
}
function localDay(date) {
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function showStored(r) {
  modal.close();
  selectTool(r.kind==="pdf"?"pdf":r.kind==="video"?"deepfake":"image");
  view("scan");
  processing(false);
  report=r;
  $("name").textContent=r.name;
  $("reset").textContent="New scan";
  $("print").hidden=false;
  statusLine.textContent="Saved analysis · "+verdict(r);
  document.querySelector(".empty").textContent="Original media was not retained.";
  if(r.kind==="pdf"){
    $("scanStrip").replaceChildren();
    $("scanStrip").dataset.tone=tlTone(verdict(r));
    tlMetric($("scanStrip"),"PDF screening estimate",verdict(r));
  }else{
    scanSummary({...r,frames:r.kind==="video"?{length:r.samples}:[]});
  }
  const box = $("storedDetail");
  box.hidden = false;
  box.replaceChildren();
  line(box,"b",r.name + " · " + mediaType(r) + " · Saved summary");
  line(box,"p",new Date(r.date).toLocaleString());
  if (r.kind === "pdf") {
    line(box,"p",r.pages + " pages · " + r.count + " review notes");
    if (r.checked != null) line(box,"p",r.checked + " totals checked · " + r.discrepancies + " mismatches");
  } else {
    line(box,"p",r.samples + " sample(s) · Combined AI " + r.ai.toFixed(1) + "%");
    if(Number.isFinite(r.detectra))line(box,"p","Detectra generation score · "+r.detectra.toFixed(1)+"%");
    line(box,"p",labels.map((l,i)=>l+" "+r.scores[i].toFixed(1)+"%").join(" · "));
  }
  if (r.pilot && r.kind==="video") line(box,"p","Experimental classifier · " + Object.entries(r.pilot.scores).map(([k,v])=>k+" "+v.toFixed(1)+"%").join(" · "));
  for (const scan of r.scan_models || []) showDocumentScore(box,scan);
  if (r.model) line(box,"small",r.model);

  box.scrollIntoView({block:"nearest"});
}
function selected() {
  return all("#logs input:checked").map((i) => records[Number(i.value)]);
}
function refreshSelection() {
  const list = selected();
  $("comparison").replaceChildren();
  const mixed = list.length === 2 && list[0].kind !== list[1].kind;
  $("compare").disabled = list.length !== 2 || mixed;
  if (mixed)
    $("comparison").textContent =
      "Choose two PDF reports or two media reports.";
  all("#logs input").forEach(
    (c) => (c.disabled = records[c.value].stored || list.length >= 2 && !c.checked),
  );
}
function historyList() {

  $("clear").textContent = "Delete All";
  $("clear").hidden = !records.length;
  $("logs").replaceChildren();
  $("historyStatus").textContent=statusText;
  const visible=[];
  records.forEach((r, i) => {
    const id = r.recordId ? "#" + r.recordId : "";
    if (!(r.name+" "+id).toLowerCase().includes($("search").value.trim().toLowerCase())) return;
    if ($("historyType").value && mediaType(r)!==$("historyType").value) return;
    if ($("historyResult").value && verdict(r)!==$("historyResult").value) return;
    if ($("historyDate").value && localDay(r.date)<$("historyDate").value) return;
    if ($("historyEnd").value && localDay(r.date)>$("historyEnd").value) return;
    visible.push(r);
    const row = document.createElement("div"),
      cb = document.createElement("input"),
      open = document.createElement("button");
    cb.type = "checkbox";
    cb.value = i;
    cb.setAttribute("aria-label", "Compare " + r.name);
    cb.onchange = refreshSelection;
    open.textContent = r.stored ? r.name : (id+" "+r.name).trim();
    open.title=open.textContent;
    const detection=line(row,"div","");
    cb.hidden=!!r.stored;
    detection.append(cb);
    const type=line(detection,"span",mediaType(r));
    type.className="fileKind "+mediaType(r);
    type.title=mediaType(r);
    type.innerHTML='<svg viewBox="0 0 24 24" role="img" aria-label="'+mediaType(r)+'"><use href="#i-'+mediaType(r).toLowerCase()+'"/></svg>';
    detection.append(open);
    line(row,"time",new Date(r.date).toLocaleString("en-US",{month:"short",day:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"}));
    open.onclick = () => {
      if (r.stored) return showStored(r);
      modal.close();
      selectTool(
        r.kind === "pdf"
          ? "pdf"
          : r.frames.length
            ? "deepfake"
            : r.deep
              ? "deep-image"
              : "image",
      );
      view("scan");
      document.querySelector(".empty").textContent =
        "History excludes the original file.";
      if (r.kind === "pdf") showPDF(r);
      else finish(r);
    };

    const tag = line(row,"b",verdict(r));
    tag.className="historyVerdict";
    tag.dataset.tone=tlTone(scoreBand(r));
    line(row,"span",r.kind==="pdf"?"—":(generationOnly(r)?r.detectra:Math.max(...r.scores)).toFixed(1)+"%");
    line(row,"span",r.kind==="pdf"?verdict(r):verdict(r)==="Inconclusive"?"—":generationOnly(r)?"Detectra v3":"ONNX model");
    const actions=line(row,"div","");
    actions.className="tlActions";

    actionButton(actions,"View report", "view").onclick=open.onclick;
    const download=actionButton(actions,"Download PDF","download");
    actionButton(actions,"Delete report","trash").onclick=()=>removeHistory(r);
    download.onclick=()=>downloadAnalysis(r,download);
    $("logs").append(row);
  });
  drawHistoryStats(visible);
  $("matchCount").textContent = $("logs").children.length + " of " + records.length + " scans · Select two full reports to compare";
  if (!$("logs").children.length)
    $("logs").textContent = records.length
      ? "No matching reports."
      : "No completed scans in this tab yet.";
  refreshSelection();
}
$("compare").onclick = () => {
  const table = document.createElement("table");
  const pair = selected();
  const pdf = pair[0].kind === "pdf";
  for (const [i, key] of (pdf
    ? ["Report", "Pages", "Review notes", "Totals checked", "Mismatches"]
    : ["Report", "AI score", ...labels]
  ).entries()) {
    const tr = table.insertRow();
    tr.insertCell().textContent = key;
    for (const r of pair)
      tr.insertCell().textContent = pdf
        ? [
            r.name,
            r.pages.length,
            r.count,
            r.pages.filter((p) => p.math).length,
            r.pages.filter((p) => p.math && !p.math.matches).length,
          ][i]
        : i === 0
          ? r.name
          : (i === 1 ? (generationOnly(r)?r.detectra:r.ai) : r.scores[i - 2]).toFixed(1) + "%";
  }
  $("comparison").replaceChildren(table);
  table.scrollIntoView({ block: "nearest" });
};
$("search").oninput = historyList;
$("clear").onclick=()=>removeHistory(null);
let deletingHistory=false;
async function removeHistory(r){
  if(deletingHistory || !confirm(r ? "Permanently delete "+r.name+"?" :
    "Permanently delete ALL reports for this browser, including PostgreSQL records outside these filters? Other tabs may retain local copies.")) return;
  deletingHistory=true;
  try{
    if(r?.recordId || (!r && apiBase)){
      const response=await fetch(apiBase+"/history"+(r?"/"+r.recordId:""),{
        method:"DELETE",body:"{}",signal:AbortSignal.timeout(10000)
      });
      if(!response.ok) throw Error();
      const result=await response.json();
      if(!Number.isInteger(result.deleted) && (r || result.database!=="not configured" || records.some(x=>x.recordId))) throw Error();
    }
    entries=r?entries.filter(x=>x!==r && !(r.recordId && x.recordId===r.recordId)):[];
    persist();
    await loadHistory();
  }catch{
    $("historyStatus").textContent="Deletion could not be confirmed. Check the server and reopen history.";
  }finally{deletingHistory=false}
}

let historyRequest = 0;
async function loadHistory() {
  const request = ++historyRequest;
  records = [...entries];
  statusText = "Loading saved summaries…";
  historyList();
  try {
    const res = await fetch(apiBase + "/history", {signal:AbortSignal.timeout(6000)});
    if (!res.ok) throw Error();
    const data = await res.json();
    if (request !== historyRequest) return;
    statusText = data.database === "PostgreSQL" ?
      "Last 10 full reports in this tab and up to 50 saved summaries for this browser." :
      "Tab history only · PostgreSQL is unconfigured.";
    const known = new Set(entries.map(r=>r.recordId));
    for (const row of data.reports) {
      const r = row.result;
      if (known.has(row.id) || !r || (r.kind !== "pdf" && !Array.isArray(r.scores))) continue;
      records.push({...r, name:r.filename||"Report #"+row.id, date:row.created_at, stored:true, recordId:row.id});
    }
    records.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  } catch {
    if (request !== historyRequest) return;
    statusText = "Saved summaries unavailable · Showing this tab.";
  }
  historyList();
}
const filters = ["search","historyType","historyResult","historyDate","historyEnd"];
for (const key of filters) $(key).oninput = historyList;
$("resetFilters").onclick = () => {
  for (const key of filters) $(key).value = "";
  historyList();
};
$("historyBtn").onclick = () => {
  for (const key of filters) $(key).value = "";
  const start = new Date();
  start.setDate(start.getDate()-29);
  $("historyDate").value = localDay(start);
  $("historyEnd").value = localDay(new Date());
  modal.showModal();
  loadHistory();
};
$("close").onclick = () => modal.close();

const tlPalette={"Likely photographic":"#16a34a","Likely synthetic":"#ef4444",Inconclusive:"#d3960b",Synthetic:"#ef4444",Real:"#22c55e","No issues detected":"#22c55e","Arithmetic mismatch":"#dc2626","Review needed":"#f59e0b"};
function scoreBand(r){return verdict(r)}
function tlTone(name){return ["Real","Likely photographic","No issues detected"].includes(name)?"green":["Review needed","Inconclusive"].includes(name)?"amber":"red"}
function drawHistoryStats(rows){
  const stats=$("tlStats"), legend=$("tlLegend"), pie=$("tlPie");
  stats.replaceChildren(); legend.replaceChildren(); pie.replaceChildren();
  const counts=new Map();
  for(const r of rows) counts.set(scoreBand(r),(counts.get(scoreBand(r))||0)+1);
  const synthetic=(counts.get("Synthetic")||0)+(counts.get("Likely synthetic")||0);
  const from=$("historyDate").value, to=$("historyEnd").value;
  const range=from && to && Date.parse(to)-Date.parse(from)===29*86400000 && to===localDay(new Date())?"Last 30 days":"Selection";
  $("chartTitle").textContent="Analysis distribution ("+range+")";
  tlMetric(stats,"Total analyses ("+range+")",rows.length);
  tlMetric(stats,"Scans remaining","Unlimited");
  const card=tlMetric(stats,"AI detection rate ("+range+")",rows.length?(100*synthetic/rows.length).toFixed(1)+"%":"—");
  card.title="Synthetic image and video results divided by all displayed analyses, including PDFs.";
  let start=0;
  const stops=[];
  for(const [name,color] of Object.entries(tlPalette)){
    const count=counts.get(name);
    if(!count)continue;
    const pct=100*count/rows.length;
    const mid=(start+pct/2)*Math.PI/50;
    if(pct>=8){
      const label=line(pie,"span",Math.round(pct)+"%");
      label.style.left=50+32*Math.sin(mid)+"%";
      label.style.top=50-32*Math.cos(mid)+"%";
    }
    stops.push(color+" "+start+"% "+(start+pct)+"%");
    if(counts.size>1){
      const divider=line(pie,"i","");
      divider.style.transform="rotate("+start*3.6+"deg)";
    }
    start+=pct;
    const item=line(legend,"div","");
    line(item,"i","").style.background=color;
    const band=null;
    line(item,"span",name.replace(" · lower","")+(band?" ("+band+")":"")+" · "+count+" · "+pct.toFixed(1)+"%");
  }
  pie.style.background=stops.length?"conic-gradient("+stops.join(",")+")":"#e6edf7";
  if(!rows.length)line(legend,"small","No matching scans");
}
const tlPaths={
  view:"M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  download:"M12 3V15M7 10L12 15L17 10M4 15V20H20V15",
  trash:"M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17",
  up:"M3 10H7V21H3ZM7 10L12 3Q15 3 13 9H20Q22 9 19 20H7Z"
};
function actionButton(parent,title,icon){
  const b=line(parent,"button","");
  b.title=title;
  b.setAttribute("aria-label",title);
  b.className=icon;
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+tlPaths[icon==='down'?'up':icon]+'"/></svg>';
  return b;
}
