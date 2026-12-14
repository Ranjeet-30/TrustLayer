# Planned request flow
All routes and components below are design targets.

| Stage | File | Handoff |
|---|---|---|
| User selects a file | apps/web-react/src/features/analysis/FileUpload.jsx | Analyze.jsx and useAnalysis.js manage progress |
| HTTP request | apps/web-react/src/features/analysis/analyses.js | POST /api/v1/analyses |
| API | apps/api/app/api/v1/routes/analyses.py | Validate request and call the analysis service |
| Dispatch | apps/api/app/services/analysis.py | Choose image, video or document processing |
| Image and video | packages/detector/inference/predict.py | Use normalized pixels and ONNX weights. Aggregate sampled frames in scoring/aggregate.py |
| Document | apps/api/app/services/documents.py | Return structural findings separately from AI scores |
| Report | apps/api/app/services/reports.py | Attach evidence and limitations |
| Persistence | apps/api/app/repositories/analyses.py | Write authorized summaries to PostgreSQL via SQLAlchemy |
| Response | apps/api/app/schemas/analysis.py | Return typed JSON to ScoreCard.jsx |

## Training is a separate process
Prepare labelled data → train → evaluate on held-out examples → export selected ONNX weights → verify parity → register the model version. Only the approved model enters the inference path. Normal user uploads never start training.

## Boundaries
Only backend code accesses database credentials. Frontend services send HTTP requests. Backend routes accept requests and delegate work. Repositories contain database queries. The AI engine has no dependency on the web interface. Deployment configuration belongs in infra. Cross-component tests belong in tests/e2e.
