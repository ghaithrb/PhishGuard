def evaluate_predictions(y_true, y_pred, phishing_scores):
    from sklearn.metrics import average_precision_score, confusion_matrix, f1_score, precision_score, recall_score

    matrix = confusion_matrix(y_true, y_pred, labels=["legitimate", "phishing"])
    true_negative, false_positive, false_negative, true_positive = matrix.ravel()
    negatives = true_negative + false_positive
    return {
        "precision": float(precision_score(y_true, y_pred, pos_label="phishing", zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, pos_label="phishing", zero_division=0)),
        "f1": float(f1_score(y_true, y_pred, pos_label="phishing", zero_division=0)),
        "pr_auc": float(average_precision_score([label == "phishing" for label in y_true], phishing_scores)),
        "confusion_matrix_labels": ["legitimate", "phishing"],
        "confusion_matrix": matrix.tolist(),
        "false_positive_rate": float(false_positive / negatives) if negatives else 0.0,
    }
