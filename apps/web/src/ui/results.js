function show(scores) {
  $("result").hidden = false;
  $("scoreTitle").textContent = deepMode() ? "Deepfake score" : "AI score";
  const value = deepMode() ? scores[1] : scores[0] + scores[1];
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
  show(data.scores);
  $("name").textContent = data.name;
  $("save").hidden = $("print").hidden = false;
  $("meta").textContent = data.details || "";
  v.controls = seek && data.frames.length > 0;
  $("reset").textContent = "New scan";
  statusLine.textContent = data.frames.length
    ? "Average of " +
      data.frames.length +
      " frames" +
      (seek ? " · Select a timestamp to preview." : "")
    : "Image analysis complete";
  $("timeline").replaceChildren();
  drawPlot(data.frames);
  if (deepMode()) {
    $("frameInfo").hidden = false;
    $("frameInfo").textContent =
      "Combined AI score · " +
      data.ai.toFixed(1) +
      "%" +
      (data.frames.length ? " · The timeline shows the combined score." : "");
  }
  for (const frame of data.frames) {
    const b = document.createElement("button");
    b.textContent =
      frame.seconds.toFixed(2) + "s · " + frame.ai.toFixed(1) + "%";
    b.disabled = !seek;
    b.onclick = () => {
      v.pause();
      v.currentTime = frame.seconds;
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
  processing(false);
  stop();
  document.querySelector(".empty").textContent = "Preview unavailable";
  $("result").hidden = true;
  v.hidden = img.hidden = true;
  $("reset").textContent = "Try again";
  statusLine.textContent = e.message || "Could not process this media.";
}
