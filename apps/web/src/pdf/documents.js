import * as pdfjs from "../../vendor/pdf/pdf.min.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "../../vendor/pdf/pdf.worker.min.mjs",
  import.meta.url,
).href;

function checkMath(items) {
  const rows = [];
  for (const t of items) {
    if (!t.str?.trim()) continue;
    const y = t.transform[5],
      x = t.transform[4];
    let row = rows.find((r) => Math.abs(r.y - y) < 3);
    if (!row) {
      row = { y, parts: [] };
      rows.push(row);
    }
    row.parts.push({ x, y, w: t.width, h: t.height, s: t.str.trim() });
  }
  const lines = rows.map((r) =>
    r.parts
      .sort((a, b) => a.x - b.x)
      .map((p) => p.s)
      .join(" "),
  );
  const amounts = {};
  let region, currency;
  for (const [idx, l] of lines.entries()) {
    const m = l.match(
      /^(sub\s*total|tax|(?:grand\s*)?total)\s*:?\s*(\$|₹|INR|Rs\.?)\s*(\d{1,3}(?:,\d{3})*|\d+|\d{1,2}(?:,\d{2})+,\d{3})\.(\d\d)$/i,
    );
    if (!m) continue;
    const unit = m[2] === "$" ? "$" : "₹";
    if (currency && currency !== unit) return null;
    currency = unit;
    const key = m[1].toLowerCase().replace(/grand|\s/g, "");
    if (key === "total") {
      const a = rows[idx].parts;
      region = [
        Math.min(...a.map((p) => p.x)) - 3,
        Math.min(...a.map((p) => p.y - p.h * 0.3)) - 2,
        Math.max(...a.map((p) => p.x + p.w)) + 3,
        Math.max(...a.map((p) => p.y + p.h)) + 2,
      ];
    }
    if (key in amounts) return null;
    amounts[key] = Number(m[3].replaceAll(",", "") + m[4]);
  }
  if (
    Object.keys(amounts).length !== 3 ||
    lines.some((l) =>
      /shipping|discount|credit|fee|deposit|adjustment|rounding|surcharge|payment received/i.test(
        l,
      ),
    )
  )
    return null;
  const expected = amounts.subtotal + amounts.tax;
  if (!Number.isSafeInteger(expected) || !Number.isSafeInteger(amounts.total))
    return null;
  const amount = (n) => currency + (n / 100).toFixed(2);
  return {
    region,
    expected: amount(expected),
    shown: amount(amounts.total),
    difference: amount(Math.abs(expected - amounts.total)),
    matches: expected === amounts.total,
  };
}
export async function inspect(file, onProgress, onTask, isCurrent) {
  const root = new URL("../../vendor/pdf/", import.meta.url).href;
  const data = new Uint8Array(await file.arrayBuffer());
  if (!isCurrent()) throw Error("Canceled");
  const task = pdfjs.getDocument({
    data,
    isEvalSupported: false,
    enableXfa: false,
    maxImageSize: 20000000,
    canvasMaxAreaInBytes: 32000000,
    cMapUrl: root + "cmaps/",
    cMapPacked: true,
    standardFontDataUrl: root + "standard_fonts/",
    wasmUrl: root + "wasm/",
  });
  onTask(task);
  const doc = await task.promise;
  if (doc.numPages > 50)
    throw Error(
      "This PDF has more than 50 pages. Split it into smaller files.",
    );
  const { info } = await doc.getMetadata();
  const pages = [],
    notes = [];
  const safe = (v) => String(v || "Unknown").slice(0, 160);
  const meta = {
    author: safe(info.Author),
    creator: safe(info.Creator),
    producer: safe(info.Producer),
    created: safe(info.CreationDate),
    modified: safe(info.ModDate),
    version: safe(info.PDFFormatVersion),
  };
  if (
    meta.created !== "Unknown" &&
    meta.modified !== "Unknown" &&
    meta.created !== meta.modified
  )
    notes.push(
      "Creation and modification dates differ. A routine save can also cause this.",
    );
  if (info.IsAcroFormPresent || info.IsXFAPresent)
    notes.push(
      "Form fields are present. Confirm filled values with the issuer.",
    );
  const ops = pdfjs.OPS,
    paints = new Set([
      ops.paintImageXObject,
      ops.paintInlineImageXObject,
      ops.paintImageMaskXObject,
      ops.paintImageXObjectRepeat,
    ]);
  for (let i = 1; i <= doc.numPages; i++) {
    if (!isCurrent()) throw Error("Canceled");
    onProgress(i, doc.numPages);
    const page = await doc.getPage(i);
    const text = await page.getTextContent();
    const annotations = await page.getAnnotations();
    const operations = await page.getOperatorList({
      annotationMode: pdfjs.AnnotationMode.DISABLE,
    });
    const images = operations.fnArray.filter((op) => paints.has(op)).length;
    const characters = text.items.reduce(
      (s, t) => s + (t.str?.trim().length || 0),
      0,
    );
    const fonts = new Set(text.items.map((t) => t.fontName).filter(Boolean))
      .size;
    const edits = annotations.filter((a) =>
      ["FreeText", "Stamp", "Square", "Redact", "Ink", "Whiteout"].includes(
        a.subtype,
      ),
    ).length;
    const math = checkMath(text.items),
      findings = [];
    if (math && !math.matches)
      findings.push(
        "Total differs by " +
          math.difference +
          ". Subtotal plus tax is " +
          math.expected +
          " but the stated total is " +
          math.shown +
          ". Check for other adjustments.",
      );
    if (operations.fnArray.some((op,j) => op === ops.setTextRenderingMode &&
        operations.argsArray[j]?.[0] === 3))
      findings.push("Invisible text mode is present. OCR can add a legitimate search layer.");
    if (edits)
      findings.push(
        edits + " markup annotation(s) found. Review any content they cover.",
      );
    if (!characters)
      findings.push(
        "No extractable text. Inspect the page visually. OCR was not performed.",
      );
    pages.push({
      markup: annotations
        .filter(
          (a) =>
            a.rect &&
            [
              "FreeText",
              "Stamp",
              "Square",
              "Redact",
              "Ink",
              "Whiteout",
            ].includes(a.subtype),
        )
        .map((a) => a.rect),
      page: i,
      characters,
      images,
      fonts,
      annotations: annotations.length,
      math,
      findings,
    });
    page.cleanup();
  }
  return {
    doc,
    report: {
      kind: "pdf",
      name: file.name,
      date: new Date().toISOString(),
      details:
        "PDF · " +
        (file.size < 1e6
          ? Math.ceil(file.size / 1000) + " KB"
          : (file.size / 1e6).toFixed(2) + " MB") +
        " · " +
        pages.length +
        (pages.length === 1 ? " page" : " pages"),
      meta,
      pages,
      notes,
      count: notes.length + pages.reduce((n, p) => n + p.findings.length, 0),
      notice:
        "Structural review only. No authorship, signature or authenticity determination.",
    },
  };
}
export async function renderPage(doc, num, data) {
  const p = await doc.getPage(num),
    box = p.getViewport({ scale: 1 });
  const viewport = p.getViewport({
    scale: Math.min(1250 / box.width, 1600 / box.height, 3),
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await p.render({
    canvas,
    viewport,
    annotationMode: pdfjs.AnnotationMode.ENABLE,
  }).promise;
  const pen = canvas.getContext("2d");
  for (const rect of [
    ...data.markup,
    ...(data.math && !data.math.matches ? [data.math.region] : []),
  ]) {
    const [x, y, r, b] = viewport.convertToViewportRectangle(rect);
    pen.strokeStyle = "#e83c25";
    pen.fillStyle = "#ff741b33";
    pen.lineWidth = 3;
    pen.fillRect(x, y, r - x, b - y);
    pen.strokeRect(x, y, r - x, b - y);
  }
  return canvas;
}

export async function pagePixels(doc, num) {
  const page = await doc.getPage(num);
  const box = page.getViewport({scale:1});
  const viewport = page.getViewport({scale:Math.min(1200 / box.width, 1200 / box.height)});
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  await page.render({canvas, viewport, annotationMode:pdfjs.AnnotationMode.DISABLE}).promise;
  const reduced = document.createElement("canvas");
  reduced.width = reduced.height = 224;
  const context = reduced.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, 0, 0, 224, 224);
  return context.getImageData(0, 0, 224, 224).data;
}
