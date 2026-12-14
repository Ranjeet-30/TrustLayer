async function inspectPDF(file) {
  selectTool("pdf");
  view("scan");
  const id = active;
  $("name").textContent = file.name;
  statusLine.textContent = "Reading PDF…";
  try {
    if (!file.size || file.size > 25000000)
      throw Error("Choose a nonempty PDF up to 25 MB.");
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
      (task) => (pdfTask = task),
      () => active === id,
    );
    if (id !== active) return;
    if (apiBase) await submitSummary(result.report, id);
    if (id !== active) return;
    pdfDoc = result.doc;
    showPDF(result.report);
    entries = [result.report, ...entries].slice(0, 10);
    persist();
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
  pageIndex = 0;
  $("name").textContent = data.name;
  $("meta").textContent = data.details;
  statusLine.textContent = data.count
    ? data.count + " item" + (data.count === 1 ? "" : "s") + " to review"
    : "No issues flagged by these checks";
  $("print").hidden = $("save").hidden = $("documentReport").hidden = false;
  $("reset").textContent = "New scan";
  const box = $("documentReport");
  box.replaceChildren();
  data.notes.forEach((s) => line(box, "p", s));
  const details = document.createElement("details");
  box.append(details);
  line(details, "summary", "File metadata");
  for (const [k, value] of Object.entries(data.meta))
    line(details, "p", k[0].toUpperCase() + k.slice(1) + " · " + value);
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
    box.append(card);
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
