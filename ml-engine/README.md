# Optional ML service

The core scanner works without ML. There is no pretrained model or bundled dataset. The API returns “unavailable” unless an actual trained artifact is configured; it does not substitute a rules-based guess for a model prediction.

## Train

Use Python 3.11 or newer in a virtual environment and install `ml-engine/requirements.txt`. Provide a licensed CSV with `text,label` columns (`legitimate` or `phishing`).

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r ml-engine/requirements.txt
python ml-engine/training/train.py --dataset /path/to/authorized-data.csv --model logistic
```

Use `--model random_forest` to train the alternative TF-IDF plus Random Forest model. The script makes a stratified hold-out split and writes precision, recall, F1, average precision (PR-AUC), confusion matrix, and false-positive rate to JSON. These are dataset-specific hold-out estimates, not deployment guarantees or calibrated probabilities. Review the source data, split, and metrics before using an artifact.

## Run optional inference

Copy a reviewed artifact to a private deployment path. Set `PG_MODEL_PATH` to the artifact path and `ML_SERVICE_API_KEY` to a strong random secret in the ML service. Start FastAPI with:

```bash
cd ml-engine
uvicorn api.main:app --host 0.0.0.0 --port 8000
```

Set `ML_SERVICE_URL` to the service base URL and the same `ML_SERVICE_API_KEY` only in the PhishGuard server environment. The Next.js scanner sends message text only after the user opts in for that scan. The API requires bearer authentication, caps text at 100 KB, has a request timeout, and has no interactive docs endpoint. Host this service separately from the Vercel web app; the web app does not train models or run a long-lived Python process.

Treat model files as trusted executable serialization artifacts. Load only artifacts produced by your reviewed training pipeline and protect them from untrusted writes.
