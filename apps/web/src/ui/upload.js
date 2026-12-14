const all = (selector) => [...document.querySelectorAll(selector)];
function toggleGroup(buttons, select) {
  for (const button of buttons)
    button.onclick = () => {
      buttons.forEach((b) =>
        b.setAttribute("aria-pressed", String(b === button)),
      );
      select(button);
    };
}
const modes = {
  pdf: [
    "Drop a PDF here",
    "PDF · 25 MB max · Up to 50 pages",
    "Choose PDF",
    "application/pdf,.pdf",
  ],
  image: [
    "Drop an image here",
    "JPG, PNG or WebP · Up to 100 MB",
    "Choose image",
    "image/png,image/jpeg,image/webp",
  ],
  video: [
    "Drop a video here",
    "MP4 or WebM · Up to 100 MB and 10 minutes",
    "Choose video",
    "video/mp4,video/webm",
  ],
  live: [
    "Live camera analysis",
    "Camera permission required · No recording or audio",
    "Start camera",
    "",
  ],
};
modes.deepfake = modes.video;
modes["deep-image"] = modes.image;
let mode = "image";
function deepMode() {
  return mode === "deepfake" || mode === "deep-image";
}
const cloud = document.querySelector(".cloud"),
  cloudPath = cloud.innerHTML;
