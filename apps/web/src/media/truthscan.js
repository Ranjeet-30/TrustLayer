// Only files explicitly started on the upload screen can be submitted.
const analysisFiles=new WeakMap();
function stageAnalysis(file){
  const panel=$("autoStart");
  panel.hidden=false;
  $("inputNote").textContent="";
  $("videoOptions").open=false;
  const video=file.type.startsWith("video/")&&!$("videoOptions").hidden;
  $("fastVideo").dataset.large=file.size>15000000?"yes":"no";
  if(!$("fastVideo").dataset.manual)$("fastVideo").checked=video&&!$("fastLabel").hidden&&!$("fastVideo").disabled&&file.size>15000000;
  $("runAnalysis").onclick=()=>{
    if(panel.hidden)return;
    if(document.querySelector('meta[name="tl-online"]')){
      const mode=video?$("reviewMode").value:"generic";
      analysisFiles.set(file,{mode,frameFallback:video&&$("frameFallback").checked,fast:video&&mode==="generic"&&!$("fastLabel").hidden&&$("fastVideo").checked});
    }
    clearStaged();
    scan(file);
  };
  $("runAnalysis").focus();
}
function clearStaged(){
  $("autoStart").hidden=true;
  $("runAnalysis").onclick=null;

}
async function completeAnalysis(r,token,file,id,frameOnly=false){
  if(!file||!analysisFiles.has(file)||active!==token)return;
  const options=analysisFiles.get(file);
  const {mode,fast}=frameOnly?{mode:"generic",fast:false}:options;
  analysisFiles.delete(file);
  if(frameOnly)file=options.still;
  const url=apiBase+"/truthscan/"+id;
  async function request(endpoint,options){
    const res=await fetch(endpoint,{...options,signal:AbortSignal.timeout(options.method==="POST"?540000:45000)});
    const data=await res.json().catch(()=>({}));
    if(!res.ok){
      if(res.status===403 && r.kind==="pdf")throw Error(data.detail||"PDF access denied");
      throw Error(typeof data.detail==="string"?data.detail:"Online check unavailable");
    }
    return data;
  }
  try{
    processing(true);
    statusLine.textContent="TrustLayer checks finished. Checking with TruthScan…";
    const mime=file.type||(/\.pdf$/i.test(file.name)?"application/pdf":"");
    let data=await request(url+"?mode="+mode+"&fast="+fast,{method:"POST",headers:{"Content-Type":mime,"X-TruthScan-Consent":"original"},body:file});
    const start=Date.now();
    while(data.status==="pending"&&Date.now()-start<480000){
      if(active!==token)return;
      statusLine.textContent="Analyzing… "+Math.floor((Date.now()-start)/1000)+" s";
      await new Promise(resolve=>setTimeout(resolve,2100));
      if(active!==token)return;
      data=await request(url,{method:"GET"});
    }
    if(data.status==="unavailable")throw Error(data.detail||"No video verdict returned.");
    if(frameOnly&&data.frameReview){
      r.frameReview=data.frameReview;
      if(researchArchive && !data.saved)r.onlineNote="Research archive update unavailable.";
      return;
    }
    if(!data.truthscan)throw Error("TruthScan timed out. Check your account before resubmitting");
    delete r.onlineNote;
    r.truthscan=data.truthscan;
    if(researchArchive && !data.saved)r.onlineNote="Research archive update unavailable.";
  }catch(e){
    r.onlineNote="Local analysis only · "+e.message;
  }
}
function truthLines(t){
  const lines=[t.label+(Number.isFinite(t.score)?" · "+(t.kind==="image"?"AI score ":"")+t.score.toFixed(1)+"%":"")];
  if(Number.isFinite(t.confidence))lines.push("Verdict confidence · "+t.confidence.toFixed(1)+"%");
  if(t.reason)lines.push(t.reason);
  return lines.concat(t.notes||[]);
}
function truthPanel(r){
  const box=$("truthPanel");
  box.replaceChildren();
  const detector=Number.isFinite(r.detectra)&&r.kind!=="pdf";
  const video=r.kind==="video"||r.frames?.length;
  box.hidden=!video&&!r.truthscan&&!r.onlineNote&&!detector;
  if(!box.hidden)line(box,"strong","Analysis comparison");
  if(video){
    if(r.truthscan)line(box,"p","TruthScan video · "+truthLines(r.truthscan)[0]);
    else if(r.frameReview)line(box,"p","TruthScan image · "+truthLines(r.frameReview)[0]+" on one middle frame. This does not verify motion, face swaps or the whole clip.");
    if(!r.truthscan&&localVerdict(r)==="Inconclusive")line(box,"p","The local models could not establish whether this video is real or manipulated.");
  }
  if(detector){
    line(box,"p","Detectra v3 · "+r.detectra.toFixed(1)+"% generation score"+(r.frames?.length?" on sampled frames":""));
    const training=line(box,"details","");
    line(training,"summary","Detectra v3 training data");
    line(training,"p","Reported training sources include CommunityForensics-Small, WildRF (training split), WikiArt and generated images from DALL·E 3, Midjourney, FLUX and SD 3.5. The model scores your file without searching those datasets.");
  }
  if(r.truthscan){
    if(r.kind==="pdf")line(box,"p","TruthScan PDF verdict · "+r.truthscan.label);
    line(box,"p",comparison(r));
    const details=line(box,"details","");
    line(details,"summary","Evidence and source");
    line(details,"small","TruthScan supplies the final verdict. TrustLayer compares it with independent local checks.");
    for(const item of truthLines(r.truthscan))line(details,"p",item);
  }
  if(r.onlineNote)line(box,"small",r.truthscan || r.frameReview ? r.onlineNote :
    "TrustLayer results only. No full TruthScan verdict is available.");
}
