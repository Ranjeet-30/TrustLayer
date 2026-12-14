$("menu").onclick = () => {
  $("menu").setAttribute(
    "aria-expanded",
    String($("nav").classList.toggle("open")),
  );
};
const field = $("field"),
  ink = field.getContext("2d");
let width,
  height,
  last = 0,
  offset = 0;
function size() {
  const ratio = Math.min(devicePixelRatio, 2);
  width = field.clientWidth;
  height = field.clientHeight;
  field.width = width * ratio;
  field.height = height * ratio;
  ink.setTransform(ratio, 0, 0, ratio, 0, 0);
}
function paint(time) {
  if (!width || !height) return;
  ink.clearRect(0, 0, width, height);
  const t = time * 0.00037;
  for (let j = 0; j < 50; j++) {
    const z = j / 49;
    ink.beginPath();
    for (let x = 0; x <= width + 4; x += 4) {
      let u = x / width;
      let y =
        height *
          (0.53 +
            0.15 * Math.sin(u * 8 + z * 2.8 + t) +
            0.07 * Math.sin(u * 16 - z * 4 + t * 0.6) +
            0.17 * (z - 0.5)) +
        offset * Math.sin(u * 5);
      ink.lineTo(x, y);
    }
    ink.strokeStyle =
      "hsla(" +
      (214 + z * 16) +
      ",85%,60%," +
      (0.09 + 0.36 * (1 - z) ** 3) +
      ")";
    ink.lineWidth = 0.85;
    ink.stroke();
  }
}
function loop(t) {
  if (
    t - last > 42 &&
    !$("waves").hidden &&
    scrollY < 800 &&
    !document.hidden
  ) {
    if (!width) size();
    paint(t);
    last = t;
  }
  if (!reduced.matches) requestAnimationFrame(loop);
}
function restart() {
  size();
  paint(0);
  if (!reduced.matches) requestAnimationFrame(loop);
}
restart();
addEventListener("resize", () => {
  size();
  paint(last);
});
reduced.addEventListener("change", restart);
$("scanner").addEventListener(
  "pointermove",
  (e) => (offset = (e.clientY / innerHeight - 0.5) * 24),
);
function setTool(on) {
  $("scanner").hidden = !on;
  const detail = on && (["pdf", "image"].includes(mode) || deepMode());
  $("pdfMore").hidden = mode !== "pdf";
  $("deepStory").hidden = !deepMode();
  $("insights").hidden = !detail;
  $("imageStory").hidden = mode !== "image";
  $("pdfStory").hidden = mode !== "pdf";
  $("library").hidden = $("guide").hidden = detail;
  document.title = on
    ? $("toolTitle").textContent + " | TrustLayer"
    : "TrustLayer — Media and PDF detection";
  document.dispatchEvent(
    new CustomEvent("toolchange", {
      detail: detail ? (deepMode() ? "deepfake" : mode) : "home",
    }),
  );
  $("industries").hidden =
    $("platform").hidden =
    $("home").hidden =
    $("solutions").hidden =
      on;
  $("waves").hidden = false;
}
function route() {
  let key = location.hash.slice(1) || "home";
  if (key === "scanner") key = "image";
  if (key === "video") key = "deepfake";
  if (Object.hasOwn(modes, key)) {
    selectTool(key);
    view();
    return;
  }
  if (key === "home") {
    stop();
    setTool(false);
    window.scrollTo(0, 0);
  } else if (["industries", "platform", "solutions"].includes(key)) {
    stop();
    setTool(false);
    $(key).scrollIntoView();
  } else if (["library", "guide", "faq", "insights"].includes(key)) {
    if ($(key).hidden) {
      stop();
      setTool(false);
      if (key === "insights") key = "guide";
    }
    $(key).scrollIntoView();
  }
}
function closeNav() {
  $("nav").classList.remove("open");
  $("menu").setAttribute("aria-expanded", "false");
  all("nav details").forEach((d) => (d.open = false));
}
all("nav details").forEach(
  (d) =>
    (d.ontoggle = () => {
      if (d.open)
        all("nav details")
          .filter((x) => x !== d)
          .forEach((x) => (x.open = false));
    }),
);
document.addEventListener("click", (e) => {
  if (e.target.closest("a") || !e.target.closest("header")) closeNav();
  const a = e.target.closest("a");
  if (a?.hash && a.hash === location.hash) route();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeNav();
});
all("[data-deep]").forEach(
  (b) =>
    (b.onclick = () => {
      location.hash = b.dataset.deep;
    }),
);
{
  const menu=document.querySelector(".toolDrop"), trigger=$("scanLink");
  let timer;
  for(const item of [trigger,menu]){
    item.addEventListener("pointerenter",e=>{
      clearTimeout(timer);
      if(e.pointerType==="mouse" && matchMedia("(hover:hover)").matches) menu.open=true;
    });
    item.addEventListener("pointerleave",()=>{
      timer=setTimeout(()=>{if(!menu.matches(":focus-within"))menu.open=false},220);
    });
  }
  trigger.addEventListener("focus",()=>menu.open=true);
  document.addEventListener("keydown",e=>{if(e.key==="Escape")menu.open=false});
}
window.addEventListener("hashchange", route);
route();
