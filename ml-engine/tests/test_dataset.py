import csv
from pathlib import Path
import tempfile
import unittest
import sys

ML_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ML_ROOT))
from training.dataset import load_dataset


class DatasetTests(unittest.TestCase):
    def write_csv(self, rows):
        folder = tempfile.TemporaryDirectory()
        path = Path(folder.name) / "data.csv"
        with path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=["text", "label"])
            writer.writeheader()
            writer.writerows(rows)
        self.addCleanup(folder.cleanup)
        return path

    def test_requires_both_labels_and_minimum_rows(self):
        path = self.write_csv([{"text": "mail", "label": "legitimate"}] * 10)
        with self.assertRaisesRegex(ValueError, "both legitimate and phishing"):
            load_dataset(path)

    def test_rejects_conflicting_duplicates(self):
        rows = [{"text": f"sample {index}", "label": "phishing" if index < 5 else "legitimate"} for index in range(10)]
        rows[-1] = {"text": "sample 0", "label": "legitimate"}
        with self.assertRaisesRegex(ValueError, "Conflicting labels"):
            load_dataset(self.write_csv(rows))


if __name__ == "__main__":
    unittest.main()
