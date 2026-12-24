"""Five-dimension quality evaluation with mandatory hard gates."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any

from ..scanner import scan_text_for_leaks

WEIGHTS = {
    "correctness": 25.0,
    "solvability": 30.0,
    "clarity": 20.0,
    "creativity": 10.0,
    "writeup": 15.0,
}


def compute_structural_hash(template_id: str, design: dict[str, Any]) -> str:
    """Hash structural shape (layers/options/routes) excluding cosmetic story prose."""
    structural = {
        "template_id": template_id,
        "structural_option": design.get("structural_option"),
        "layers": [L.get("type") for L in design.get("layers", [])],
        "route_kinds": [r.get("kind") for r in design.get("routes", [])],
        "attack_len": len(design.get("attack_path", [])),
    }
    raw = json.dumps(structural, sort_keys=True).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()[:16]


def _text_ngrams(text: str, n: int = 3) -> set[str]:
    words = [w.lower() for w in text.split() if w.strip()]
    if len(words) < n:
        return set(words)
    return {" ".join(words[i : i + n]) for i in range(len(words) - n + 1)}


def _jaccard_similarity(a: str, b: str) -> float:
    sa, sb = _text_ngrams(a), _text_ngrams(b)
    if not sa or not sb:
        return 0.0
    return len(sa & sb) / len(sa | sb)


def evaluate_quality(
    *,
    challenge_id: str,
    template_id: str,
    template_version: str,
    seed: int,
    design_source: str,
    design: dict[str, Any],
    test_flag: str,
    checks_result: dict[str, bool],
    solver_flag: str | None,
    solver_steps: list[str],
    image_digest: str | None = None,
    existing_hashes: set[str] | None = None,
    existing_stories: list[str] | None = None,
) -> dict[str, Any]:
    """Evaluate all 5 quality dimensions; hard gates override any weighted score."""
    failure_reasons: list[str] = []

    # 1. Technical correctness (Hard gate)
    failed_checks = [k for k, ok in checks_result.items() if not ok]
    for reason in failed_checks:
        failure_reasons.append(f"correctness check failed: {reason}")
    correctness_passed = len(failed_checks) == 0
    correctness_score = 100.0 if correctness_passed else 0.0

    # 2. Solvability (Hard gate)
    solvability_passed = solver_flag == test_flag
    if not solvability_passed:
        failure_reasons.append("reference solver failed to recover exact test flag")
    solvability_score = 100.0 if solvability_passed else 0.0

    # 3. Clarity (Scored)
    hints = design.get("hints", [])
    clarity_points = 0.0
    if len(hints) == 3:
        clarity_points += 40.0
        lengths = [len(h) for h in hints]
        if all(15 <= ln <= 240 for ln in lengths):
            clarity_points += 30.0
        if not any(scan_text_for_leaks(h, test_flag) for h in hints):
            clarity_points += 30.0
    clarity_score = round(clarity_points, 2)

    # 4. Creativity (Scored: structural novelty + story text diversity)
    struct_hash = compute_structural_hash(template_id, design)
    novel_struct = 100.0 if (not existing_hashes or struct_hash not in existing_hashes) else 50.0
    story = str(design.get("scenario", {}).get("story", ""))
    max_sim = max((_jaccard_similarity(story, s) for s in (existing_stories or [])), default=0.0)
    creativity_score = round(max(0.0, (0.6 * novel_struct) + (0.4 * (1.0 - max_sim) * 100.0)), 2)

    # 5. Write-up quality (Scored: solver trace steps align with writeup.steps)
    wu_steps = [str(s).lower() for s in design.get("writeup", {}).get("steps", [])]
    if not solver_steps or not wu_steps:
        writeup_score = 0.0
    else:
        matched = 0
        cursor = 0
        for trace_step in solver_steps:
            parts = trace_step.lower().replace("_", " ").split()
            if not parts:
                continue
            token = parts[0]
            found = False
            while cursor < len(wu_steps):
                # A trace step only counts when its token actually appears in a
                # write-up step; step count alone must never satisfy matching.
                if token in wu_steps[cursor]:
                    found = True
                    cursor += 1
                    break
                cursor += 1
            if found:
                matched += 1
        writeup_score = round((matched / len(solver_steps)) * 100.0, 2)

    weighted_total = round(
        (
            correctness_score * WEIGHTS["correctness"]
            + solvability_score * WEIGHTS["solvability"]
            + clarity_score * WEIGHTS["clarity"]
            + creativity_score * WEIGHTS["creativity"]
            + writeup_score * WEIGHTS["writeup"]
        )
        / 100.0,
        2,
    )

    hard_gates_ok = correctness_passed and solvability_passed
    validation_status = "pending_review" if hard_gates_ok else "rejected"

    return {
        "challenge_id": challenge_id,
        "template_id": template_id,
        "template_version": template_version,
        "seed": seed,
        "design_source": design_source,
        "structural_hash": struct_hash,
        "correctness": {
            "passed": correctness_passed,
            "score": correctness_score,
            "checks": checks_result,
        },
        "solvability": {
            "passed": solvability_passed,
            "score": solvability_score,
            "steps": solver_steps,
            "note": "Reference solver proves the intended path works; it does not prove no easier unintended path exists.",
        },
        "clarity": {"score": clarity_score, "hint_count": len(hints)},
        "creativity": {"score": creativity_score, "structural_hash": struct_hash, "max_story_similarity": round(max_sim, 3)},
        "writeup": {"score": writeup_score, "expected_steps": len(solver_steps), "documented_steps": len(wu_steps)},
        "total_score": weighted_total,
        "failure_reasons": failure_reasons,
        "image_digest": image_digest,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "validation_status": validation_status,
    }
