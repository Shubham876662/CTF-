"""Deterministic MockLLM for offline CI, release tests, and failure-injection tests."""

from __future__ import annotations

import json
import re
from typing import Any

from .base import LLMResponse, LLMUnavailableError


class MockLLM:
    """Deterministic fake LLM supporting modes: good | bad_first | always_bad | bad_json | down."""

    def __init__(self, mode: str = "good", model: str = "mock-designer-v1") -> None:
        self.mode = mode
        self.name = "mock"
        self.model = model
        self.calls = 0

    def generate_json(
        self,
        system: str,
        user: str,
        schema: dict[str, Any],
        *,
        temperature: float = 0.4,
        max_tokens: int = 1200,
    ) -> LLMResponse:
        self.calls += 1
        if self.mode == "down":
            raise LLMUnavailableError("MockLLM simulated outage")
        if self.mode == "bad_json":
            return LLMResponse(
                raw_text="{invalid-json-not-parseable",
                latency_ms=2,
                provider=self.name,
                model=self.model,
            )

        # Extract context hints from user prompt
        tpl_match = re.search(r"template_id=([a-z0-9_]+)", user)
        diff_match = re.search(r"difficulty=(easy|medium|hard)", user)
        theme_match = re.search(r"theme=([a-z0-9_]+)", user)
        seed_match = re.search(r"seed=(\d+)", user)

        tpl_id = tpl_match.group(1) if tpl_match else "layered_cipher"
        difficulty = diff_match.group(1) if diff_match else "medium"
        theme = theme_match.group(1) if theme_match else "hospital"
        seed = int(seed_match.group(1)) if seed_match else 1

        if self.mode == "always_bad" or (self.mode == "bad_first" and self.calls == 1):
            bad_payload = {
                "scenario": {"title": "Broken Draft", "story": "Incomplete draft.", "theme": theme},
                "layers": [{"type": "nonexistent_layer", "params": {}}],
                "clues": [],
                "hints": ["too short"],
                "writeup": {"steps": []},
                "difficulty_claim": difficulty,
            }
            return LLMResponse(
                raw_text=json.dumps(bad_payload),
                latency_ms=3,
                prompt_tokens=120,
                completion_tokens=60,
                provider=self.name,
                model=self.model,
            )

        # Delegate to deterministic per-template design builder
        from ..designs import fallback_design_for_template

        design = fallback_design_for_template(tpl_id, seed=seed + 1000, difficulty=difficulty, theme=theme)
        design["scenario"]["story"] = f"{design['scenario']['story']} (Designed via MockLLM)."
        return LLMResponse(
            raw_text=json.dumps(design),
            latency_ms=4,
            prompt_tokens=220,
            completion_tokens=180,
            provider=self.name,
            model=self.model,
        )
