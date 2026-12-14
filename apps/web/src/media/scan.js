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
async function scan(f) {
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
    if (f && (!f.size || f.size > 100000000))
      throw Error("Choose a nonempty file up to 100 MB.");
    if (f && !/^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(f.type))
      throw Error("Choose JPG, PNG, WebP, MP4 or WebM.");
    await validateHeader(f);
    const media = f;
    if (id !== active) return;
    url = URL.createObjectURL(media);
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
      scores = await score(img);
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
      const count = Math.min(20, Math.ceil(v.duration));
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
        const bitmap = await createImageBitmap(v).catch(() => null);
        if (id !== active) {
          bitmap?.close();
          return;
        }
        const output = score(bitmap || v);
        bitmap?.close();
        const s = await output;
        if (id !== active) return;
        processing(true, (i + 1) / count);
        statusLine.textContent =
          "Checked " + (i + 1) + " of " + count + " frames";
        frames.push({ seconds, ai: s[0] + s[1], scores: s });
        s.forEach((x, j) => (scores[j] += x / count));
        show(scores.map((x) => (x * count) / (i + 1)));
      }
    }
    if (id !== active) return;
    const data = {
      deep: deepMode(),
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
    if (apiBase) await submitSummary(data, id);
    if (id !== active) return;
    finish(data, true);
    if (!frames.length) showMaps(img);
    entries = [data, ...entries].slice(0, 10);
    persist();
  } catch (e) {
    failed(e, id);
  }
}
async function camera() {
  view("camera");
  const id = active;
  try {
    let stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false,
    });
    if (id !== active) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    v.srcObject = stream;
    await v.play();
    if (id !== active) return;
    v.hidden = false;
    processing(true);
    statusLine.textContent = "Analyzing camera feed…";
    $("timeline").replaceChildren();
    while (id === active) {
      if (!stream.active) throw Error("Camera stopped.");
      const s = await score(v);
      if (id !== active) return;
      processing(false);
      show(s);
      statusLine.textContent =
        "Live frame · " + new Date().toLocaleTimeString();
      await delay(400);
    }
  } catch (e) {
    failed(
      e.name === "NotAllowedError"
        ? Error(
            "Camera access denied. Allow camera access in your browser or upload a file.",
          )
        : e,
      id,
    );
  }
}
$("save").onclick = () => {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
  );
  a.download = "trust-layer.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
window.addEventListener("pagehide", () => {
  if (!$("work").hidden) view();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && v.srcObject) view();
});
