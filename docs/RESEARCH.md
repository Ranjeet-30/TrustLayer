# TrustLayer · Research build 1

**Use for a supervised academic demonstration.** The sample sizes, false alarms and source restrictions rule out a production fraud decision. Never reject a receipt, identify a person or accuse someone on these scores.

## What runs

Open the existing project in VS Code. Run `.\Start-API.cmd` in PowerShell. Open http://127.0.0.1:8013/api/v1/health. The research field should contain image, video and document versions. Then open http://127.0.0.1:8013/ and use Ctrl+F5 after upgrading. Keep the terminal running. Use the existing PostgreSQL settings and database name in apps/api/.env. Both launchers now run FastAPI. The base model lives in packages/detector/models/onnx outside the web root.

1. Open the image detector. Its default remains the pretrained model. Choose **Cropped face** in Additional research check before uploading an already cropped face. Use the **Receipt or document photo** selection for scans. A general photograph of a scene is outside both specialist models. The separate pilot panel uses its own labels and scores. Never add or average them with the general score.
2. Click **Model influence** to mask 16 blocks in turn. The red overlay shows drops in the general model's combined score. Masking can itself introduce artifacts. This does not localize proven edits. The texture map measures edge strength. Compare original requires an aligned reference.
3. Open the video detector. Try apps/web/examples/portrait.mp4. The main deepfake score is one class. The timeline uses generated plus deepfake. Below that, the clip model uses at least two sampled frames. It has no audio or lip-sync model. Clips with short edits can be missed.
4. Open the PDF detector. In research/training/datasets/pilot/receipts try 000-correct.pdf, 001-mismatch.pdf, 003-discount.pdf, 004-hidden.pdf and 005-raster.pdf. These are fictional. The app does arithmetic only on supported unambiguous totals. It checks markup, invisible text mode and metadata. It runs the scan classifier on up to three image-bearing pages without extractable text, rendering an entire page at a time. OCR layers, re-saving or compression are often legitimate. Text-only PDFs receive findings and counts. There is no AI-writing percentage. Receipt photographs have no OCR or transaction verification.
5. Use **Save JSON** and the History badge. To inspect the server summaries in pgAdmin run

~~~sql
SELECT id, created_at, result->>'kind' AS kind,
       result->'pilot' AS media_model, result->'scan_models' AS scan_models,
       result->'discrepancies' AS mismatches
FROM public.trust_reports ORDER BY id DESC LIMIT 10;
~~~

Resized frames and raster previews travel to FastAPI on loopback. POST /reports resolves browser-bound one-use references for the research features. They expire in five minutes. The browser still supplies general scores and PDF rule findings. It stores only summary fields and model versions in JSONB, excluding raw pixels, feature vectors, filenames and PDF text. Anyone with local API access can submit fabricated summaries. The cookie scopes history to a browser and is not account authentication. Keep this service on localhost. No external detection endpoint, credentials or internet is needed for local files. URL imports are separate and contact the remote host.

## Reproduce the work offline

Run `.\Train-Research.cmd` from the project root in the existing virtual environment. It uses the supplied **numerical training set**. It does not redownload media. It writes candidate weights and full metrics to research/training/checkpoints/pilot and then verifies the bundled checkpoints against the test partition. The installer keeps weights and feature data out of Git. Without the separate research pack a fresh checkout runs the general detector only. The API loads the reviewed copies under packages/detector/models/pilot on startup. Reproducing training never overwrites the running weights. The older flat-directory train_head.py experiment is separate. Leave TL_USE_HEAD unset or 0. To disable the three research models set `$env:TL_PILOT = "0"` before starting the API. To re-enable set it to "1" and restart. The shipped models and dataset are for noncommercial research.