function currentTool() {
  return mode;
}
function selectTool(key) {
  if (key === "video") key = "deepfake";
  $("deepInput").hidden = !["deepfake", "deep-image"].includes(key);
  $("frameInfo").hidden = true;
  $("batch").hidden = true;
  $("imageTools").hidden = key !== "image";
  $("drop").hidden = false;
  $("file").multiple = false;
  $("inputNote").textContent = "";
  mode = key;
  for (const b of all("[data-mode]"))
    b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  $("toolTitle").textContent = {
    image: "AI Image Detector",
    pdf: "PDF document detector",
    video: "AI Video Detector",
    live: "Live camera analysis",
  }[key];
  $("toolIntro").textContent = {
    image: "Analyze a photo for signs of AI generation and deepfake edits.",
    video: "Compare model scores across up to 20 sampled frames.",
    pdf: "Inspect document structure, markup and simple USD or INR invoice totals. This check cannot certify authenticity.",
    live: "Score camera frames locally without recording video or audio.",
  }[key];
  const m = modes[mode];
  $("prompt").textContent = m[0];
  $("formats").textContent = m[1];
  $("choose").textContent = m[2];
  $("file").accept = m[3];
  if (key === "image") pickInput("one");
  detectorPage(key);
  cloud.innerHTML =
    mode === "live"
      ? '<use href="#i-live"/>'
      : mode === "video"
        ? '<use href="#i-video"/>'
        : mode === "pdf"
          ? '<use href="#i-pdf"/>'
          : cloudPath;
  if (!reduced.matches)
    $("drop").animate(
      [
        { opacity: 0.4, transform: "translateY(4px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 230 },
    );
}
for (const b of all("[data-mode]"))
  b.onclick = () => {
    location.hash = b.dataset.mode;
  };
$("choose").onclick = () => (mode === "live" ? camera() : $("file").click());
$("drop").onclick = (e) => {
  if (e.target !== $("choose") && e.target !== $("file")) $("choose").click();
};
$("file").onchange = (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (files.length) handleFiles(files);
};
window.ondragover = (e) => {
  e.preventDefault();
  if (!$("landing").hidden) $("drop").classList.add("over");
};
window.ondragleave = (e) => {
  if (!e.relatedTarget) $("drop").classList.remove("over");
};
window.ondrop = (e) => {
  e.preventDefault();
  $("drop").classList.remove("over");
  if (!$("landing").hidden && e.dataTransfer.files.length)
    handleFiles([...e.dataTransfer.files]);
};
$("reset").onclick = () => view();
$("print").onclick = () => window.print();
$("privacy").onclick = () => {
  $("local").open = true;
  $("local").scrollIntoView({ block: "center" });
};
const cases = [
  ["receipt", "Expense receipt"],
  ["1", "Damaged delivery"],
  ["2", "Vehicle claim"],
  ["5", "Marketplace listing"],
  ["7", "Purchase receipt"],
];
for (const [key, title] of cases) {
  const btn = document.createElement("button");
  btn.innerHTML =
    '<div><img alt="" src="assets/images/' +
    key +
    '.webp"></div><b>' +
    title +
    "</b><small>Analyze image →</small>";
  btn.onclick = async () => {
    selectTool("image");
    view("scan");
    const id = active;
    $("name").textContent = "Loading photo…";
    try {
      const res = await fetch("assets/images/" + key + ".webp");
      if (!res.ok) throw Error("Image unavailable");
      const blob = await res.blob();
      if (id === active)
        scan(new File([blob], title + ".webp", { type: "image/webp" }));
    } catch (e) {
      failed(e, id);
    }
  };
  $("examples").append(btn);
}

const sampleImages = [
  ["fake_face_swap", "Social media"],
  ["fake_id", "Identity check"],
  ["fake_dating_profile", "Dating profile"],
  ["fake_insurance_scam_2", "Insurance"],
];
const sampleDocs = [
  "Bank statement",
  "Driver record",
  "Public notice",
  "Receipt",
  "Transport agreement",
  "Wage summary",
];
async function scanExample(key, file, title) {
  selectTool(key);
  view("scan");
  const token = active;
  $("name").textContent = "Loading " + title + "…";
  try {
    const res = await fetch("examples/" + file);
    if (!res.ok) throw Error("Example unavailable. Choose a local file.");
    const blob = await res.blob();
    if (token === active)
      await scan(
        new File([blob], title + (key === "pdf" ? ".pdf" : ".jpg"), {
          type: key === "pdf" ? "application/pdf" : "image/jpeg",
        }),
      );
  } catch (e) {
    failed(e, token);
  }
}
function exampleBtn(parent, key, base, title) {
  const b = document.createElement("button"),
    pdf = key === "pdf";
  const pic = document.createElement("img");
  pic.src = "examples/" + base + (pdf ? ".png" : ".jpg");
  pic.alt = "";
  b.append(pic);
  line(b, "span", title);
  b.onclick = () => scanExample(key, base + (pdf ? ".pdf" : ".jpg"), title);
  $(parent).append(b);
}
sampleImages.forEach(([file, title]) =>
  exampleBtn("thumbs", "image", file, title),
);
sampleDocs.forEach((title, i) =>
  exampleBtn("pdfThumbs", "pdf", "doc" + i, title),
);
$("startFile").onclick = () => {
  if (mode === "image") pickInput("one");
  $("choose").click();
};
function detectorPage(key) {
  const pdf = key === "pdf",
    enabled = pdf || key === "image";
  $("scanner").dataset.type = deepMode() ? "image" : key;
  if (deepMode()) {
    const still = key === "deep-image";
    $("pdfCases").hidden = true;
    $("toolTag").textContent = "Deepfake detection";
    $("toolTitle").textContent = "Deepfake detector for videos and images";
    $("toolIntro").textContent =
      "Review a photo or video for signs of synthetic content. Check the deepfake score alongside the other model scores.";
    $("startFile").textContent = still ? "Choose image" : "Choose video";
    $("quickFacts").replaceChildren();
    for (const msg of [
      "Video timestamps and frame scores",
      "Image texture and pixel comparison",
      "Local analysis without audio",
    ])
      line($("quickFacts"), "div", msg);
    for (const b of all("[data-deep]"))
      b.setAttribute("aria-pressed", String(b.dataset.deep === key));
    $("tryDeep").querySelector("video").hidden = still;
    $("tryDeep").querySelector("img").hidden = !still;
    return;
  }
  $("pdfCases").hidden = !pdf;
  if (!enabled) {
    $("toolTag").textContent = "Media forensics";
    return;
  }
  $("toolTag").textContent = pdf ? "Fake PDF detector" : "Image forensics";
  $("toolTitle").textContent = pdf
    ? "Inspect a PDF in one upload"
    : "AI Image Detector";
  $("toolIntro").textContent = pdf
    ? "Review invoices, statements and agreements for mismatched totals, document changes and added markup."
    : "Look for signs of AI generation and deepfake edits in photos. Explore the texture map or compare a second copy to see what changed.";
  $("startFile").textContent = pdf ? "Try it free →" : "Start free analysis →";
  $("choose").textContent = "Upload File";
  $("prompt").textContent = pdf
    ? "or drag and drop your PDF here"
    : "or drag and drop an image here";
  $("quickFacts").replaceChildren();
  for (const detail of pdf
    ? [
        "Page-by-page findings",
        "Invoice checks in USD and INR",
        "No file upload to a server",
      ]
    : [
        "AI and deepfake scores",
        "Texture map and pixel comparison",
        "Single and bulk image analysis",
      ])
    line($("quickFacts"), "div", detail);
  $("flowTitle").textContent = pdf
    ? "From upload to decision"
    : "What the image report shows";
  $("steps").replaceChildren();
  const steps = pdf
    ? [
        [
          "Choose a PDF",
          "Use an unlocked PDF with up to 50 pages. Scanned pages without readable text need a visual check.",
        ],
        [
          "Inspect the highlights",
          "Check marked annotations and compare invoice totals against the subtotal and tax.",
        ],
        [
          "Review the evidence",
          "Open the flagged page and check the source records before sharing a report.",
        ],
      ]
    : [
        [
          "Model scores",
          "See how the model scores artificial, deepfake and real content.",
        ],
        [
          "Texture map",
          "Explore edges and textures. Red areas alone cannot prove manipulation.",
        ],
        [
          "Compare originals",
          "Select a second copy with matching dimensions to highlight pixel differences.",
        ],
      ];
  steps.forEach(([title, copy], i) => {
    const a = document.createElement("article");
    line(a, "small", "0" + (i + 1));
    line(a, "h3", title);
    line(a, "p", copy);
    $("steps").append(a);
  });
}
function pickInput(kind) {
  all("[data-input]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.input === kind)),
  );
  $("urlForm").hidden = kind !== "url";
  $("drop").hidden = kind === "url";
  $("file").multiple = kind === "bulk";
  $("inputNote").textContent = "";
  $("choose").textContent = kind === "bulk" ? "Choose images" : "Upload File";
  $("prompt").textContent =
    kind === "bulk"
      ? "Drop up to 10 images here"
      : "or drag and drop an image here";
  $("sampleCredit").hidden = $("thumbs").hidden = kind !== "one";
  if (kind === "url") $("photoURL").focus();
}
all("[data-input]").forEach(
  (b) => (b.onclick = () => pickInput(b.dataset.input)),
);
async function handleFiles(files) {
  if (
    mode === "pdf" &&
    !files.every((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name))
  ) {
    $("inputNote").textContent = "Please choose a PDF.";
    return;
  }
  if (mode !== "image" || !$("file").multiple || files.length === 1)
    return scan(files[0]);
  if (
    files.length > 10 ||
    files.some(
      (f) =>
        !/^image\/(jpeg|png|webp)$/.test(f.type) || !f.size || f.size > 1e8,
    )
  ) {
    $("inputNote").textContent =
      "Choose up to 10 JPG, PNG or WebP images, each up to 100 MB.";
    return;
  }
  const results = [];
  for (const [i, file] of files.entries()) {
    const pending = scan(file),
      token = active;
    $("batch").hidden = false;
    $("batch").textContent = "Image " + (i + 1) + " / " + files.length;
    await pending;
    if (token !== active) return;
    results.push(file.name + " · " + report.ai.toFixed(1) + "%");
  }
  $("batch").replaceChildren();
  line($("batch"), "b", "Batch AI scores");
  results.forEach((t) => line($("batch"), "small", t));
  const h = line($("batch"), "button", "View history");
  h.onclick = () => $("historyBtn").click();
}
$("urlForm").onsubmit = async (e) => {
  e.preventDefault();
  const token = active,
    field = $("photoURL"),
    submit = e.target.querySelector("button");
  try {
    const u = new URL(field.value);
    if (u.protocol !== "https:" || u.username || u.password) throw Error();
    submit.disabled = true;
    $("inputNote").textContent = "Loading image…";
    const r = await fetch(u, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(18000),
    });
    const type = r.headers.get("content-type")?.split(";")[0];
    if (
      !r.ok ||
      !/^image\/(jpeg|webp|png)$/.test(type) ||
      Number(r.headers.get("content-length")) > 1e8
    )
      throw Error();
    const reader = r.body.getReader(),
      parts = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 1e8) {
        reader.cancel();
        throw Error();
      }
      parts.push(value);
    }
    if (active === token && !$("urlForm").hidden) {
      field.value = "";
      scan(new File(parts, "Linked image", { type }));
    }
  } catch {
    if (token === active)
      $("inputNote").textContent =
        "Could not load this link. Use a direct HTTPS image link or upload the file.";
  } finally {
    submit.disabled = false;
  }
};
const chapters = [
  [
    "Local processing",
    "Your browser reads the file and prepares a 224 × 224 pixel copy for the model. For video, it selects up to 20 evenly spaced frames. Your original file stays unchanged.",
    "Choose a file",
  ],
  [
    "Visual classification",
    "A Vision Transformer evaluates the image as a whole. It assigns scores to three categories — artificial, deepfake and real. The model does not identify a specific generator or locate altered pixels.",
    "Explore cases",
  ],
  [
    "Reading a report",
    "For example, 42% Artificial and 18% Deepfake give an AI score of 60%. That is a model score, not a verified probability. For video, check the individual timestamps as well as the average.",
    "View history",
  ],
];
chapters.push([
  "PDF document checks",
  "Each page is checked for readable text, embedded image operations and selected markup. Simple USD or INR invoice totals are compared where the layout allows. Different PDF save dates are recorded as context, not proof of fraud.",
  "Check a PDF",
]);
const guideButtons = all("[data-guide]"),
  guideRail = document.querySelector(".chapters");
