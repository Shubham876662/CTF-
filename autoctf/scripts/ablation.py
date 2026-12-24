"""Ablation experiment comparing A (random fallback), B (LLM prose only), and C (LLM designer + repair)."""

from __future__ import annotations

import json
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "factory"))

from autoctf_factory.flags import make_flag
from autoctf_factory.llm import MockLLM, get_llm_provider
from autoctf_factory.pipeline import run_generation_pipeline
from autoctf_factory.selector import discover_templates


def run_ablation(seeds_per_mode: int = 10) -> dict:
    catalog = {t.id: t for t in discover_templates(ROOT / "factory" / "templates")}
    tpl = catalog["layered_cipher"]
    test_flag = make_flag(b"ablation-secret", "ablation-team", "layered_cipher", "0")

    modes = {
        "A_template_only": None,
        "B_llm_prose_mock": MockLLM("good"),
        "C_llm_designer_repair": MockLLM("bad_first"),
    }
    if len(sys.argv) > 1 and sys.argv[1] == "real":
        modes["C_llm_real_provider"] = get_llm_provider()

    summary: dict[str, dict] = {}
    with tempfile.TemporaryDirectory() as tmp:
        tmp_root = Path(tmp)
        for mode_name, llm in modes.items():
            t0 = time.monotonic()
            first_pass_valid = 0
            repaired_count = 0
            fallback_count = 0
            solver_pass = 0
            hashes: set[str] = set()
            scores: list[float] = []

            for s in range(1, seeds_per_mode + 1):
                if isinstance(llm, MockLLM) and mode_name == "C_llm_designer_repair":
                    llm_instance = MockLLM("bad_first" if s % 2 == 1 else "good")
                else:
                    llm_instance = llm

                res = run_generation_pipeline(
                    template=tpl,
                    seed=s,
                    difficulty=["easy", "medium", "hard"][s % 3],
                    theme=["hospital", "school", "bank"][s % 3],
                    test_flag=test_flag,
                    artifacts_root=tmp_root / f"{mode_name}_{s}",
                    llm=llm_instance,
                )
                qr = res.quality_report
                if res.design_source == "llm":
                    first_pass_valid += 1
                elif res.design_source == "llm_repaired":
                    repaired_count += 1
                else:
                    fallback_count += 1
                if qr["solvability"]["passed"]:
                    solver_pass += 1
                hashes.add(qr["structural_hash"])
                scores.append(qr["total_score"])

            elapsed = round(time.monotonic() - t0, 3)
            summary[mode_name] = {
                "runs": seeds_per_mode,
                "first_pass_valid_rate": round(first_pass_valid / seeds_per_mode, 3),
                "repair_rate": round(repaired_count / seeds_per_mode, 3),
                "fallback_rate": round(fallback_count / seeds_per_mode, 3),
                "solver_pass_rate": round(solver_pass / seeds_per_mode, 3),
                "structural_diversity_count": len(hashes),
                "mean_quality_score": round(sum(scores) / len(scores), 2),
                "total_seconds": elapsed,
            }

    out_json = ROOT / "reports" / "ablation.json"
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    md_lines = [
        "# AutoCTF Ablation Report (Measured)",
        "",
        "| Mode | Runs | First-Pass Valid | Repair Rate | Fallback Rate | Solver Pass | Diversity | Mean Score | Time (s) |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for k, v in summary.items():
        md_lines.append(
            f"| {k} | {v['runs']} | {v['first_pass_valid_rate']} | {v['repair_rate']} | "
            f"{v['fallback_rate']} | {v['solver_pass_rate']} | {v['structural_diversity_count']} | "
            f"{v['mean_quality_score']} | {v['total_seconds']} |"
        )
    (ROOT / "reports" / "ablation.md").write_text("\n".join(md_lines) + "\n", encoding="utf-8")
    return summary


if __name__ == "__main__":
    print(json.dumps(run_ablation(), indent=2))
