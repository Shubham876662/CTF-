"""Train scikit-learn difficulty estimator from real solve CSV (reports 'not trained' if insufficient data)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "factory"))

from autoctf_factory.difficulty import MODEL_PATH, reset_model_cache, train_difficulty_from_csv


def main() -> None:
    csv_path = Path(sys.argv[1]) if len(sys.argv) > 1 else (ROOT / "reports" / "solves_export.csv")
    res = train_difficulty_from_csv(csv_path)
    if res.get("status") == "trained":
        # Persist the model so runtime estimation actually uses it instead of
        # silently discarding the trained artifact.
        import joblib

        MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(res["model"], MODEL_PATH)
        reset_model_cache()
        res = {**res, "model_path": str(MODEL_PATH)}
    out = {k: v for k, v in res.items() if k != "model"}
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
