function waitVideo(event) {
  return new Promise((resolve, reject) => {
    const done = (ok) => {
      clearTimeout(timer);
      v["on" + event] = v.onerror = null;
      ok
        ? resolve()
        : reject(
            Error(
              "Video unreadable. Try an MP4 or WebM supported by your browser.",
            ),
          );
    };
    const timer = setTimeout(() => {
      if (v["on" + event] === success) done(false);
      else reject(Error("Canceled"));
    }, 20000);
    const success = () => done(true);
    v["on" + event] = success;
    v.onerror = () => done(false);
  });
}
let pendingScan;
async function scan(f) {
  if (!f) return;
  const key = JSON.stringify([f.name, f.size, f.type, f.lastModified]);
  if (pendingScan?.key === key && pendingScan.id === active) return pendingScan.work;
  const work = analyzeFile(f);
  const pending = {key, work, id:active};
  pendingScan = pending;
  try { return await work; }
  finally { if (pendingScan === pending) pendingScan = null; }
}
async function analyzeFile(f) {
  if (f && (/\.pdf$/i.test(f.name) || f.type === "application/pdf"))
    return inspectPDF(f);
  selectTool(
    f?.type.startsWith("image")
      ? deepMode()
        ? "deep-image"
        : "image"
      : "deepfake",
  );
  view("scan");
  const id = active;
  try {
    $("name").textContent = f.name;
    statusLine.textContent = "Reading media…";
    const sizeError = fileSizeError(f);
    if (sizeError) throw Error(sizeError);
    if (f && !/^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(f.type))
      throw Error("Choose JPG, PNG, WebP, MP4 or WebM.");
    await validateHeader(f);
    const media = f;
    if (id !== active) return;
    url = URL.createObjectURL(media);
    const isImage = f.type.startsWith("image");
    const check = !isImage ? "video" : deepMode() ? "face" : "none";
    const signals = {file:f,face:check==="face",document:check === "document", samples:[], scans:[]};
    let scores,
      frames = [];
    const describe = (w, h) =>
      [
        media.type,
        (media.size / 1000000).toFixed(2) + " MB",
        w + " × " + h,
      ].join("  ·  ");
    if (f?.type.startsWith("image")) {
      img.src = url;
      await img.decode();
      if (id !== active) return;
      if (img.naturalWidth * img.naturalHeight > 32000000)
        throw Error("Choose a photo under 32 megapixels.");
      $("meta").textContent = describe(img.naturalWidth, img.naturalHeight);
      img.hidden = false;
      statusLine.textContent = "Analyzing image…";
      scores = await score(img, signals);
      if (id !== active) return;
      statusLine.textContent = "Measuring visual patterns…";
    } else {
      const ready = waitVideo("canplay");
      v.src = url;
      await ready;
      if (id !== active) return;
      if (!(v.duration > 0 && v.duration <= 600))
        throw Error("Choose a video up to ten minutes long.");
      $("meta").textContent =
        describe(v.videoWidth, v.videoHeight) +
        " · " +
        v.duration.toFixed(2) +
        " s";
      v.hidden = false;
      signals.durationMs=Math.round(v.duration*1000);
      const count = Math.min(analysisFiles.get(f)?.fast?8:20, Math.ceil(v.duration));
      scores = [0, 0, 0];
      for (let i = 0; i < count; i++) {
        const seconds = (v.duration * (i + 0.5)) / count;
        {
          let next = waitVideo("seeked");
          v.currentTime = seconds;
          await next;
          if (id !== active) return;
        }
        processing(true, i / count);
        statusLine.textContent = "Checking frame " + (i + 1) + " of " + count;
        for (let attempt = 0; attempt < 100 && v.readyState < 2; attempt++)
          await delay(40);
        if (id !== active) return;
        if (v.readyState < 2)
          throw Error("No decoded frame. Try another video.");
        const options=analysisFiles.get(f);
        if(options?.frameFallback && i===Math.floor(count/2)){
          try{
            const still=document.createElement("canvas");
            const scale=Math.min(1,1920/Math.max(v.videoWidth,v.videoHeight));
            still.width=Math.round(v.videoWidth*scale);
            still.height=Math.round(v.videoHeight*scale);
            still.getContext("2d").drawImage(v,0,0,still.width,still.height);
            options.still=await new Promise(resolve=>still.toBlob(resolve,"image/jpeg",0.95));
          }catch{options.still=null}
          if(id!==active)return;
        }
        const bitmap = await createImageBitmap(v).catch(() => null);
        if (id !== active) {
          bitmap?.close();
          return;
        }
        const output = score(bitmap || v, signals);
        bitmap?.close();
        const s = await output;
        if (id !== active) return;
        processing(true, (i + 1) / count);
        statusLine.textContent =
          "Checked " + (i + 1) + " of " + count + " frames";
        frames.push({ seconds, ai: s[0] + s[1], scores: s });
        s.forEach((x, j) => (scores[j] += x / count));
      }
    }
    if (id !== active) return;
    const data = {
      deep: deepMode(),
      visual: frames.length ? undefined : visualStats(img),
      details: $("meta").textContent,
      name: $("name").textContent,
      date: new Date().toISOString(),
      model: "prithivMLmods/AI-vs-Deepfake-vs-Real-ONNX int8",
      labels,
      scores,
      ai: scores[0] + scores[1],
      frames,
      notice: "Uncalibrated model scores, not proof of authenticity.",
    };
    if (apiBase) {
      if (check !== "none") data.check = check;
      statusLine.textContent = "Preparing report…";
      await submitSummary(data, id, signals || {});
    }
    if (id !== active) return;
    rememberPreview(data,frames.length?v:img);
    finish(data, true);
    if (!frames.length) showMaps(img);
    rememberScan(data);
  } catch (e) {
    failed(e, id);
  }
}
window.addEventListener("pagehide", () => {
  if (!$("work").hidden) view();
});
