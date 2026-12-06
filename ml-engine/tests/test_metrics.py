import importlib.util
import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

@unittest.skipUnless(importlib.util.find_spec("sklearn"), "Install ml-engine/requirements.txt to run metric tests")
class MetricsTests(unittest.TestCase):
    def test_false_positive_rate_uses_legitimate_negatives(self):
        from evaluation.metrics import evaluate_predictions
        result = evaluate_predictions(
            ["legitimate", "legitimate", "phishing", "phishing"],
            ["legitimate", "phishing", "phishing", "phishing"],
            [0.1, 0.8, 0.7, 0.95],
        )
        self.assertEqual(result["false_positive_rate"], 0.5)
        self.assertEqual(result["confusion_matrix"], [[1, 1], [0, 2]])

if __name__ == "__main__":
    unittest.main()
