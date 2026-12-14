importScripts("../../vendor/ort.wasm.min.js");
ort.env.wasm.wasmPaths = new URL("../../vendor/", self.location.href).href;
ort.env.wasm.numThreads = 1;
let modelPromise;
const SIDE = 224;
const AREA = SIDE * SIDE;

// RGBA pixels to planar RGB in the range [-1, 1].
function preprocess(data) {
  if (data.length !== AREA * 4) throw Error("Unexpected image dimensions");
  const tensor = new Float32Array(3 * AREA);
  for (let i = 0; i < AREA; i++) {
    const offset = 4 * i;
    tensor[i] = data[offset] / 127.5 - 1;
    tensor[i + AREA] = data[offset + 1] / 127.5 - 1;
    tensor[i + AREA * 2] = data[offset + 2] / 127.5 - 1;
  }
  return new ort.Tensor("float32", tensor, [1, 3, SIDE, SIDE]);
}

function softmaxPercent(logits) {
  if (logits.length !== 3 || !logits.every(Number.isFinite)) throw Error("Invalid model output");
  const peak = Math.max(...logits);
  const weights = Array.from(logits, value => Math.exp(value - peak));
  const total = weights[0] + weights[1] + weights[2];
  return weights.map(weight => 100 * weight / total);
}

async function load() {
  const bytes = new Uint8Array(87347039);
  let n = 0;
  for (let i = 0; i < 6; i++) {
    let response = await fetch("../../models/model-0" + i);
    if (!response.ok) throw Error("Model unavailable");
    let part = new Uint8Array(await response.arrayBuffer());
    bytes.set(part, n);
    n += part.length;
    postMessage({
      fraction: n / bytes.length,
      status:
        "Loading detector · " + Math.round((n / bytes.length) * 100) + "%",
    });
  }
  if (n !== bytes.length) throw Error("Incomplete model");
  postMessage({ status: "Starting detector…" });
  return ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
}
onmessage = async ({ data }) => {
  try {
    modelPromise ??= load();
    const model = await modelPromise;
    const outputs = await model.run({ pixel_values: preprocess(data) });
    postMessage({ scores: softmaxPercent(outputs[model.outputNames[0]].data) });
  } catch (error) {
    modelPromise = null;
    console.error(error);
    postMessage({ error: "Analysis failed. Verify the application files and retry in a current desktop browser." });
  }
};