const guidePanels = guideButtons.map((button, index) => {
  const i = Number(button.dataset.guide);
  const [title, copy, action] = chapters[i];
  const panel = document.createElement("div");
  panel.id = "guidePanel" + index;
  panel.className = "guidePanel";
  panel.inert = index !== 0;
  button.setAttribute("aria-controls", panel.id);
  const icon = ["i-image", "i-scan", "i-pdf", "i-clock"][index];
  panel.innerHTML =
    '<h3><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#' +
    icon +
    '"/></svg></h3>';
  panel.firstChild.append(title);
  line(panel, "p", copy);
  const go = line(panel, "button", action);
  go.className = "outline";
  go.onclick = () => {
    if (i === 2) $("historyBtn").click();
    else location.hash = ["image", "library", "", "pdf"][i];
  };
  $("chapter").append(panel);
  return panel;
});
function alignGuide() {
  const current = guideButtons.find(
    (b) => b.getAttribute("aria-pressed") === "true",
  );
  if (!current.offsetHeight) return;
  guideRail.style.setProperty("--stepY", current.offsetTop + "px");
  guideRail.style.setProperty("--stepHeight", current.offsetHeight + "px");
}
const guideObserver = new ResizeObserver(alignGuide);
guideButtons.forEach((b) => guideObserver.observe(b));
alignGuide();
let guideIndex = 0;
toggleGroup(guideButtons, (button) => {
  const next = guideButtons.indexOf(button);
  if (next === guideIndex) return;
  const direction = next > guideIndex ? 1 : -1;
  guidePanels[guideIndex].style.setProperty("--leave", -direction * 10 + "px");
  guidePanels[guideIndex].inert = true;
  guidePanels[next].inert = false;
  guideIndex = next;
  alignGuide();
});
guideButtons.forEach((button, index) =>
  button.addEventListener("keydown", (event) => {
    const target = {
      ArrowDown: (index + 1) % 4,
      ArrowUp: (index + 3) % 4,
      Home: 0,
      End: 3,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    guideButtons[target].focus();
    guideButtons[target].click();
  }),
);
$("creditsBtn").onclick = () => $("credits").showModal();
