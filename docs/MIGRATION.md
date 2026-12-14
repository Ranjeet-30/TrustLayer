# Future migration from apps/web to React and FastAPI
Keep the working V12 folder intact. Move behavior one feature at a time.

| V12 source | Destination or next step |
|---|---|
| index.html, src/ui/upload.js | Split markup into App.jsx, Analyze.jsx and FileUpload.jsx |
| assets/styles/style.css | apps/web-react/src/styles/global.css |
| assets/images and assets/fonts | apps/web-react/public/images and apps/web-react/public/fonts |
| src/ui/results.js and progress.js | ScoreCard.jsx and FrameTimeline.jsx |
| src/media/scan.js | Split UI progress from server-side dispatch and video sampling |
| src/media/preprocess.js and worker.js | Reimplement preprocessing and inference in packages/detector. Compare against the browser baseline before switching |
| src/pdf/documents.js | Port structural checks to apps/api/app/services/documents.py |
| src/ui/history.js | History.jsx and authenticated or session-scoped history API |
| models/model-00 through model-05 | Keep the six chunks outside Git. Validate the reconstructed model before using it with Python ONNX Runtime |
| examples | Use permitted small fixtures only in tests/fixtures |

The browser worker and JavaScript modules cannot be pasted directly into Python. Do not replace V12 until the new pipeline has passed end-to-end tests.
