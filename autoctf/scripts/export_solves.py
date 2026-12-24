"""Export real solve records from the database to CSV for difficulty training.

Training labels are derived from ACTUAL solve outcomes (solve rate among
registered participants), never from the administrator-assigned difficulty,
which would make the trained model circular. The assigned difficulty is kept
only as a reference column.
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.database import SessionLocal, init_db
from app.models import Challenge, DifficultyPrediction, EventRegistration, Score
from sqlalchemy import func, select


def empirical_label(solve_count: int, registered: int) -> str:
    """Map a challenge's real solve rate to an outcome-based difficulty label."""
    if registered <= 0:
        # No participants yet: outcome is unknown, so the row cannot be labelled.
        return "unknown"
    rate = solve_count / registered
    if rate >= 0.5:
        return "easy"
    if rate >= 0.2:
        return "medium"
    return "hard"


def main() -> None:
    init_db()
    out_csv = ROOT / "reports" / "solves_export.csv"
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    rows: list[dict] = []

    with SessionLocal() as db:
        for ch in db.scalars(select(Challenge)).all():
            pred = db.scalar(select(DifficultyPrediction).where(DifficultyPrediction.challenge_id == ch.id))
            solve_count = db.scalar(
                select(func.count())
                .select_from(Score)
                .where(Score.challenge_id == ch.id)
            ) or 0
            registered = db.scalar(
                select(func.count())
                .select_from(EventRegistration)
                .where(EventRegistration.event_id == ch.event_id)
            ) or 0
            feats = pred.features_json if pred else {}
            rows.append({
                "challenge_id": ch.id,
                "template_id": ch.template_id,
                "assigned_difficulty": ch.difficulty,
                "empirical_difficulty": empirical_label(solve_count, registered),
                "solve_count": solve_count,
                "registered_count": registered,
                "solve_rate": round(solve_count / registered, 4) if registered > 0 else "",
                "layer_count": feats.get("layer_count", 0.0),
                "keyed_layers": feats.get("keyed_layers", 0.0),
                "attack_path_len": feats.get("attack_path_len", 0.0),
                "decoy_count": feats.get("decoy_count", 0.0),
                "has_filter_or_advanced": feats.get("has_filter_or_advanced", 0.0),
            })

    with out_csv.open("w", encoding="utf-8", newline="") as fh:
        fieldnames = [
            "challenge_id", "template_id", "assigned_difficulty", "empirical_difficulty",
            "solve_count", "registered_count", "solve_rate",
            "layer_count", "keyed_layers", "attack_path_len", "decoy_count", "has_filter_or_advanced",
        ]
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    labelled = sum(1 for r in rows if r["empirical_difficulty"] != "unknown")
    print(f"Exported {len(rows)} rows ({labelled} with outcome-based labels) to {out_csv}")


if __name__ == "__main__":
    main()