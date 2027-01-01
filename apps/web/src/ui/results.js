function show(scores) {
  $("result").hidden = false;
  $("scoreTitle").textContent = "Artificial + Deepfake score";
  const value = scores[0] + scores[1];
  $("score").textContent = value.toFixed(1) + "%";
  $("ring").style.setProperty("--ai", value + "%");
  const build = !$("bars").children.length;
  labels.forEach((label, i) => {
    if (!build) {
      const bar = $("bars").children[i * 2 + 1];
      bar.value = scores[i];
      bar.previousElementSibling.lastChild.textContent =
        scores[i].toFixed(1) + "%";
      return;
    }
    let row = document.createElement("div"),
      bar = document.createElement("progress"),
      val = document.createElement("span");
    row.textContent = label;
    val.textContent = scores[i].toFixed(1) + "%";
    row.append(val);
    bar.max = 100;
    bar.value = scores[i];
    bar.setAttribute("aria-label", label);
    $("bars").append(row, bar);
  });
}
function finish(data, seek = false) {
  processing(false);
  report = data;
  truthPanel(data);
  show(data.scores);
  const primary=generationOnly(data)||!!data.truthscan;
  $("bars").style.display=primary?"none":"";
  if(!primary&&data.frames.length){
    $("scoreTitle").textContent="Highest local class";
    $("score").textContent=primaryScore(data).toFixed(1)+"%";
    $("ring").style.setProperty("--ai",primaryScore(data)+"%");
  }
  if(primary){
    $("scoreTitle").textContent=data.truthscan?"Analysis score":"AI generation score";
    $("score").textContent=primaryScore(data).toFixed(1)+"%";
    $("ring").style.setProperty("--ai",primaryScore(data)+"%");
  }
  $("name").textContent = data.name;
  $("print").hidden=false;
  $("meta").textContent = data.details || "";
  v.controls = seek && data.frames.length > 0;
  $("reset").textContent = "New scan";
  statusLine.textContent = data.frames.length
    ? "Local comparison based on " +
      data.frames.length +
      " frames" +
      (seek ? " · Select a timestamp to preview." : "")
    : "Image analysis complete";
  $("timeline").replaceChildren();
  drawPlot(data.frames);
  showResearch(data);
  const evidence = $("scanEvidence");
  evidence.replaceChildren();
  scanSummary(data);
  explainScan(data, evidence);
  const quick=$("quickRead");
  quick.replaceChildren();

  if(data.frames.length){
    if(data.truthscan)tlMetric(quick,"TruthScan video","Completed");
    else tlMetric(quick,"Analysis method",data.frameReview?"Local + frame":"Local only");
    if(Number.isFinite(data.detectra))tlMetric(quick,"Detectra v3 · generation",data.detectra.toFixed(1)+"%");
  }else if(data.visual){
    tlMetric(quick,"Brightness",data.visual.brightness.toFixed(1)+" / 255");
    tlMetric(quick,"Contrast",data.visual.contrast.toFixed(1));
  }
  $("frameInfo").hidden=true;
  $("tlExplain").open=false;
  $("tlExplain").hidden=false;
  for (const frame of data.frames) {
    const b = document.createElement("button");
    b.textContent =
      frame.seconds.toFixed(2) + "s · " + frame.ai.toFixed(1) + "%";
    b.disabled = !seek;
    b.onclick = () => {
      v.pause();
      v.currentTime = frame.seconds;
      $("frameInfo").hidden=false;
      $("frameInfo").textContent =
        frame.seconds.toFixed(2) +
        "s · Deepfake " +
        frame.scores[1].toFixed(1) +
        "% · Combined AI " +
        frame.ai.toFixed(1) +
        "%";
      for (let el of b.parentNode.children)
        el.classList.toggle("selected", el === b);
    };
    $("timeline").append(b);
  }
}
function failed(e, id) {
  if (id !== active) return;
  $("scanStrip").hidden = true;
  processing(false);
  stop();
  document.querySelector(".empty").textContent = "Preview unavailable";
  $("result").hidden = true;
  v.hidden = img.hidden = true;
  $("reset").textContent = "Try again";
  statusLine.textContent = e.message || "Could not process this media.";
}

