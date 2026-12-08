import hmac
import os
from pathlib import Path

import joblib
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from preprocessing.text import clean_text

SERVICE_ROOT = Path(__file__).resolve().parents[1]
configured_model_path = Path(os.environ.get("PG_MODEL_PATH", "models/active.joblib")).expanduser()
MODEL_PATH = configured_model_path if configured_model_path.is_absolute() else SERVICE_ROOT / configured_model_path
API_KEY = os.environ.get("ML_SERVICE_API_KEY", "")
MODEL_PACK = None
if MODEL_PATH.is_file():
    try:
        MODEL_PACK = joblib.load(MODEL_PATH)
    except Exception:
        MODEL_PACK = None

app = FastAPI(title="PhishGuard ML Inference", version="1.0.0", docs_url=None, redoc_url=None)


class PredictionRequest(BaseModel):
    text: str = Field(min_length=1, max_length=100_000)


def authenticate(authorization: str | None = Header(default=None)):
    if not API_KEY:
        raise HTTPException(status_code=503, detail="Prediction service is not configured.")
    supplied = authorization.removeprefix("Bearer ") if authorization else ""
    if not hmac.compare_digest(supplied, API_KEY):
        raise HTTPException(status_code=401, detail="Unauthorized.")


@app.get("/health")
def health():
    return {"ok": True, "model_ready": MODEL_PACK is not None}


@app.post("/predict", dependencies=[Depends(authenticate)])
def predict(request: PredictionRequest):
    if MODEL_PACK is None:
        raise HTTPException(status_code=503, detail="No trained model artifact is configured.")
    model = MODEL_PACK.get("model")
    version = MODEL_PACK.get("version")
    if model is None or not version:
        raise HTTPException(status_code=503, detail="The configured model artifact is invalid.")
    cleaned = clean_text(request.text)
    labels = model.predict([cleaned])
    classes = list(model.named_steps["classifier"].classes_)
    scores = model.predict_proba([cleaned])[0]
    confidence = float(scores[classes.index(str(labels[0]))])
    label = "phishing" if str(labels[0]) == "phishing" else "legitimate"
    return {"label": label, "confidence": confidence, "modelVersion": version, "confidenceNote": "Raw model score; not a calibrated probability."}
