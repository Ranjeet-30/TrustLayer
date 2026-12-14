function updateBadge() {
  $("badge").textContent = entries.length;
  $("badge").hidden = !entries.length;
}
updateBadge();
function selected() {
  return all("#logs input:checked").map((i) => entries[Number(i.value)]);
}
function refreshSelection() {
  const list = selected();
  $("comparison").replaceChildren();
  const mixed = list.length === 2 && list[0].kind !== list[1].kind;
  $("compare").disabled = list.length !== 2 || mixed;
  if (mixed)
    $("comparison").textContent =
      "Choose two PDF reports or two media reports.";
  all("#logs input").forEach(
    (c) => (c.disabled = list.length >= 2 && !c.checked),
  );
}
function historyList() {
  delete $("clear").dataset.confirm;
  $("clear").textContent = apiBase ? "Clear tab history" : "Clear history";
  $("clear").hidden = !entries.length;
  $("logs").replaceChildren();
  entries.forEach((r, i) => {
    if (!r.name.toLowerCase().includes($("search").value.toLowerCase())) return;
    const row = document.createElement("div"),
      cb = document.createElement("input"),
      open = document.createElement("button"),
      desc = document.createElement("small");
    cb.type = "checkbox";
    cb.value = i;
    cb.setAttribute("aria-label", "Compare " + r.name);
    cb.onchange = refreshSelection;
    open.textContent = r.name;
    desc.textContent =
      new Date(r.date).toLocaleTimeString() +
      " · " +
      (r.kind === "pdf"
        ? r.count + " PDF review notes"
        : "AI score " + r.ai.toFixed(1) + "%");
    open.append(desc);
    open.onclick = () => {
      modal.close();
      selectTool(
        r.kind === "pdf"
          ? "pdf"
          : r.frames.length
            ? "deepfake"
            : r.deep
              ? "deep-image"
              : "image",
      );
      view("scan");
      document.querySelector(".empty").textContent =
        "History excludes the original file.";
      if (r.kind === "pdf") showPDF(r);
      else finish(r);
    };
    row.append(cb, open);
    $("logs").append(row);
  });
  if (!$("logs").children.length)
    $("logs").textContent = entries.length
      ? "No matching reports."
      : "No completed scans in this tab yet.";
  refreshSelection();
}
$("compare").onclick = () => {
  const table = document.createElement("table");
  const pair = selected();
  const pdf = pair[0].kind === "pdf";
  for (const [i, key] of (pdf
    ? ["Report", "Pages", "Review notes", "Totals checked", "Mismatches"]
    : ["Report", "AI score", ...labels]
  ).entries()) {
    const tr = table.insertRow();
    tr.insertCell().textContent = key;
    for (const r of pair)
      tr.insertCell().textContent = pdf
        ? [
            r.name,
            r.pages.length,
            r.count,
            r.pages.filter((p) => p.math).length,
            r.pages.filter((p) => p.math && !p.math.matches).length,
          ][i]
        : i === 0
          ? r.name
          : (i === 1 ? r.ai : r.scores[i - 2]).toFixed(1) + "%";
  }
  $("comparison").replaceChildren(table);
  table.scrollIntoView({ block: "nearest" });
};
$("search").oninput = historyList;
$("clear").onclick = () => {
  if (!$("clear").dataset.confirm) {
    $("clear").dataset.confirm = "yes";
    $("clear").textContent = "Confirm clear";
    return;
  }
  entries = [];
  persist();
  historyList();
};
$("historyBtn").onclick = () => {
  $("search").value = "";
  historyList();
  modal.showModal();
};
$("close").onclick = () => modal.close();
