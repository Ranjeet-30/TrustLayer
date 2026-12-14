# TrustLayer | Local FastAPI and V12

**New API mode** — run Setup-API.cmd once online, then Start-API.cmd and open http://127.0.0.1:8013/. See [backend walkthrough](docs/LOCAL-API.md). The older V12 notes below describe Start.cmd only.

# TrustLayer | V12 in the engineering workspace

**Start here:** [Technology map](docs/TECHNOLOGY.md) · [Security checks](docs/security/RELEASE.md) · [Function guide](docs/V12-CODE-MAP.md)

Requires Python 3.10+ and a current desktop browser. No package installation is needed. The launcher checks the asset inventory at startup. Use py tests/test_release.py to run the four release tests.

Open this folder in VS Code. Double-click Start.cmd on Windows or run py scripts/run_v12.py in the terminal. If py is unavailable use python scripts/run_v12.py. Open http://127.0.0.1:8000/ and keep the terminal open. Stop any older server on that port first. No npm install, external API key or database is required.

## Working application
- [Code walkthrough](docs/V12-CODE-MAP.md) explains functions in order. Use Ctrl+P to open files in VS Code.
- apps/web/index.html loads the interface and scripts. apps/web/src contains the upload, inference, document and display logic.
- apps/web/models holds six parts of one pretrained ONNX model. apps/web/vendor includes the runtime and PDF.js. assets and licenses are bundled.
- Try apps/web/examples/fake_face_swap.jpg, portrait.mp4 and doc1.pdf in their respective tools. Use py scripts/check_v12.py to verify the asset paths and model checksum.
- V12 uses the browser for inference and sessionStorage for temporary reports. It samples up to 20 video frames. PDF inspection reports findings, not a forgery probability. Model scores are estimates. The model is prithivMLmods/AI-vs-Deepfake-vs-Real-ONNX INT8.

## Planned components
The React migration (apps/web-react), FastAPI and PostgreSQL (apps/api), server inference (packages/detector), training (research/training) and deployment (ops) are starter files only. They are not part of the V12 runtime. See [future architecture](docs/ARCHITECTURE.md), [migration](docs/MIGRATION.md) and [access boundaries](docs/security/BOUNDARIES.md). The Docker and Nginx templates target a future build.

## Git and privacy
The launcher serves only apps/web. Never serve the project root. The browser receives the model weights. Do not store secrets, user files or private models inside apps/web. V12 uses local input files without requiring an internet connection. External links and URL imports still need network access.

For a private repository run git init -b main, git add ., py scripts/check_layout.py and git status. Review staged files, especially bundled examples and model licenses, before committing. This ZIP has no Git history or remote. Use only approved media for any public release.
