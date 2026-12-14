This is the older optional score adapter. Use [Research](RESEARCH.md) for the three included models.

# TrustLayer training and execution

From the repository root in Windows PowerShell, use the existing API environment.

~~~powershell
.\.venv\Scripts\python.exe -m pip install -r research/training/requirements.txt
foreach ($split in 'train','test') {
    foreach ($label in 'artificial','deepfake','real') {
        New-Item -ItemType Directory -Force "research/training/datasets/$split/$label"
    }
}
~~~

Use licensed, independently labelled opaque JPEG, PNG or WebP still images. Use generated scenes in artificial, verified face replacements in deepfake and authentic camera captures in real. Keep subjects, source videos and their derivatives in a single partition. Include diverse generators, cameras and comparable compression across categories. Keep test data untouched until evaluation. Exact resized duplicates are rejected. Near duplicates require manual review. Never label data from the model's own scores. Prior PostgreSQL summaries lack verified labels and original images.

~~~powershell
.\.venv\Scripts\python.exe -m research.training.train_head
~~~

The CPU runs the frozen ONNX detector once per input. NumPy fits 12 parameters by gradient descent on cross-entropy with L2 regularization. The model adds a learned correction to log class probabilities before softmax. No ONNX weights change. Inspect research/training/checkpoints/candidate.json for training counts, weights and held-out metrics. Each run replaces candidate.json. Rows are true classes, columns are predictions in artificial, deepfake, real order. Higher balanced accuracy and lower log loss are desirable. Check false alarms on real images and missed deepfakes. Small tests cannot establish reliability. If tuning, reserve a validation split and use fresh independent data for final evaluation. Pillow and browser resizing can differ. Check the browser separately and evaluate videos on independent labelled clips.

Only after review, stop Uvicorn with Ctrl+C and run these commands in the same PowerShell window.

~~~powershell
Copy-Item research/training/checkpoints/candidate.json research/training/checkpoints/head.json
$env:TL_USE_HEAD = '1'
.\Start-API.cmd
~~~

Open http://127.0.0.1:8013/api/v1/health and check for adapted-. The API uses the same correction for images and each sampled video frame. The model identifier is also in the prediction response. Existing database reports do not record the model identifier. Record it separately for experiments. The browser-only launcher and PDF checks are unchanged. For rollback stop the server and run

~~~powershell
$env:TL_USE_HEAD = '0'
.\Start-API.cmd
~~~

Keep datasets and checkpoints private. No external account or API key is required.
