async function inspectPDF(file) {
  selectTool("pdf");
  view("scan");
  const id = active;
  $("name").textContent = file.name;
  scanPending(true);
  statusLine.textContent = "Reading PDF…";
  try {
    const sizeError = fileSizeError(file);
    if (sizeError) throw Error(sizeError);
    await validateHeader(file, "application/pdf");
    const reader = await import("./documents.js");
    if (id !== active) return;
    const result = await reader.inspect(
      file,
      (i, n) => {
        if (id === active) {
          statusLine.textContent = "Checking page " + i + " of " + n;
          processing(true, (i - 1) / n);
        }
      },
      (task) => {
        pdfTask = task;
        const token = drawId;
        task.promise.then(async doc => {
          if (doc.numPages > 50 || token !== drawId) return;
          const page = await reader.renderPage(doc, 1, {markup:[]});
          if (id !== active || token !== drawId) return;
          $("paperView").hidden = false;
          $("paperView").replaceChildren(page);
        }).catch(() => {});
      },
      () => active === id,
    );
    if (id !== active) return;
    if (apiBase) {
      const scans = [];
      // No whole-page AI score. Only raster-only pages are candidates for this pilot.
      for (const page of result.report.pages.filter(p => !p.characters && p.images).slice(0,3)) {
        if (id !== active) return;
        statusLine.textContent = "Checking document scan on page " + page.page;
        try {
          const raster = await reader.pagePixels(result.doc, page.page);
          if (id !== active) return;
          const data = await inferPixels(raster, "?scan=true");
          if (data.document) scans.push({page:page.page, ticket:data.document});
        } catch {
          page.findings.push("Experimental scan check unavailable for this page.");
        }
      }
      if (id !== active) return;
      await submitSummary(result.report, id, {scans,file});
    }
    if (id !== active) return;
    result.report.count = result.report.notes.length + result.report.pages.reduce((n,p) => n + p.findings.length, 0);
    pdfDoc = result.doc;
    rememberDocument(result.report,result.doc,reader);
    showPDF(result.report);
    rememberScan(result.report);
  } catch (e) {
    if (id !== active) return;
    console.warn(e);
    const reason =
      e.name === "PasswordException"
        ? "Choose an unlocked PDF."
        : e.name === "InvalidPDFException"
          ? "This PDF is invalid or damaged."
          : e.message;
    failed(Error(reason || "Unable to inspect this PDF."), id);
  }
}
function showPDF(data) {
  processing(false);
  report = data;
  truthPanel(data);
  pageIndex = 0;
  $("name").textContent = data.name;
  $("meta").textContent = data.details;
  statusLine.textContent = (data.truthscan?"TruthScan PDF check completed":"Local PDF checks only")+" · "+data.pages.length+" page(s)";
  $("print").hidden = $("documentReport").hidden = false;
  $("reset").textContent = "New scan";
  const box = $("documentReport");
  box.replaceChildren();
  scanSummary(data);
  const final=line(box,"div",data.truthscan?"TruthScan verdict":"Local screening");
  final.className="tlFinal";
  final.dataset.tone=tlTone(verdict(data));
  line(final,"b",verdict(data)+" · screening estimate");
  const reason=line(box,"section","");
  line(reason,"h4","Local document checks");
  line(reason,"p",localVerdict(data)==="Arithmetic mismatch"?
    "A stated total differs from the extracted subtotal plus tax. Check discounts, fees and the original before concluding that a value was changed.":
    data.count?"The checks found items for manual review. See the affected pages below.":
    "No supported structural anomaly was detected. This does not verify the issuer or rule out prior edits.");
  if(/reportlab|pymupdf|fpdf/i.test(data.meta.producer+" "+data.meta.creator))
    line(reason,"p","PDF creation software · "+data.meta.producer+". Automated PDF creation alone cannot establish AI authorship or tampering.").className="tlInfo";
  const indicators=line(box,"section","");
  line(indicators,"h4","Local page findings");
  const flagged = data.pages.filter(p => p.findings.length).length;
  const reviewPages = data.pages.filter(p => p.findings.length).map(p => p.page);
  if (reviewPages.length) line(indicators,"p","Review pages " + reviewPages.join(", "));
  const checked = data.pages.filter(p => p.math);
  const matching = checked.filter(p => p.math.matches).length;
  line(indicators, "b", flagged + " / " + data.pages.length + " pages with review notes");
  line(indicators, "p", checked.length ? matching + " / " + checked.length +
    " supported invoice totals match" : "No supported invoice totals to verify");
  line(indicators, "small", "These counts measure checks, not AI authorship or fraud. Image-only pages may need OCR.");
  if (data.scanModels?.length)
    line(indicators, "small", "Experimental document check on " + data.scanModels.length +
      " raster page(s), limited to three. Scores are uncalibrated.");
  data.notes.forEach((s) => line(indicators, "p", s));
  const auditPages=line(box,"details","");
  auditPages.name="pdfView";
  auditPages.open=!!data.count;
  line(auditPages,"summary","Page findings ("+data.pages.length+")");
  for (const page of data.pages) {
    const card = document.createElement("div");
    card.className = "pageCard";
    const b = line(
      card,
      "button",
      "Page " + page.page + " of " + data.pages.length,
    );
    b.disabled = !pdfDoc;
    b.onclick = () => {
      displayPage(page.page - 1);
      $("paperView").scrollIntoView({ block: "center" });
    };
    line(
      card,
      "small",
      page.characters +
        " characters · " +
        page.images +
        " image draws · " +
        page.fonts +
        " fonts · " +
        page.annotations +
        " annotations",
    );
    const audit = data.scanModels?.find(s => s.page === page.page);
    if (audit) showDocumentScore(card, audit);
    for (const note of page.findings) line(card, "p", note).className = "flag";
    if (page.math?.matches)
      line(
        card,
        "p",
        "Subtotal plus tax matches the stated total of " +
          page.math.shown +
          ".",
      );
    if (!page.math && page.characters)
      line(
        card,
        "small",
        "No supported USD or INR total found. Arithmetic unchecked.",
      );
    auditPages.append(card);
  }
  line(box, "small", data.notice);
  $("pager").hidden = !pdfDoc || data.pages.length === 1;
  if (pdfDoc) displayPage(0);
}
async function displayPage(i) {
  if (!pdfDoc || i < 0 || i >= report.pages.length) return;
  const token = ++drawId;
  pageIndex = i;
  $("pageLabel").textContent = i + 1 + " / " + report.pages.length;
  $("earlier").disabled = !i;
  $("later").disabled = i === report.pages.length - 1;
  const box = $("paperView");
  box.hidden = false;
  box.textContent = "Rendering…";
  try {
    const reader = await import("./documents.js");
    if (token !== drawId) return;
    const pic = await reader.renderPage(pdfDoc, i + 1, report.pages[i]);
    if (token === drawId) box.replaceChildren(pic);
  } catch {
    if (token === drawId)
      box.textContent = "Preview unavailable. See the page report.";
  }
}
$("earlier").onclick = () => displayPage(pageIndex - 1);
$("later").onclick = () => displayPage(pageIndex + 1);

