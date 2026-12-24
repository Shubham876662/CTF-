"""Print template catalogue status, structural options, and release counts."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "factory"))

from autoctf_factory.selector import discover_templates


def main() -> None:
    catalog = discover_templates(ROOT / "factory" / "templates")
    active_count = 0
    print(f"{'Template ID':<24} {'Category':<11} {'Delivery':<8} {'Status':<8} {'Version':<8} {'Release Report'}")
    print("-" * 88)
    for t in catalog:
        if t.status == "active":
            active_count += 1
        rel_path = ROOT / "reports" / f"release_{t.id}.json"
        rel_info = "not measured yet"
        if rel_path.exists():
            data = json.loads(rel_path.read_text(encoding="utf-8"))
            rel_info = f"{data['total_passed']}/{data['total_runs']} ({data['status']})"
        print(f"{t.id:<24} {t.category:<11} {t.delivery:<8} {t.status:<8} {t.version:<8} {rel_info}")
    print("-" * 88)
    print(f"Active templates: {active_count} / {len(catalog)} (Target: 13)")


if __name__ == "__main__":
    main()
