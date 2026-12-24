"""Transparent rule-based difficulty estimation, optional scikit-learn trainer, and event recommender."""

from __future__ import annotations

import csv
from pathlib import Path
from typing import Any

from blocks.crypto import BLOCKS

DIFF_INDEX = {"easy": 0, "medium": 1, "hard": 2}
FEATURE_COLS = ["layer_count", "keyed_layers", "attack_path_len", "decoy_count", "has_filter_or_advanced"]
MODEL_PATH = Path(__file__).resolve().parents[2] / "reports" / "difficulty_model.joblib"

_MODEL_CACHE: dict[str, Any] = {"loaded": False, "model": None}


def _load_trained_model():
    """Load the persisted outcome-trained model once; None when unavailable."""
    if _MODEL_CACHE["loaded"]:
        return _MODEL_CACHE["model"]
    _MODEL_CACHE["loaded"] = True
    try:
        if MODEL_PATH.exists():
            import joblib

            _MODEL_CACHE["model"] = joblib.load(MODEL_PATH)
    except Exception:
        _MODEL_CACHE["model"] = None
    return _MODEL_CACHE["model"]


def reset_model_cache() -> None:
    """Drop the cached model (used by scripts/tests after retraining)."""
    _MODEL_CACHE["loaded"] = False
    _MODEL_CACHE["model"] = None


def extract_features(template_id: str, design: dict[str, Any]) -> dict[str, float]:
    """Extract numeric complexity features from a validated DESIGN."""
    layers = design.get("layers", [])
    keyed_layers = sum(
        1 for L in layers if L.get("type") in BLOCKS and BLOCKS[L["type"]]["keyed"]
    )
    routes = design.get("routes", [])
    decoy_routes = sum(1 for r in routes if r.get("kind") == "decoy_list")
    attack_len = len(design.get("attack_path", []))
    opt = str(design.get("structural_option", ""))
    has_filter = 1.0 if ("filter" in opt or "blind" in opt or "alg_none" in opt or "lsb" in opt) else 0.0
    return {
        "layer_count": float(len(layers)),
        "keyed_layers": float(keyed_layers),
        "attack_path_len": float(attack_len),
        "decoy_count": float(decoy_routes),
        "has_filter_or_advanced": has_filter,
        "clue_count": float(len(design.get("clues", []))),
    }


def estimate_difficulty(
    template_id: str,
    design: dict[str, Any],
    requested_difficulty: str,
) -> dict[str, Any]:
    """Estimate difficulty with the outcome-trained model when available,
    falling back to the transparent rule-based scorer, and warn on mismatch."""
    feats = extract_features(template_id, design)
    score = 0.0

    if feats["layer_count"] > 0:
        score += feats["layer_count"] * 1.2 + feats["keyed_layers"] * 1.8
    else:
        score += feats["attack_path_len"] * 1.0 + feats["decoy_count"] * 0.5 + feats["has_filter_or_advanced"] * 2.0

    if template_id in ("sqli_union_search", "weak_rsa", "reverse_checksum"):
        score += 1.5

    if score <= 2.8:
        rule_predicted = "easy"
    elif score <= 5.2:
        rule_predicted = "medium"
    else:
        rule_predicted = "hard"

    predicted = rule_predicted
    rule_version = "rules-v1.0"
    model = _load_trained_model()
    if model is not None:
        try:
            import numpy as np

            X = np.array([[float(feats.get(c, 0.0)) for c in FEATURE_COLS]])
            model_prediction = str(model.predict(X)[0])
            if model_prediction in DIFF_INDEX:
                predicted = model_prediction
                rule_version = "sklearn-v1"
        except Exception:
            # Never let a model failure break generation; fall back to rules.
            pass

    delta = abs(DIFF_INDEX.get(predicted, 1) - DIFF_INDEX.get(requested_difficulty, 1))
    warning = None
    if delta > 1:
        warning = (
            f"difficulty mismatch > 1 tier: requested={requested_difficulty}, predicted={predicted}"
        )

    return {
        "predicted_difficulty": predicted,
        "rule_score": round(score, 2),
        "rule_version": rule_version,
        "features": feats,
        "warning": warning,
    }


def train_difficulty_from_csv(csv_path: Path) -> dict[str, Any]:
    """Train a scikit-learn model from OUTCOME-BASED solve labels only.

    Labels come from the ``empirical_difficulty`` column (real solve rates
    among registered participants). Rows carrying the administrator-assigned
    difficulty (``actual_difficulty``/``assigned_difficulty``) are never used
    as training targets — that would make the model circular.
    """
    if not csv_path.exists():
        return {"status": "not trained", "reason": "solve records CSV not found; using rule-based scorer"}

    rows: list[dict[str, str]] = []
    with csv_path.open("r", encoding="utf-8", newline="") as fh:
        rows = list(csv.DictReader(fh))

    valid = [r for r in rows if r.get("empirical_difficulty") in DIFF_INDEX]
    if len(valid) < 15:
        return {
            "status": "not trained",
            "reason": (
                f"insufficient outcome-labelled solve rows ({len(valid)} < 15); "
                "continuing with rule-based scorer"
            ),
        }

    import numpy as np
    from sklearn.ensemble import RandomForestClassifier

    X = np.array([[float(r.get(c) or 0.0) for c in FEATURE_COLS] for r in valid])
    y = [r["empirical_difficulty"] for r in valid]
    clf = RandomForestClassifier(n_estimators=50, random_state=42)
    clf.fit(X, y)
    return {"status": "trained", "samples": len(valid), "classes": sorted(set(y)), "model": clf}


def recommend_event_mix(total_count: int = 6) -> list[dict[str, str]]:
    """Suggest a balanced multi-category mix without duplicating template/difficulty pairs."""
    plan = [
        {"category": "web", "challenge_type": "sqli", "difficulty": "easy"},
        {"category": "crypto", "challenge_type": "layered", "difficulty": "easy"},
        {"category": "misc", "challenge_type": "encoding", "difficulty": "medium"},
        {"category": "forensics", "challenge_type": "logs", "difficulty": "medium"},
        {"category": "web", "challenge_type": "idor", "difficulty": "medium"},
        {"category": "crypto", "challenge_type": "rsa", "difficulty": "hard"},
        {"category": "web", "challenge_type": "sqli_union", "difficulty": "hard"},
        {"category": "web", "challenge_type": "jwt", "difficulty": "hard"},
    ]
    return plan[:total_count]
