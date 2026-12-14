function score(source) {
  ctx.drawImage(source, 0, 0, 224, 224);
  const pixels = ctx.getImageData(0, 0, 224, 224).data;
  if (apiBase) return predictFrame(pixels);
  return new Promise((resolve, reject) => {
    worker ??= new Worker("src/media/worker.js");
    busy = true;
    worker.onerror = () => {
      busy = false;
      worker.terminate();
      worker = null;
      reject(Error("Detector unavailable. Reload and retry."));
    };
    worker.onmessage = ({ data }) => {
      if (data.status) {
        statusLine.textContent = data.status;
        processing(true, data.fraction);
        return;
      }
      busy = false;
      if (data.error) reject(Error(data.error));
      else resolve(data.scores);
    };
    worker.postMessage(pixels, [pixels.buffer]);
  });
}
