# TrustLayer

TrustLayer is an academic project in local development. It explores how image classification and PDF checks can help a reviewer decide what to inspect next.

## What the prototype checks

| Input | Current approach | Limitation |
| --- | --- | --- |
| Images | Show model scores for artificial, deepfake and real classes alongside a texture map. | Sharp edges and compression can also affect the map. |
| Video | Sample up to 20 frames and display scores on a timeline. | Short edits can fall between frames. Audio is outside the scope of this check. |
| PDFs | Inspect annotations, metadata and invoice arithmetic. | A mismatch may reflect a discount or fee. Scanned pages may lack readable text. |

For example, if a receipt total differs from the subtotal plus tax, review the original receipt for discounts and fees before drawing a conclusion.

## File limits

Select one file per scan. These limits apply to the local prototype.

| Input | Formats | Maximum file size | Additional limit |
| --- | --- | ---: | --- |
| Image | JPG, PNG, WebP | 30 MB | 32 megapixels |
| Video | MP4, WebM | 100 MB | 10 minutes, up to 20 sampled frames |
| PDF | Unlocked PDF | 25 MB | 50 pages |

One MB equals 1,000,000 bytes. A file exactly at the limit can pass the size check. The file must also pass format and decoding checks.

## Visitor history and privacy

A new browser profile starts with zero scans. When storage is available, returning to the same site in that profile restores the latest **10 summaries**, including filenames, dates and results. People sharing a browser profile share its history. Private browsing and clearing site data can remove it.

- **Last 30 days** filters the saved list. **All saved scans** removes the filter. An eleventh scan replaces the oldest summary.
- Delete one entry or select **Clear history** to remove all saved summaries, even those outside the filter. Downloads, research archives and external provider records are separate.
- Original files, previews and full PDF text are excluded from saved summaries. Download the full report before leaving.

The server processes prepared scan data. Optional TruthScan review sends the original file after confirmation and may consume provider credits. PostgreSQL archiving requires both `TL_RESEARCH_ARCHIVE=1` and `DATABASE_URL` on the backend. Leave archiving disabled for normal visitor use.

## Local request limits

The API permits 180 requests per IP per rolling minute per process. One scan can make several requests. TruthScan allows six upload starts per minute and two concurrent provider operations per process. After three consecutive network or server failures, provider calls pause for 60 seconds. The ten saved summaries are a history limit, not a daily scan quota.

See the [32-point review](docs/LOCAL-CHECKLIST.md) and [history and upload notes](docs/BROWSER-HISTORY.md) for test coverage and remaining work.

## Working in VS Code

Open the project root. The current interface lives in `apps/web`. The local FastAPI service in `apps/api` runs inference and supports optional PostgreSQL research archiving. The React folder is a separate scaffold.

- Read the [research guide](docs/RESEARCH.md) for setup, required model files, experiments and data credits. Model weights and some research data are distributed separately.
- Run **Terminal → Run Task → TrustLayer - Check frontend privacy** or `python scripts/check_frontend.py`. This checks common private filenames and credential patterns. Review code and staged changes manually too.
- Keep the research API on loopback. Do not serve the repository root.

## How local API requests work

FastAPI serves the interface and supplies the path `/api/v1`. The browser sends requests such as `/api/v1/predict` to the same server. No public domain or frontend environment variable is required. Launch the interface through FastAPI so it receives the API path.

The path is visible in browser developer tools. Keep database credentials, signing keys and private API tokens in the backend environment. A frontend environment file cannot protect secrets embedded in browser code. If the interface and API are hosted separately later, review routing and access controls before enabling remote requests.

## Planned work

User authentication and independent hosting are future work. The current research results do not establish production accuracy.

**Academic use only.** A score or a document inconsistency cannot prove fraud or verify authenticity.

## Shared TruthScan allowance

TrustLayer computes its own results first. Online review is optional. All visitors and file types share one non-renewing attempt counter in PostgreSQL. The default is seven additional submission attempts from installation, based on an estimate of 18 previous uses out of 25. This is a local safety limit, not a provider balance or a guarantee of free usage. Media types can carry different costs.

- Use the same persistent DATABASE_URL for every backend and deployment. An empty database starts a new counter. Keep this table when migrating. The counter does not enable report archiving.
- Set TL_TRUTHSCAN_ATTEMPT_CAP in the backend environment to change the cumulative ceiling since installation. Set it to 0 for TrustLayer-only checks. Restart the backend after changing it.
- Upload attempts reserve a slot before submission, including a failed submission. Polling an existing job does not use another slot. A confirmed provider quota rejection stops online submissions early. A rate limit alone does not mark the account exhausted.
- If the database is unavailable, new online checks are skipped. Browser history and clearing cookies do not change the counter. External use of the same account is not tracked by this database.
- To inspect usage in the private database, run SELECT attempts, stopped FROM trustscan_budget WHERE singleton = 1. The stopped flag records an early quota stop. When attempts reaches the ceiling, new submissions stop even if stopped is zero.
- The local image and video models and PDF checks still require the existing working backend and its model files. This update does not deploy or bundle them.
