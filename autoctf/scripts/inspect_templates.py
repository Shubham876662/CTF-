"""Interactive visual inspector: generates one challenge per template and prints files, solver proof, and quality score."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "factory"))

from autoctf_factory.flags import make_flag
from autoctf_factory.llm import MockLLM
from autoctf_factory.pipeline import run_generation_pipeline
from autoctf_factory.selector import discover_templates


def main() -> None:
    filter_tpl = sys.argv[1] if len(sys.argv) > 1 else None
    catalog = discover_templates(ROOT / "factory" / "templates")
    out_root = ROOT / "artifacts" / "preview_samples"

    for tpl in catalog:
        if filter_tpl and tpl.id != filter_tpl:
            continue
        diff = tpl.difficulties[0]
        test_flag = make_flag(b"preview-secret", "demo-team", tpl.id, "preview")
        res = run_generation_pipeline(
            template=tpl,
            seed=7,
            difficulty=diff,
            theme="hospital",
            test_flag=test_flag,
            artifacts_root=out_root,
            llm=MockLLM("good"),
            challenge_id=f"preview_{tpl.id}",
        )
        qr = res.quality_report
        ch_dir = out_root / "challenges" / res.challenge_id
        print("=" * 80)
        print(f"TEMPLATE: {tpl.id} ({tpl.category}/{tpl.delivery}) | diff={diff} | status={qr['validation_status']}")
        print(f"TITLE:    {res.design['scenario'].get('title') or res.design['scenario'].get('site_name')}")
        print(f"SCORE:    {qr['total_score']}/100 | SOLVER STEPS: {qr['solvability']['steps']}")
        print(f"FILES IN: {ch_dir}")
        for f in sorted(ch_dir.iterdir()):
            if f.suffix in (".txt", ".md", ".json"):
                preview = f.read_text(encoding="utf-8", errors="ignore")[:220].replace("\n", " | ")
                print(f"  - {f.name}: {preview}")
            else:
                print(f"  - {f.name} ({f.stat().st_size} bytes)")
    print("=" * 80)


if __name__ == "__main__":
    main()