// Previews belong only to the in-memory report. Never put file pixels in storage.
const reportPreviews = new WeakMap();
function smallPreview(source) {
  const w=source.videoWidth||source.naturalWidth||source.width;
  const h=source.videoHeight||source.naturalHeight||source.height;
  if(!w||!h)return null;
  const scale=Math.min(1,1300/w,900/h), c=document.createElement("canvas");
  c.width=Math.max(1,Math.round(w*scale));
  c.height=Math.max(1,Math.round(h*scale));
  c.getContext("2d").drawImage(source,0,0,c.width,c.height);
  return c;
}
function rememberPreview(r,source){
  try{reportPreviews.set(r,smallPreview(source))}catch{}
}
function rememberDocument(r,doc,reader){
  reportPreviews.set(r,reader.renderPage(doc,1,{markup:[]}).then(smallPreview).catch(()=>null));
}
async function downloadAnalysis(r,button){
  if(!r||button.disabled)return;
  button.disabled=true;
  try{
    if(document.fonts)await document.fonts.ready;
    const blob=await buildReport(r,await reportPreviews.get(r));
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download="TrustLayer-"+mediaType(r)+"-"+(r.recordId||Date.parse(r.date))+".pdf";
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }catch(e){
    console.error(e);
    alert("PDF export failed. Reopen the report and try again.");
  }finally{button.disabled=false}
}

