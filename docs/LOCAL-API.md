See [the research update](RESEARCH.md) for newer score fields and the current workflow.

# Local inference walkthrough

Use Python 3.11 or 3.12 x64 on Windows. From the project root run Setup-API.cmd online once, then Start-API.cmd. Browse to http://127.0.0.1:8013/. Stop with Ctrl+C. Start.cmd still runs browser-only V12 at port 8000. No retraining or external detection provider is involved.

1. apps/web/src/media/scan.js decodes media. It samples up to 20 frames for video.
2. preprocess.js uses Canvas for resizing. api.js sends each 224 × 224 RGBA frame to POST /api/v1/predict in API mode. The original file stays in the browser. API failures are shown rather than replaced with a fabricated prediction.
3. apps/api/app/main.py checks the request and calls packages/detector/inference/runtime.py. Detector.predict normalizes RGB, invokes the bundled pretrained ONNX model on CPU and returns three softmax scores. The session is reused.
4. POST /api/v1/reports calls apps/api/app/schemas/analysis.py to average video scores and add Artificial plus Deepfake. PDF.js runs in the browser and supplies page finding counts. No PDF probability is inferred.
5. GET /api/v1/history shows numeric summaries scoped to a browser cookie. Without configuration, use tab history. The badge links to the API. Clearing tab history does not delete database records. DELETE /api/v1/history removes the cookie's saved summaries. Do so before removing the cookie.

## Optional PostgreSQL
Create an empty database named trustlayer using pgAdmin. Copy apps/api/.env.example to apps/api/.env if needed. Set DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/trustlayer using your database owner credentials with URL-encoded special characters. Restart the server. The first database operation creates the table from apps/api/database/schema.sql. Never commit credentials. A hosted database requires internet.

## Rehearsal
Check /api/v1/health, then inspect Network → predict and reports during a local file scan. Verify the database badge and /api/v1/history. /openapi.json works offline. Swagger /docs may need online assets. For tests run .venv\\Scripts\\python.exe -m unittest discover -s tests -p test_api.py after installing httpx in that environment.

Local use only. The history cookie is not account authentication. Summary requests accept browser-provided evidence and do not certify authenticity. Raw frames are processed in memory. No public deployment, Supabase account or third-party API is configured.