function showDocumentScore(box, result) {
  line(box, "b", "Document alteration score · " + result.scores.altered.toFixed(1) + "%");
  line(box, "small", "Experimental scan classifier · " + result.version +
    ". Resizing and compression can change this score. It cannot verify a transaction or identify AI authorship.");
}

function showResearch(data) {
  const box = $("pilotPanel");
  box.replaceChildren();
  box.hidden = !data.check;
  if (box.hidden) return;
  box.open=false;
  line(box,"summary","Secondary classifier");
  if (data.scanModels?.length) return showDocumentScore(box, data.scanModels[0]);
  if (!data.pilot) {
    line(box, "small", data.frames.length === 1 ? "Clip classifier requires at least two samples."
      : "Additional model unavailable. Check API status.");
    return;
  }
  line(box, "b", data.frames.length ? "Experimental clip classifier" : "Experimental face classifier");
  for (const [k,label] of [["generated","Generated"],["face_swap","Face swap"],["real","Real"]]) {
    const row = line(box,"div",label);
    line(row,"strong",data.pilot.scores[k].toFixed(1) + "%");
  }
  line(box, "small", data.pilot.version + " · " + (data.frames.length ?
    "Combines sampled-frame scores and brightness changes. Frequent false alarms on real videos." :
    "Use only on cropped faces. Source and resizing can distort scores, even near 100%.") +
    " Separate from the general model above.");
}