| Entry point | What to demonstrate |
|---|---|
| research/training/datasets/pilot/*.jsonl | Label, split, source file, SHA-256, group and numeric features for each example |
| research/training/data/prepare.py | Optional source retrieval by pinned revision, hash verification and raw feature extraction |
| research/training/encode.py | Pillow decoding and PyAV clip sampling for offline preprocessing |
| packages/detector/inference/runtime.py | Existing 224 × 224 ViT ONNX inference on CPU |
| packages/detector/inference/signals.py | Image statistics, document texture and temporal aggregation |
| research/training/fit_pilot.py | Standardization, gradient descent, validation and testing |
| research/training/evaluation/evaluate.py | Independent reload, dataset digest check and confusion matrices |
| packages/detector/inference/pilot.py | Bounded numeric checkpoint reader and softmax inference |
| apps/api/app/research.py | Select the corresponding classifier |
| apps/api/app/main.py | Startup, prediction, reports and history |
| apps/web/src/media/api.js | Send samples to local Python and read model versions |
| apps/web/src/pdf/documents.js | Page checks, invoice math and scan rendering |
| apps/web/src/ui/results.js | Show separate experimental results |
| tests/test_research.py | Refit checks, rejection of mixed splits, malformed inputs and privacy checks |

## Training and results

The frozen backbone is [prithivMLmods AI vs Deepfake vs Real ONNX](https://huggingface.co/prithivMLmods/AI-vs-Deepfake-vs-Real-ONNX). I trained three small regularized logistic classifiers. No ViT weights were fine-tuned. The image model learns from three ONNX outputs, contrast, edges, Laplacian residuals, high-frequency energy, channel spread and neighbouring gradient products. The clip model uses their means, score variation, peak swap score and changes across 8 × 8 brightness grids. The document model uses ten image statistics including ink, paper and block dispersion. The document model does not use ONNX scores.

Only training examples set feature means and scales. Standardized features are clipped to ±5. Training uses 900 full-batch gradient steps per candidate, cross-entropy and an L2 penalty of 0.001, 0.01, 0.1 or 1. Validation log loss chooses the penalty. The test set is used for reporting. The numbers are top-class results on the supplied features. Softmax scores are uncalibrated. Browser resizing and video decoding may differ from offline preprocessing.

| Task | Train | Validation | Test | Correct | Accuracy | Macro F1 |
|---|---:|---:|---:|---:|---:|---:|
| Cropped faces | 1,800 | 450 | 450 | 315 | 70.0% | 0.695 |
| Video clips | 138 | 60 | 52 | 30 | 57.7% | 0.572 |
| Scanned document images | 82 | 20 | 24 | 20 | 83.3% | 0.832 |
| Total | 2,020 | 530 | 526 | | | |

On these same samples the original argmax baseline scored 34.2% for faces and 38.5% for video using mean frame scores. No generalization claim follows. In particular **62/150 real faces and 11/18 real videos were misclassified**. One of twelve original document scans was flagged and three of twelve altered scans were missed. See packages/detector/models/pilot/*.metrics.json for the matrices, per-class metrics and log losses. Rows are truth and columns are predictions. Label order is in each matching model JSON. None of these metrics measures AI authorship of PDFs.

## Provenance and limits

Each JSONL row identifies the file used. The accompanying source revisions are pinned in data/prepare.py. Upstream labels are accepted as supplied. No detector website predictions became ground truth.

* [shravya11 Human Faces](https://huggingface.co/datasets/shravya11/human-faces-dataset) lists CC BY 4.0. Used 900 generated and 741 real examples. Class came from the original top-level path. The exported Parquet folders labelled part_1 and part_2 are not semantic labels. Source file hashes were checked against the original paths.
* [Sowaiba Arshad, DeepGuard Deepfake Dataset](https://huggingface.co/datasets/Sowaiba01/Deepfake) lists MIT. Used 900 InsightFace swaps and 159 matching originals. Swaps came through [34data's mirror](https://huggingface.co/datasets/34data/sowaiba01-deepfake-fake) with image digests checked against the original repository. Donor and target file IDs were kept disjoint across selected pairs. Available original and swap pairs stay in a single partition. Exact file repeats are rejected. Perceptual duplicate filtering was applied to face selection, but identities across collections and overlap with pretraining cannot be excluded. Different source resolutions and compression correlate with labels.
* [safeaipnw Chrono-TriClass-100k](https://huggingface.co/datasets/safeaipnw/Chrono-TriClass-100k) lists CC BY-NC 4.0 with additional upstream conditions. Used 84 generated clips across nine generator folders, 82 face swaps and 84 real clips. Generated and swapped clips follow published splits. Reused source IDs were filtered where available. Real files have independent clip-level splits. No frame split across partitions. Original Kinetics identities across classes could not be fully matched. No unseen-generator benchmark was performed.
* [Kriyam AI TamperFlow](https://huggingface.co/datasets/kriyam-ai/kriyam-tamperflow) lists CC BY-NC 4.0. Used 63 altered and 63 original scans, one compression tier per document, using metadata labels and actual file extensions. This is a small document-image subset. It does not validate PDF semantics, receipt fraud or real camera captures of documents.
* Separately, 120 locally generated fictional PDFs exercise six rule scenarios. They are test fixtures only. All 120 matched the expected math, annotation, invisible text and raster checks in a PDF.js regression run. These tests measure software behavior and never count towards training accuracy.

Use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) conditions as applicable. The modifications consist of subset selection, resizing, numerical feature extraction, grouping and fitting. Retain credits. Respect the upstream restrictions on faces, source videos, tools and documents. Do not publish original data, feature rows, checkpoints or candidate weights publicly without a separate rights review.

## Optional original media and testing

Leave the private data in the ignored datasets directory. The kit includes all rows used for fitting and evaluation, plus the 120 PDF fixtures. Raw media are separate. If permitted, with internet, from the repository root run

~~~powershell
.\.venv\Scripts\python.exe -m research.training.data.prepare image --limit 1
~~~

Use image, video or document. Remove the limit to fetch all selected files of that type. Unavailable records fail explicitly. To recompute features, install research/training/requirements.txt in the same environment and append --recompute. Recomputed JSONL files are written separately under datasets/recomputed. Regenerate the fictional receipts with python -m research.training.receipts. The optional PDF regression test uses Node 24 and @napi-rs/canvas in a developer environment. Run node tests/check_receipts.mjs. The API does not require Node. Run python -m unittest discover -s tests with httpx and Pillow installed.
