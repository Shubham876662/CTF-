"""50-seed release test runner for one template or the entire catalogue."""

from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "factory"))

from autoctf_factory.flags import make_flag
from autoctf_factory.llm import MockLLM
from autoctf_factory.pipeline import run_generation_pipeline
from autoctf_factory.selector import discover_templates


def run_release_for_template(template_id: str, seeds: int | None = None) -> dict:
    catalog = {t.id: t for t in discover_templates(ROOT / "factory" / "templates")}
    if template_id not in catalog:
        raise SystemExit(f"Unknown template_id: {template_id}")
    tpl = catalog[template_id]
    rel = tpl.spec["release_test"]
    n_seeds = seeds or int(rel["seeds"])
    diffs = rel["difficulties"]
    test_flag = make_flag(b"release-test-secret", "release-team", template_id, "0")

    results: dict[str, dict[str, int]] = {}
    total_runs = 0
    total_passed = 0

    with tempfile.TemporaryDirectory() as tmp:
        tmp_root = Path(tmp)
        for diff in diffs:
            passed = 0
            for s in range(1, n_seeds + 1):
                total_runs += 1
                theme = tpl.themes[s % len(tpl.themes)]
                llm = MockLLM("good") if s % 2 == 0 else None
                res = run_generation_pipeline(
                    template=tpl,
                    seed=s,
                    difficulty=diff,
                    theme=theme,
                    test_flag=test_flag,
                    artifacts_root=tmp_root / f"{diff}_{s}",
                    llm=llm,
                )
                if res.quality_report["validation_status"] == "pending_review":
                    passed += 1
                    total_passed += 1
            results[diff] = {"passed": passed, "total": n_seeds}

    report = {
        "template_id": template_id,
        "version": tpl.version,
        "seeds_per_difficulty": n_seeds,
        "results": results,
        "total_passed": total_passed,
        "total_runs": total_runs,
        "status": "active" if total_passed == total_runs else "draft",
    }
    out_file = ROOT / "reports" / f"release_{template_id}.json"
    out_file.parent.mkdir(parents=True, exist_ok=True)
    out_file.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def main() -> None:
    target = sys.argv[1] if len(sys.argv) > 1 else "all"
    seeds_override = int(sys.argv[2]) if len(sys.argv) > 2 else None
    catalog = discover_templates(ROOT / "factory" / "templates")
    targets = [t.id for t in catalog] if target == "all" else [target]

    all_ok = True
    for tid in targets:
        rep = run_release_for_template(tid, seeds=seeds_override)
        print(f"{tid}: {rep['total_passed']}/{rep['total_runs']} -> {rep['status']}")
        if rep["status"] != "active":
            all_ok = False
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
