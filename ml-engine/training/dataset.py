import csv
from pathlib import Path

LABELS = {"legitimate", "phishing"}


def load_dataset(path: str | Path) -> list[dict[str, str]]:
    dataset_path = Path(path)
    if not dataset_path.is_file():
        raise ValueError("Dataset file does not exist.")
    rows: list[dict[str, str]] = []
    seen: dict[str, str] = {}
    with dataset_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or not {"text", "label"}.issubset(reader.fieldnames):
            raise ValueError("CSV must contain text and label columns.")
        for line, row in enumerate(reader, start=2):
            text = (row.get("text") or "").strip()
            label = (row.get("label") or "").strip().lower()
            if not text:
                raise ValueError(f"Row {line} has no text.")
            if label not in LABELS:
                raise ValueError(f"Row {line} has an invalid label; use legitimate or phishing.")
            normalized = " ".join(text.split()).casefold()
            previous = seen.get(normalized)
            if previous and previous != label:
                raise ValueError(f"Conflicting labels for duplicate text at row {line}.")
            if previous:
                continue
            seen[normalized] = label
            rows.append({"text": text, "label": label})
    if len(rows) < 10 or {row["label"] for row in rows} != LABELS:
        raise ValueError("Provide at least 10 unique rows with both legitimate and phishing labels.")
    counts = {label: sum(row["label"] == label for row in rows) for label in LABELS}
    if min(counts.values()) < 2:
        raise ValueError("Provide at least two unique examples for each label so a stratified split is possible.")
    return rows
