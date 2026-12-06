# Dataset policy

No dataset or model artifact is bundled. Add a CSV outside version control with columns `text,label`; labels must be exactly `legitimate` or `phishing`. Use only data you are authorized to process, preserve source and license information, remove secrets and direct personal identifiers, and check for duplicate or conflicting samples before training.

The trainer requires at least 10 unique rows as a guard against an accidental empty run, but that is not a scientifically adequate training set. Use a substantially larger, representative, correctly labeled dataset and hold out a separate test set before considering any deployment. Preserve the license and provenance details alongside the private dataset. Do not publish raw email content or personally identifiable information in this repository.

Training writes metrics from the provided data and a local model artifact. Metrics are not generated when no dataset is supplied. No evaluation number in this repository is claimed as a model result.
