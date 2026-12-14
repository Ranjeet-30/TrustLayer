# TrustLayer V12 | Code walkthrough

Press Ctrl+P and enter a filename. Use Ctrl+Shift+O to jump to a function or Ctrl+F to find a statement. Open the links below in Markdown preview.

## Trace one upload
| Step | Open in VS Code | Explain |
|---|---|---|
| 1 | [index.html](../apps/web/index.html) | Find id="file". The file picker accepts a local file. Scripts at the bottom load the application. |
| 2 | [upload.js](../apps/web/src/ui/upload.js) | The change event calls handleFiles. It handles single and batch input and calls scan. |
| 3 | [scan.js](../apps/web/src/media/scan.js) | scan checks file type and size. It decodes an image, samples video frames or dispatches a PDF to inspectPDF. |
| 4 | [preprocess.js](../apps/web/src/media/preprocess.js) | score draws one image or frame on a 224 by 224 canvas and sends pixels to a Web Worker. |
| 5 | [worker.js](../apps/web/src/media/worker.js) | load assembles six local files into one model. onmessage normalizes RGB values to −1 through 1. Find model.run to show the inference call. Softmax converts the three outputs into percentages. |
| 6 | [results.js](../apps/web/src/ui/results.js) | finish and show display the class scores. Combined AI adds Artificial and Deepfake. Deepfake mode displays the second score alone. |
| 7 | [state.js](../apps/web/src/state.js) | persist writes recent reports to sessionStorage in the current browser tab. |
| 8 | [history.js](../apps/web/src/ui/history.js) | historyList displays reports and lets users review and compare them. |

## Video and document branches
- Video uses [scan](../apps/web/src/media/scan.js). Search for Math.min(20. The program samples up to 20 frames, averages class scores, then displays a timeline with [drawPlot](../apps/web/src/ui/progress.js). Short edits can fall between samples.
- PDF uses [inspectPDF](../apps/web/src/pdf/report.js) and [inspect](../apps/web/src/pdf/documents.js). PDF.js reads each page. checkMath compares simple invoice totals. showPDF lists findings. An annotation is a reason to review, not proof of forgery.
- [maps.js](../apps/web/src/ui/maps.js) provides visual aids. The ONNX score comes from worker.js.
- [navigation.js](../apps/web/src/navigation.js) controls page routing. [style.css](../apps/web/assets/styles/style.css) controls appearance.

## Rehearsal
Run py scripts/check_v12.py first. Use the matching tool for each file from apps/web/examples. Try fake_face_swap.jpg, portrait.mp4 and doc1.pdf. Watch the image class scores, the video timeline and the document note. Scores are estimates. A sample prediction does not measure overall model accuracy.

## One-minute explanation
Python serves our HTML, JavaScript and model files over localhost. When I select a photo, JavaScript resizes it and a background worker runs a pretrained ONNX classifier. For video we reuse that classifier on sampled frames. For PDFs we inspect document structure and invoice arithmetic. Results stay in this browser tab.