// Two A4 canvases preserve the site's typography and multilingual filenames.
// Only encoded JPEG bytes enter the PDF object stream.
function packReport(images){
  const parts=[],offset=[0],enc=new TextEncoder();
  let size=0;
  function add(value){
    const bytes=typeof value==="string"?enc.encode(value):value;
    parts.push(bytes);size+=bytes.length;
  }
  function object(body,bytes){
    const id=offset.length;offset.push(size);
    add(id+" 0 obj\n"+body);
    if(bytes){add("\nstream\n");add(bytes);add("\nendstream")}
    add("\nendobj\n");
  }
  add("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Count "+images.length+" /Kids ["+images.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>");
  images.forEach(({width,height,bytes},i)=>{
    const id=3+3*i;
    object("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Img "+(id+1)+" 0 R >> >> /Contents "+(id+2)+" 0 R >>");
    object("<< /Type /XObject /Subtype /Image /Width "+width+" /Height "+height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+bytes.length+" >>",bytes);
    const paint=enc.encode("q 595 0 0 842 0 0 cm /Img Do Q");
    object("<< /Length "+paint.length+" >>",paint);
  });
  const xref=size;
  add("xref\n0 "+offset.length+"\n0000000000 65535 f \n");
  for(const pos of offset.slice(1))add(String(pos).padStart(10,"0")+" 00000 n \n");
  add("trailer\n<< /Size "+offset.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");
  return new Blob(parts,{type:"application/pdf"});
}
async function buildReport(r,preview){
  const kind=mediaType(r), pdf=kind==="PDF", video=kind==="Video";
  const pages=Array.isArray(r.pages)?r.pages:[], frames=r.frames||[];
  const n=pages.length||r.pages||0, meta=r.meta||{};
  const result=verdict(r), tone=tlTone(result);
  const [accent,tint]=tone==="red"?["#be263c","#fff0f1"]:tone==="green"?["#00724d","#e7faf1"]:["#8a5300","#fff4db"];
  const blue="#1959dc", ink="#122441", muted="#485f79", pale="#f3f7fc";
  const when=new Date(r.date).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"});
  const id=r.recordId?"#"+r.recordId:"Local · "+when;
  const pct=v=>Number.isFinite(v)?v.toFixed(1)+"%":"—";
  const canvas=document.createElement("canvas");
  canvas.width=1785;canvas.height=2526;
  const g=canvas.getContext("2d");g.scale(3,3);
  function rect(x,y,w,h,color=pale){
    g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,6);g.fill();
  }
  function text(value,x,y,w=507,size=10,bold=false,color=ink,lines=1){
    g.fillStyle=color;g.font=(bold?"600 ":"400 ")+size+"px Poppins, Arial, sans-serif";
    let rest=String(value??"—").replace(/\s+/g," ").trim();
    for(let i=0;i<lines&&rest;i++){
      let end=rest.length;
      if(g.measureText(rest).width>w){
        end=1;
        while(end<rest.length&&g.measureText(rest.slice(0,end+1)).width<w-2)end++;
        const space=rest.lastIndexOf(" ",end);
        if(space>end*.55)end=space;
      }
      let part=rest.slice(0,end);
      if(i===lines-1&&end<rest.length)part=part.slice(0,-2)+"…";
      g.fillText(part,x,y+i*size*1.5,w);
      rest=rest.slice(end).trim();
    }
  }
  const heading=(s,y,x=44)=>text(s,x,y,507,13,true);
  function page(num,title){
    g.fillStyle="white";g.fillRect(0,0,595,842);
    rect(44,32,23,23,blue);text("T",51,49,16,15,true,"white");
    text("TrustLayer",75,49,240,17,true,blue);
    text("REPORT   /   "+id,360,47,190,9,true,muted);
    text(title,44,91,507,21,true);
    text("Analyzed "+when+"   ·   "+(r.stored?"Saved summary":"Analysis report"),44,111,507,10,false,muted);
    rect(44,789,507,1,"#d6e1ef");
    text("TrustLayer    /    "+kind+" detection",44,809,390,9,true,muted);
    text(num+"  /  "+(r.truthscan?3:2),516,809,42,9,true,blue);
  }
  const images=[];
  async function capture(){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.95));
    if(!blob||blob.type!=="image/jpeg")throw Error("JPEG encoding unavailable");
    images.push({width:canvas.width,height:canvas.height,bytes:new Uint8Array(await blob.arrayBuffer())});
  }
  page(1,pdf?"PDF forensic report":kind+" detection report");
  rect(44,129,507,50,tint);
  text(r.truthscan?"TRUSTLAYER   /   HYBRID ANALYSIS":pdf?"DOCUMENT SCREENING":"MODEL CLASSIFICATION",57,149,260,8,true,accent);
  text(result,57,168,300,14,true,accent);
  text(pdf?n+" page(s)":r.truthscan?pct(r.truthscan.score):generationOnly(r)?pct(r.detectra)+" generation":pct(Math.max(...r.scores))+" top class",393,160,145,13,true,accent);
  heading(pdf?"Document preview   /   Page 1":video?"Video preview   /   Sampled frame":"Original image",207);
  rect(44,220,507,250);
  if(preview){
    const k=Math.min(485/preview.width,232/preview.height);
    g.drawImage(preview,(595-preview.width*k)/2,345-preview.height*k/2,preview.width*k,preview.height*k);
  }else{
    rect(235,270,125,45,"#e1ebff");
    text(kind.toUpperCase()+"  /  "+(pdf?n+" pp.":(frames.length||r.samples||1)+" samples"),245,297,105,10,true,blue);
    text("Preview unavailable · Original file was not retained.",119,348,375,11,false,muted);
    text("This export uses the recorded analysis values.",143,371,340,10,false,muted);
  }
  heading(pdf?"Document properties":"File metadata",500);
  rect(44,513,507,243);
  const details=(r.details||"").split(/\s*·\s*/);
  const fields=[["Filename",r.stored&&!r.filename?"Not retained":r.name],["File type",pdf?"application/pdf":details[0]||kind],["File size",details[1]||"Not retained"]];
  if(pdf)fields.push(["PDF version",meta.version],["Producer",meta.producer],["Creator",meta.creator]);
  else fields.push(["Dimensions",details[2]],video?["Duration",details[3]]:["Model",r.model],["Samples",frames.length||r.samples||1]);
  fields.push(["Analyzed on",when]);
  fields.forEach(([key,val],i)=>{
    const y=535+i*30+(i?14:0);
    text(key,58,y,110,9,true,muted);text(val,173,y,361,9.5,false,ink,i?2:3);
  });
  await capture();
  page(2,pdf?"Local structural checks":video?"Local video analysis":"Local image analysis");
  if(pdf){
    const findings=[...(r.notes||[]),...pages.flatMap(p=>p.findings.map(s=>"Page "+p.page+" · "+s))];
    const checked=pages.filter(p=>p.math);
    const mismatches=r.discrepancies??checked.filter(p=>!p.math.matches).length;
    const checks=[
      ["Creation / modification dates",meta.created&&meta.modified&&![meta.created,meta.modified].includes("Unknown")?(meta.created===meta.modified?"Match":"Differ"):"Unavailable"],
      ["Text extraction",pages.length?pages.filter(p=>p.characters).length+" of "+n+" pages":null],
      ["Invisible text mode",pages.length?pages.filter(p=>p.findings.some(f=>f.includes("Invisible text"))).length+" pages":null],
      ["Markup annotations",pages.length?pages.reduce((a,p)=>a+(p.markup?.length||0),0):null],
      ["Pages with review notes",r.flagged_pages??pages.filter(p=>p.findings.length).length],
      ["Supported invoice totals",r.checked??checked.length],
      ["Arithmetic mismatches",mismatches]
    ];
    checks.forEach(([key,val],i)=>{
      const y=134+i*41;rect(44,y,507,35);text(key,57,y+22,300,10,true);
      text(val??"Unavailable",386,y+22,149,10,true,blue);
    });
    heading("Forensic summary",448);
    rect(44,461,507,79,tint);
    text(mismatches?"The extracted arithmetic differs from the stated total. Check discounts, fees and the source invoice before inferring tampering.":r.count?"Review notes require manual inspection. Routine edits and scans can also produce these signals.":"The supported checks raised no review notes. This does not verify the issuer, signatures or AI authorship.",57,484,477,10,false,accent,4);
    heading("Key indicators   /   "+r.count+" review notes",568);
    if(!findings.length)text(r.count?"Individual notes were not retained in this summary.":"No additional findings recorded.",44,596,507,10,false,muted);
    findings.slice(0,4).forEach((s,i)=>text("• "+s,44,594+i*31,507,9,false,ink,2));
    if(findings.length>4)text("Showing 4 of "+findings.length+" notes. See the full page findings in TrustLayer.",44,718,507,9,true,blue);
  }else{
    heading(generationOnly(r)?"Secondary classifier (diagnostic only)":"Analysis results",147);
    labels.forEach((label,i)=>{
      const y=164+i*42;
      text(label,44,y+12,125,10,true);
      rect(168,y+3,305,9,"#e2eafa");
      const w=305*Math.min(1,Math.max(0,r.scores[i]/100));
      if(w)rect(168,y+3,w,9,[blue,"#7955ca","#11946e"][i]);
      text(pct(r.scores[i]),490,y+12,61,10,true);
    });
    heading("Detailed reasoning",316);
    rect(44,329,507,90);
    text((generationOnly(r)?"Detectra generation score "+pct(r.detectra)+". Below 20% suggests photographic origin, 80% or more suggests generation. Edits and swaps remain possible. ":Number.isFinite(r.detectra)?"Detectra generation score "+pct(r.detectra)+". Both models must agree on generation or real above 50%. ":"Single classifier. A single class must exceed 50%. ")+"Local result: "+localVerdict(r)+". "+(video?"Scores are averaged over sampled frames. Brief edits between samples may be missed. Audio was not checked.":"The classifier cannot identify a specific generator or prove where an edit occurred."),57,352,476,10,false,ink,4);
    heading(video?"Local frames · Artificial + Deepfake":"Key indicators",450);
    if(video&&frames.length){
      rect(44,465,507,138);
      frames.forEach((f,i)=>{
        const step=475/frames.length,h=Math.max(1,f.ai);
        rect(60+i*step,580-h,Math.max(2,step-4),h,f.ai>=50?blue:"#15966f");
      });
      const peak=frames.reduce((a,b)=>a.ai>b.ai?a:b);
      text(frames.length+" samples   ·   Peak "+pct(peak.ai)+" at "+peak.seconds.toFixed(2)+" s",44,628,507,11,true);
      text("First sample "+frames[0].seconds.toFixed(2)+" s   /   Last sample "+frames.at(-1).seconds.toFixed(2)+" s",44,650,507,10,false,muted);
    }else if(!video&&r.visual){
      const m=r.visual;
      [["Mean brightness",m.brightness.toFixed(1)+" / 255"],["Contrast",m.contrast.toFixed(1)],["Adjacent pixel change",m.edges.toFixed(1)],["Near-black or white",pct(m.extremes)]].forEach(([k,val],i)=>{
        const x=44+i%2*257,y=466+Math.floor(i/2)*64;rect(x,y,249,57);
        text(k,x+12,y+20,220,9,true,muted);text(val,x+12,y+43,220,13,true,blue);
      });
      text("Measured on a 224 × 224 preview. Lighting and compression affect these values.",44,614,507,10,false,muted,2);
    }else text("Detailed measurements were not retained in this summary.",44,484,507,10,false,muted);
    if(video)text(r.frameReview?"TruthScan image only · "+truthLines(r.frameReview)[0]+" on one frame. No full video result.":r.truthscan?"TruthScan video analysis completed.":"Local video analysis only.",44,670,507,9,true,muted);
    text("Model   /   "+(r.model||"Not retained"),44,689,507,9,true,blue,2);
  }
  if(!pdf&&Number.isFinite(r.detectra))text("Detectra v3 training sources include CommunityForensics-Small, WildRF (train) and WikiArt.",44,720,507,9,false,muted);
  rect(44,733,507,43);
  text(pdf?"Screening only. Compare the original against a trusted issuer copy before making a decision.":"Scores are model estimates, not calibrated probabilities or proof of authenticity. Review the original before making a decision.",56,750,480,9,false,muted,2);
  await capture();
  if(r.truthscan){
    page(3,"Analysis comparison");
    let y=158;
    for(const item of [comparison(r),...truthLines(r.truthscan)]){
      const rows=Math.min(8,Math.ceil(item.length/76)+1);
      text(item,44,y,507,10,false,ink,rows);
      y+=rows*14+7;
    }
    text("Final verdict from TruthScan. Local checks are shown separately for comparison.",44,757,507,9,false,muted);
    await capture();
  }
  return packReport(images);
}
