function paintTexture(photo, layer) {
  const w = photo.naturalWidth,
    h = photo.naturalHeight;
  function pixels(image, width, height) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const g = c.getContext("2d");
    g.drawImage(image, 0, 0, width, height);
    return g.getImageData(0, 0, width, height).data;
  }
  const scale = Math.min(1, 960 / Math.max(w, h)),
    xw = Math.max(1, Math.round(w * scale)),
    yh = Math.max(1, Math.round(h * scale));
  const data = pixels(photo, xw, yh),
    gray = new Float32Array(xw * yh);
  for (let i = 0; i < gray.length; i++)
    gray[i] =
      data[4 * i] * 0.3 + data[4 * i + 1] * 0.59 + data[4 * i + 2] * 0.11;
  const block = Math.max(4, Math.round(Math.max(xw, yh) / 35));
  const cols = (layer.width = Math.ceil(xw / block)),
    rows = (layer.height = Math.ceil(yh / block));
  const bins = new Float32Array(cols * rows),
    counts = new Uint32Array(bins.length);
  for (let y = 1; y < yh - 1; y++)
    for (let x = 1; x < xw - 1; x++) {
      const i = y * xw + x,
        k = Math.floor(y / block) * cols + Math.floor(x / block);
      bins[k] += Math.abs(
        4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - xw] - gray[i + xw],
      );
      counts[k]++;
    }
  const avg = bins.map((n, k) => n / (counts[k] || 1)),
    top = Math.max(10, avg.slice().sort()[Math.floor(avg.length * 0.96)]);
  const g = layer.getContext("2d");
  avg.forEach((n, k) => {
    g.fillStyle = "hsla(" + 225 * (1 - Math.min(n / top, 1)) + ",100%,49%,.49)";
    g.fillRect(k % cols, Math.floor(k / cols), 1, 1);
  });
}
const findEl = (id) => document.getElementById(id);
let mapEpoch = 0,
  overlay;
function resetMaps() {
  mapEpoch++;
  overlay?.remove();
  overlay = null;
  findEl("layers").hidden = true;
}
function showMaps(photo) {
  const epoch = mapEpoch,
    w = photo.naturalWidth,
    h = photo.naturalHeight;
  const panel = findEl("layers"),
    info = findEl("mapInfo"),
    picker = findEl("baseline");
  panel.hidden = false;
  const layer = (overlay = document.createElement("canvas"));
  layer.id = "overlay";
  photo.after(layer);
  function choice(key, text) {
    layer.hidden = key === "original";
    for (const b of panel.querySelectorAll("button"))
      b.setAttribute("aria-pressed", b.id === key);
    info.textContent = text;
  }
  findEl("original").onclick = () =>
    choice(
      "original",
      "Select Compare original to locate differences against an aligned copy.",
    );
  findEl("heat").onclick = () => {
    paintTexture(photo, layer);
    choice(
      "heat",
      "Blue shows smooth areas. Red shows strong texture, including printed text and edges. This alone cannot establish an edit.",
    );
  };
  findEl("diff").onclick = () => picker.click();
  picker.onchange = async () => {
    const file = picker.files[0];
    picker.value = "";
    if (!file) return;
    const ref = new Image(),
      src = URL.createObjectURL(file);
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 1e8)
        throw Error();
      ref.src = src;
      await ref.decode();
      if (epoch !== mapEpoch) return;
      if (ref.naturalWidth !== w || ref.naturalHeight !== h)
        return choice(
          "original",
          "Choose an aligned original with the same dimensions, " +
            w +
            " × " +
            h +
            " pixels.",
        );
      layer.width = w;
      layer.height = h;
      const g = layer.getContext("2d", { willReadFrequently: true });
      let changes = 0;
      for (let y = 0; y < h; y += 128) {
        const rows = Math.min(128, h - y);
        function read(pic) {
          g.clearRect(0, y, w, rows);
          g.drawImage(pic, 0, y, w, rows, 0, y, w, rows);
          return g.getImageData(0, y, w, rows);
        }
        const diff = read(photo),
          a = diff.data,
          b = read(ref).data;
        for (let i = 0; i < a.length; i += 4) {
          const d = Math.max(
            Math.abs(a[i] - b[i]),
            Math.abs(a[i + 1] - b[i + 1]),
            Math.abs(a[i + 2] - b[i + 2]),
            Math.abs(a[i + 3] - b[i + 3]),
          );
          if (d > 16) changes++;
          a[i] = 255;
          a[i + 1] = 35;
          a[i + 2] = 0;
          a[i + 3] = d > 16 ? 185 : 0;
        }
        g.putImageData(diff, 0, y);
      }
      choice(
        "diff",
        changes.toLocaleString() +
          " pixels differ by more than 16 of 255 in at least one channel. Red marks differences, including compression or alignment changes.",
      );
    } catch {
      if (epoch === mapEpoch)
        choice(
          "original",
          "Could not compare this file. Try a JPG, PNG or WebP under 100 MB.",
        );
    } finally {
      URL.revokeObjectURL(src);
    }
  };
  findEl("heat").click();
}
