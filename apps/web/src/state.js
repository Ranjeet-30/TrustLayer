const $ = (id) => document.getElementById(id),
  v = $("movie"),
  img = $("photo"),
  statusLine = $("status"),
  modal = document.querySelector("dialog");
const canvas = document.createElement("canvas");
canvas.width = canvas.height = 224;
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const labels = ["Artificial", "Deepfake", "Real"],
  delay = (ms) => new Promise((r) => setTimeout(r, ms));
let pdfTask,
  pdfDoc,
  pageIndex = 0,
  drawId = 0,
  worker,
  active = 0,
  url,
  report,
  busy = false,
  entries = [];
try {
  entries = JSON.parse(sessionStorage.trustHistory || "[]");
} catch {}
function persist() {
  updateBadge();
  try {
    sessionStorage.trustHistory = JSON.stringify(entries);
  } catch {}
}
function stop() {
  resetMaps();
  active++;
  drawId++;
  pdfTask?.destroy().catch(() => {});
  pdfTask = pdfDoc = null;
  if (busy) {
    worker?.terminate();
    worker = null;
    busy = false;
  }
  v.srcObject?.getTracks().forEach((t) => t.stop());
  v.srcObject = null;
  v.pause();
  v.removeAttribute("src");
  v.load();
  img.removeAttribute("src");
  if (url) URL.revokeObjectURL(url);
  url = null;
}
function view(mode = "upload") {
  stop();
  setTool(true);
  history.replaceState(null, "", "#" + currentTool());
  $("documentReport").hidden = $("paperView").hidden = $("pager").hidden = true;
  $("paperView").replaceChildren();
  window.scrollTo({ top: 0, behavior: "instant" });
  $("timeline").replaceChildren();
  $("meta").textContent = "";
  $("landing").hidden = mode !== "upload";
  $("work").hidden = mode === "upload";
  $("waves").hidden = mode !== "upload";
  $("bars").replaceChildren();
  $("save").hidden =
    $("print").hidden =
    $("plot").hidden =
    $("result").hidden =
    v.hidden =
    img.hidden =
      true;
  v.controls = false;
  $("reset").textContent = mode === "camera" ? "Stop camera" : "Cancel";
  $("name").textContent = mode === "camera" ? "Live camera" : "";
  statusLine.textContent =
    mode === "camera" ? "Waiting for camera access…" : "";
  document.querySelector(".empty").textContent = "Preparing media…";
  processing(mode !== "upload");
}
