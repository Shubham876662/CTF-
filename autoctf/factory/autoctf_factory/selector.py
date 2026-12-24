"""Rule/constraint-based deterministic TemplateSelector."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from .seeds import seeded_rng


@dataclass
class TemplateRecord:
    id: str
    version: str
    category: str
    challenge_type: str
    delivery: str
    themes: list[str]
    difficulties: list[str]
    status: str  # active | draft | degraded
    spec: dict[str, Any]
    path: Path
    recent_uses: int = 0
    failure_count: int = 0


@dataclass
class SelectionRequest:
    category: str
    difficulty: str
    theme: str = "hospital"
    challenge_type: str | None = None
    count: int = 1
    seed: int = 1


@dataclass
class SelectionResult:
    templates: list[TemplateRecord] = field(default_factory=list)
    effective_theme: str = "hospital"
    theme_fallback_used: bool = False


def discover_templates(
    templates_root: Path,
    status_overrides: dict[str, str] | None = None,
    usage_stats: dict[str, tuple[int, int]] | None = None,
) -> list[TemplateRecord]:
    """Load all template spec.yaml definitions under templates_root."""
    records: list[TemplateRecord] = []
    if not templates_root.exists():
        return records

    for spec_path in sorted(templates_root.glob("*/*/spec.yaml")):
        spec = yaml.safe_load(spec_path.read_text(encoding="utf-8"))
        tpl_id = spec["id"]
        status = (status_overrides or {}).get(tpl_id, spec.get("status", "draft"))
        uses, fails = (usage_stats or {}).get(tpl_id, (0, 0))
        diffs = list((spec.get("difficulty") or spec.get("difficulty_levels") or {}).keys())
        records.append(
            TemplateRecord(
                id=tpl_id,
                version=str(spec.get("version", "1.0.0")),
                category=spec["category"],
                challenge_type=spec["challenge_type"],
                delivery=spec["delivery"],
                themes=list(spec.get("themes", ["generic"])),
                difficulties=diffs,
                status=status,
                spec=spec,
                path=spec_path.parent,
                recent_uses=uses,
                failure_count=fails,
            )
        )
    return records


class TemplateSelectionError(ValueError):
    """Raised when no active template satisfies the admin constraints."""


def select_templates(
    catalog: list[TemplateRecord],
    req: SelectionRequest,
) -> SelectionResult:
    """Deterministically select compatible active templates for admin requirements."""
    active = [t for t in catalog if t.status == "active"]
    if not active:
        raise TemplateSelectionError("unmatched constraint: no active templates available")

    by_cat = [t for t in active if t.category == req.category]
    if not by_cat:
        raise TemplateSelectionError(f"unmatched constraint: category={req.category}")

    if req.challenge_type:
        by_type = [t for t in by_cat if t.challenge_type == req.challenge_type]
        if not by_type:
            raise TemplateSelectionError(
                f"unmatched constraint: challenge_type={req.challenge_type} in category={req.category}"
            )
    else:
        by_type = by_cat

    by_diff = [t for t in by_type if req.difficulty in t.difficulties]
    if not by_diff:
        raise TemplateSelectionError(
            f"unmatched constraint: difficulty={req.difficulty} for {req.category}"
        )

    by_theme = [t for t in by_diff if req.theme in t.themes]
    theme_fallback = False
    effective_theme = req.theme
    if by_theme:
        candidates = by_theme
    else:
        candidates = by_diff
        theme_fallback = True
        effective_theme = candidates[0].themes[0] if candidates[0].themes else "generic"

    rng = seeded_rng(req.seed)
    tie_breakers = {t.id: rng.random() for t in candidates}
    ranked = sorted(
        candidates,
        key=lambda t: (t.recent_uses, t.failure_count, tie_breakers[t.id], t.id),
    )

    chosen: list[TemplateRecord] = []
    for i in range(req.count):
        chosen.append(ranked[i % len(ranked)])

    return SelectionResult(
        templates=chosen,
        effective_theme=effective_theme,
        theme_fallback_used=theme_fallback,
    )