function tlMetric(parent, title, value) {
  const card = line(parent, "div", "");
  line(card, "small", title);
  line(card, "strong", value);
  return card;
}
function scanPending(pdf) {
  const strip = $("scanStrip");
  strip.replaceChildren();
  for (const label of pdf ? ["Identification · Analyzing PDF…"] :
    ["Top class score","Classification","Analysis"]) {
    const card = tlMetric(strip, label, "");
    line(card,"progress","").setAttribute("aria-label","Analyzing " + label);
  }
}
function scanSummary(r) {
  const strip = $("scanStrip");
  strip.replaceChildren();
  strip.hidden = false;
  strip.dataset.tone=tlTone(scoreBand(r));
  if (r.kind === "pdf") {
    tlMetric(strip,"Identification",verdict(r));
    return;
  }
  if(!r.truthscan&&r.frames?.length&&verdict(r)==="Inconclusive"){
    tlMetric(strip,"Classification","Inconclusive");
    tlMetric(strip,"Full video check","Local only");
    tlMetric(strip,"Frames sampled",r.frames.length);
    return;
  }
  const primary=generationOnly(r), value=primaryScore(r);
  const card = tlMetric(strip,r.truthscan?(r.truthscan.mode==="faceswap"?"Face swap score":"AI score"):primary?"AI generation score":"Top class score",value.toFixed(1)+"%");
  const track = line(card,"div","");
  track.className = "tlTrack";
  const bar = line(track,"i","");
  bar.style.background = tlPalette[scoreBand(r)];
  bar.style.width = Math.max(0,Math.min(100,value))+"%";
  tlMetric(strip,"Classification",verdict(r));
  if(r.truthscan)return tlMetric(strip,"Analysis method","Hybrid");
  if(primary)return tlMetric(strip,"Detector","Detectra v3");
  tlMetric(strip,r.frames.length?"Frames sampled":"Highest individual class",r.frames.length || labels[r.scores.indexOf(Math.max(...r.scores))]);
}
// Descriptive measurements only. Never add these to the classifier score.
function visualStats(source) {
  const c = document.createElement("canvas");
  c.width = c.height = 224;
  const pen = c.getContext("2d");
  pen.drawImage(source,0,0,224,224);
  const pixels = pen.getImageData(0,0,224,224).data;
  let sum=0, square=0, gradient=0, clipped=0;
  const n=224*224, gray=new Float32Array(n);
  for(let i=0;i<n;i++){
    const k=i*4, y=.2126*pixels[k]+.7152*pixels[k+1]+.0722*pixels[k+2];
    gray[i]=y;
    sum+=y;
    square+=y*y;
    if(y<=5 || y>=250) clipped++;
    if(i%224) gradient+=Math.abs(y-gray[i-1]);
    if(i>=224) gradient+=Math.abs(y-gray[i-224]);
  }
  return {brightness:sum/n, contrast:Math.sqrt(Math.max(0,square/n-(sum/n)**2)),
    edges:gradient/(2*224*223), extremes:100*clipped/n};
}
function explainScan(r, box) {
  const video = r.frames.length>0;
  line(box,"h3",video?"Local video analysis":"Local image analysis");
  line(box,"h4","How to read the result");
  if(generationOnly(r)){
    line(box,"p","Detectra scored the central crop "+r.detectra.toFixed(1)+"% for generation. Below 20% suggests a photograph, 80% or higher suggests synthetic content. The middle range is inconclusive. These provisional bands cannot rule out editing or face swaps.");
    line(box,"h4","Secondary classifier · diagnostic only");
    line(box,"p",labels.map((label,i)=>label+" "+r.scores[i].toFixed(1)+"%").join(" · "));
    return;
  }
  if(Number.isFinite(r.detectra))line(box,"p","Detectra v3 generation score "+r.detectra.toFixed(1)+"%. Real requires both models to favor real. Synthetic requires both to favor generation above 50%. A possible face swap alone needs separate review. These scores are uncalibrated.");
  else line(box,"small","Single classifier decision · no generation cross-check.");
  line(box,"p","The artificial and deepfake scores combine to "+r.ai.toFixed(1)+
    "% versus "+r.scores[2].toFixed(1)+"% real. "+(video?"These are averages across sampled frames. ":"")+
    "A single class must exceed 50% to give a label. Otherwise the result is inconclusive. The combined score alone does not determine authenticity.");
  if(r.frame_sha256?.length)line(box,"small","Analyzed pixels · SHA-256 "+r.frame_sha256[0].slice(0,16)+"… (first sample)");
  if(r.base_scores)line(box,"p","Experimental cropped-face classifier. The base ONNX scores before the trained face classifier were "+r.base_scores.map(v=>v.toFixed(1)+"%").join(" / ")+". Use only on tightly cropped portraits.");
  line(box,"h4","Key indicators");
  const top=r.scores.indexOf(Math.max(...r.scores));
  line(box,"p","Strongest individual class · "+labels[top]+" "+r.scores[top].toFixed(1)+"%");
  if(video){
    const ranked=[...r.frames].sort((a,b)=>a.ai-b.ai);
    for(const [label,f] of [["Peak",ranked.at(-1)],["Lowest",ranked[0]]])
      line(box,"p",label+" combined class score · "+f.ai.toFixed(1)+"% at "+f.seconds.toFixed(2)+" s");
    line(box,"p",ranked.filter(f=>f.ai>=80).length+" of "+ranked.length+
      " samples reached 80%. Brief edits between samples can be missed. Audio was not checked.");
  } else if(r.visual){
    const m=r.visual;
    line(box,"h4","Visual patterns");
    line(box,"p","Mean brightness · "+m.brightness.toFixed(1)+" / 255");
    line(box,"p","Contrast · "+m.contrast.toFixed(1)+" brightness units (standard deviation)");
    line(box,"p","Texture · "+m.edges.toFixed(1)+" average change between adjacent pixels");
    line(box,"p","Near-black or near-white pixels · "+m.extremes.toFixed(1)+"%");
    line(box,"small","Measured on a 224 × 224 preview. Lighting, resizing and compression affect these values. They do not identify an editing tool.");
  }
  line(box,"small","Uncalibrated model scores · "+r.model);
}
