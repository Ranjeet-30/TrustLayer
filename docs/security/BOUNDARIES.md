> Future server design only. The working V12 application under apps/web uses browser inference and a loopback static server.

# Who can see what?

Folder names help people navigate. The web server controls which files are published. FastAPI controls which actions are allowed. PostgreSQL privileges limit what the service can do. All controls here are planned until implemented and tested.

| Role | Intended access | Excluded by default |
|---|---|---|
| Guest | Public interface, own temporary result | Other users' reports and saved history |
| Signed-in user | Own scans, reports and deletion | Other accounts, operational settings |
| Application administrator | Account status, error counts, system health | Raw uploads, passwords, database credentials and training data |
| Developer | Source, tests, development database and synthetic samples | Production personal data and deployment secrets |
| ML engineer | Authorized labelled data, experiments and model registry | Automatic use of customer uploads |
| Deployment operator | Deploy approved builds using scoped service identities | Routine access to user content |
| API service | Required PostgreSQL rows, temporary files and approved model | Schema administration and training infrastructure |

## One upload from start to finish
1. React sends the selected file over HTTPS to POST /api/v1/analyses. Anyone can inspect browser requests. Only public configuration such as the API base path belongs in web code.
2. The reverse proxy serves the web build and forwards /api/ to FastAPI. The repository, environment files and database port are never published as website paths.
3. FastAPI verifies identity or creates a scoped guest session, enforces quotas, checks size and content, and generates a private file identifier. The browser cannot choose the owner or supply a trusted score.
4. The analysis service calls the detector for images and sampled video frames. PDF inspection produces structural findings. Bound processing time and memory. Discard temporary inputs after processing, including on errors.
5. The repository writes the authorized summary, model version and timestamp to PostgreSQL. Use separate restricted runtime and migration roles. Supabase is one hosting option for PostgreSQL. Keep server credentials in a secret manager.
6. The API returns a filtered report. For every history read or delete, check the authenticated owner against the stored owner. Hiding a button does not enforce permissions.

## Why separate these files?
| Design decision | Failure it helps prevent |
|---|---|
| Serve only reviewed apps/web/dist | Accidental downloads of source, configuration and backups |
| Keep inputs and reports outside the web root and checkout | Direct links to sensitive media and accidental Git commits |
| Run protected inference on the server | Downloadable model weights and client-edited predictions |
| Keep research separate | Shipping datasets or experimental code to users |
| Separate admin and developer roles | Unnecessary access to personal information |
| Keep only placeholders in .env.example | Leaking real connection strings through Git history |

## Before release
- Verify guest requests for protected routes fail. Verify user B cannot list, fetch or delete user A's records. Check admin access separately.
- Test oversized files, wrong formats and cancelled jobs. Confirm temporary files are removed.
- Confirm the published build contains no credentials, source maps or model files. Check browser network responses and logs for sensitive data.
- Use HTTPS, protect or disable development API documentation in production, and restrict database network access.
- .gitignore does not remove previously committed secrets. Revoke any exposed credential and replace it.

The old V12 browser loads ONNX weights onto the user's device. V13 also trusts client-supplied predictions. Moving inference to the server requires new implementation. A folder change cannot provide those protections.
