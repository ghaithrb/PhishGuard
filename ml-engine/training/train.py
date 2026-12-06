import argparse
import hashlib
import json
from pathlib import Path
import sys

from dataset import load_dataset

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from evaluation.metrics import evaluate_predictions
from preprocessing.text import clean_text

MODEL_VERSION = "phishguard-tfidf-v1.0.0"


def build_model(kind: str):
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline

    classifier = LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)
    if kind == "random_forest":
        classifier = RandomForestClassifier(n_estimators=300, class_weight="balanced_subsample", random_state=42, n_jobs=-1)
    return Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), max_features=50_000, min_df=1, strip_accents="unicode")),
        ("classifier", classifier),
    ])


def train(dataset_path: Path, model_dir: Path, kind: str = "logistic"):
    from sklearn.model_selection import train_test_split
    import sklearn
    import joblib

    rows = load_dataset(dataset_path)
    texts = [clean_text(row["text"]) for row in rows]
    labels = [row["label"] for row in rows]
    x_train, x_test, y_train, y_test = train_test_split(texts, labels, test_size=0.2, random_state=42, stratify=labels)
    model = build_model(kind)
    model.fit(x_train, y_train)
    predictions = model.predict(x_test)
    classes = list(model.named_steps["classifier"].classes_)
    phishing_index = classes.index("phishing")
    scores = model.predict_proba(x_test)[:, phishing_index]
    metrics = evaluate_predictions(y_test, predictions, scores)
    dataset_hash = hashlib.sha256(dataset_path.read_bytes()).hexdigest()
    version = f"{MODEL_VERSION}-{kind}"
    artifact = {"model": model, "version": version, "labels": classes, "dataset_sha256": dataset_hash, "sklearn_version": sklearn.__version__}
    model_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = model_dir / f"{version}.joblib"
    metrics_path = model_dir / f"evaluation-{version}.json"
    joblib.dump(artifact, artifact_path)
    metrics_path.write_text(json.dumps({
        "model_version": version,
        "model_type": kind,
        "dataset_sha256": dataset_hash,
        "dataset_rows": len(rows),
        "train_rows": len(y_train),
        "test_rows": len(y_test),
        "metrics": metrics,
        "metrics_note": "Hold-out estimates on this dataset split. Not validated production performance or calibrated probabilities.",
    }, indent=2), encoding="utf-8")
    return artifact_path, metrics_path, metrics


def main():
    parser = argparse.ArgumentParser(description="Train and evaluate a PhishGuard text classifier.")
    parser.add_argument("--dataset", required=True, type=Path, help="Licensed CSV with text,label columns")
    parser.add_argument("--model-dir", type=Path, default=ROOT / "models")
    parser.add_argument("--model", choices=["logistic", "random_forest"], default="logistic")
    args = parser.parse_args()
    artifact, evaluation, metrics = train(args.dataset, args.model_dir, args.model)
    print(f"Model artifact: {artifact}")
    print(f"Evaluation record: {evaluation}")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
