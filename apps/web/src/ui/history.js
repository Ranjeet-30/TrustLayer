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
  const t=r.truthscan;
  if(!t)return localVerdict(r);
  if(t.kind==="pdf"){
    const label=String(t.label).trim().toLowerCase();
    if(label==="genuine"||label==="no tampering detected")return "Genuine";
    return label==="tampered"?"Tampered":"Review needed";
  }
  if(t.kind==="image"){
    const labels={"real":"Real","ai generated":"Synthetic","synthetic":"Synthetic","digitally edited":"Digitally Edited","ai edited":"AI Edited"};
    return Object.prototype.hasOwnProperty.call(labels,t.label.toLowerCase())?labels[t.label.toLowerCase()]:"Inconclusive";
  }
  if(t.mode==="faceswap")return t.score>=50?"Face swap likely":"No face swap detected";
  return t.score>=50?"Synthetic":"No AI detected";
}
function primaryScore(r){
  return r.kind==="pdf"?null:r.truthscan?.score??(generationOnly(r)?r.detectra:Math.max(...r.scores));
}
function comparison(r){
  const local=localVerdict(r),primary=verdict(r),t=r.truthscan;
  const note="Local check · "+local+". ";
  if(t.kind==="pdf")return note+"Local structure and arithmetic checks are separate from the provider verdict.";
  if(t.mode==="faceswap"||primary.includes("Edited")||r.base_scores)return note+"These checks address different types of manipulation.";
  if([primary,local].includes("Inconclusive"))return note+"At least one check was inconclusive.";
  const synthetic=s=>["Synthetic","Likely synthetic"].includes(s);
  return note+(synthetic(local)===synthetic(primary)?"Both checks point in the same direction.":"The checks disagree. Verify the original source.");
}
function localVerdict(r) {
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
  truthPanel(r);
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
    line(box,"p",r.samples + " sample(s) · Local combined AI " + r.ai.toFixed(1) + "%");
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

  $("clear").textContent = "Clear history";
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
    line(row,"span",r.kind==="pdf"?"—":primaryScore(r).toFixed(1)+"%");
    line(row,"span",r.truthscan?"Hybrid":r.frameReview?"Local + frame":r.kind==="pdf"?"Local checks":generationOnly(r)?"Detectra v3":"Local model");
    const actions=line(row,"div","");
    actions.className="tlActions";

    actionButton(actions,"View report", "view").onclick=open.onclick;
    const download=actionButton(actions,"Download PDF","download");
    actionButton(actions,"Delete report","trash").onclick=()=>removeHistory(r);
    download.onclick=()=>downloadAnalysis(r,download);
    $("logs").append(row);
  });
  drawHistoryStats(visible);
  const comparable = visible.filter(r=>!r.stored).length >= 2;
  $("matchCount").textContent = visible.length + " of " + records.length + " scans" +
    (comparable ? " · Select two full reports to compare" : "");
  $("compare").hidden = !comparable;
  if (!$("logs").children.length)
    $("logs").textContent = records.length
      ? "No matching reports."
      : "No saved scans yet. Analyze an image, video or PDF to get started.";
  refreshSelection();
}
$("compare").onclick = () => {
  const table = document.createElement("table");
  const pair = selected();
  const pdf = pair[0].kind === "pdf";
  for (const [i, key] of (pdf
    ? ["Report", "Pages", "Review notes", "Totals checked", "Mismatches"]
    : ["Report", "Model score", ...labels]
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
          : (i === 1 ? primaryScore(r) : r.scores[i - 2]).toFixed(1) + "%";
  }
  $("comparison").replaceChildren(table);
  table.scrollIntoView({ block: "nearest" });
};

$("clear").onclick=()=>removeHistory(null);
let deletingHistory=false;
async function removeHistory(r){
  if(deletingHistory || !confirm(r ? "Permanently delete "+r.name+"?" :
    "Clear all saved scan summaries in this browser profile, including hidden results? Downloads and provider records are unaffected.")) return;
  deletingHistory=true;
  try{
    savedScans.remove(r?.scanId);
    syncScans();
    updateBadge();
    stopDisplayingDeletedScan();
    await loadHistory();
    if (savedScans.temporary) $("historyStatus").textContent="Browser storage unavailable. Deletion could not be confirmed on disk.";
  } finally {deletingHistory=false}
}

function loadHistory() {
  syncScans();
  records = [...entries];
  statusText = savedScans.temporary ? "Storage unavailable. New results may disappear on refresh." :
    "Last 10 scan summaries on this browser profile. Anyone using this profile can see them. Download full reports before leaving.";
  if (researchArchive) statusText += " Separate research archiving is enabled. Clearing browser history does not delete that archive.";
  historyList();
}
const filters = ["search","historyType","historyResult","historyDate","historyEnd"];
let searchTimer;
for (const key of filters) $(key).oninput = () => {
  clearTimeout(searchTimer);
  if (key === "search") searchTimer = setTimeout(historyList, 180);
  else historyList();
};
$("resetFilters").onclick = () => {
  for (const key of filters) $(key).value = "";
  historyList();
};
$("recentScans").onclick = () => {
  const start = new Date();
  start.setDate(start.getDate()-29);
  $("historyDate").value = localDay(start);
  $("historyEnd").value = localDay(new Date());
  historyList();
};
$("historyBtn").onclick = () => {
  for (const key of filters) $(key).value = "";
  modal.showModal();
  loadHistory();
};
$("close").onclick = () => modal.close();

const tlPalette={"No AI detected":"#16a34a","Genuine":"#16a34a","Tampered":"#dc2626","AI Edited":"#dc2626","Digitally Edited":"#dc2626","Face swap likely":"#dc2626","No face swap detected":"#16a34a","Likely photographic":"#16a34a","Likely synthetic":"#ef4444",Inconclusive:"#d3960b",Synthetic:"#ef4444",Real:"#22c55e","No issues detected":"#22c55e","Arithmetic mismatch":"#dc2626","Review needed":"#f59e0b"};
function scoreBand(r){return verdict(r)}
function tlTone(name){return ["Genuine","No AI detected","No face swap detected","Real","Likely photographic","No issues detected"].includes(name)?"green":["Review needed","Inconclusive"].includes(name)?"amber":"red"}
function drawHistoryStats(rows){
  const stats=$("tlStats"), legend=$("tlLegend"), pie=$("tlPie");
  stats.replaceChildren(); legend.replaceChildren(); pie.replaceChildren();
  const counts=new Map();
  for(const r of rows) counts.set(scoreBand(r),(counts.get(scoreBand(r))||0)+1);
  const mediaRows=rows.filter(r=>r.kind!=="pdf").length;
  const synthetic=["Synthetic","Likely synthetic","AI Edited","Face swap likely"].reduce((n,k)=>n+(counts.get(k)||0),0);
  const from=$("historyDate").value, to=$("historyEnd").value;
  const range=from || to ? "Filtered" : "Shown";
  $("chartTitle").textContent="Analysis distribution ("+range+")";
  tlMetric(stats,"Total analyses ("+range+")",rows.length);
  tlMetric(stats,"Hybrid reports",rows.filter(r=>r.truthscan).length);
  const card=tlMetric(stats,"AI detection rate ("+range+")",mediaRows?(100*synthetic/mediaRows).toFixed(1)+"%":"—");
  card.title="Synthetic image and video results divided by displayed images and videos.";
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
