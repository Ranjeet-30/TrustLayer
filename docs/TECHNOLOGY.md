# TrustLayer | Technology and responsibility map

## Running V12
| Layer | Selected technology | Why and where | Alternative if needed |
|---|---|---|---|
| Interface | HTML, CSS, JavaScript | index.html and src/ui render the existing screens. No bundler. | React for a larger dashboard |
| Local server | Python 3.10+ standard library | scripts/run_v12.py serves a fixed list of files on loopback. No pip packages. | FastAPI with Uvicorn for a real API |
| Input | File API and typed arrays | src/media/validate.js checks common file signatures before decoding. | Server-side validation on future uploads |
| Images | Canvas | score in src/media/preprocess.js draws 224 × 224 pixels. | Pillow |
| Video | Browser video decoder | scan in src/media/scan.js samples up to 20 frames. | FFmpeg for server-side decoding |
| AI | ONNX Runtime Web, WebAssembly, Web Worker | src/media/worker.js reuses a single session. preprocess converts RGBA to planar RGB. softmaxPercent converts 3 logits into scores. | ONNX Runtime Python for protected server inference |
| PDF | PDF.js | src/pdf/documents.js reads text, markup and totals. | A server PDF parser if required |
| Reports | sessionStorage | src/state.js saves the latest reports for this tab. | PostgreSQL for persisted history |
| Preferences | localStorage | Remember language on this browser. | Server profile for multi-device settings |
| Integrity | hashlib SHA-256 | scripts/integrity.py checks the release inventory at launch. | Signed releases for independent verification |

The browser app uses two main third-party processing libraries, ONNX Runtime Web and PDF.js. The model is a pretrained third-party artifact, not a library. Browser APIs handle the rest. No external detection service, SQL database or custom training runs here.

## Future stack only
| Location | Responsibility and choice | Alternative |
|---|---|---|
| apps/web-react | React components with HTML, CSS and JS for dashboard state | Keep existing V12 UI |
| apps/api | Python FastAPI routes, Pydantic validation and Uvicorn application server | Flask |
| apps/api/app/db | SQLAlchemy for database access when persistent reports are added | Direct psycopg queries |
| apps/api/database | PostgreSQL relational schema, local or hosted by Supabase | MongoDB for document-oriented storage |
| packages/detector | Python ONNX Runtime for server-owned predictions | PyTorch inference |
| research/training | PyTorch fine-tuning and evaluation, followed by ONNX export | Keep the pretrained baseline |
| ops | Nginx reverse proxy and optional Docker packaging | Managed hosting |

Only add packages to the component that actually imports them. Keep training dependencies out of the web runtime. A future operational pipeline must recompute scores on the server before trusting them.

## Score walkthrough
File selection → size and header checks → decode → first-stage pixel conversion → worker inference → three class percentages → results. Combined AI adds Artificial and Deepfake. Video averages sampled scores. PDFs return findings only. Keep illustrative website examples separate from live predictions.
