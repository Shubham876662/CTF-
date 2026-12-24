"""Hybrid challenge generation pipeline: select -> design -> repair -> compile -> solve -> evaluate."""

from __future__ import annotations

import hashlib
import json
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from .compiler import check_template, compile_template, solve_template
from .designs import fallback_design_for_template
from .difficulty import estimate_difficulty
from .llm import LLMProvider, LLMUnavailableError, MockLLM
from .quality import evaluate_quality
from .selector import TemplateRecord
from .validator import DesignValidationError, validate_design

MAX_REPAIRS = 3
MAX_SEED_RETRIES = 3


@dataclass
class LLMCallLog:
    prompt_hash: str
    provider: str
    model: str
    latency_ms: int
    prompt_tokens: int
    completion_tokens: int
    schema_valid: bool


@dataclass
class GeneratedChallengeResult:
    challenge_id: str
    template_id: str
    template_version: str
    seed: int
    design_source: str
    repairs_used: int
    design: dict[str, Any]
    design_hash: str
    compiled: dict[str, Any]
    quality_report: dict[str, Any]
    difficulty_prediction: dict[str, Any]
    llm_calls: list[LLMCallLog] = field(default_factory=list)


def _build_prompts(
    template: TemplateRecord,
    difficulty: str,
    theme: str,
    seed: int,
    errors: list[str] | None = None,
) -> tuple[str, str]:
    system = (
        "You are the AutoCTF Challenge Designer. Output strict JSON only matching the template design schema. "
        "Do NOT write executable code or SQL/HTML/JS, do NOT include or guess any flag, and do NOT invent system settings."
    )
    user = (
        f"template_id={template.id}\n"
        f"category={template.category}\n"
        f"difficulty={difficulty}\n"
        f"theme={theme}\n"
        f"seed={seed}\n"
        f"spec_rules={json.dumps(template.spec.get('difficulty', {}).get(difficulty, {}))}\n"
    )
    if errors:
        user += f"PREVIOUS_ERRORS={json.dumps(errors)}\nFix these errors and output full corrected JSON."
    return system, user


def acquire_design(
    *,
    template: TemplateRecord,
    seed: int,
    difficulty: str,
    theme: str,
    test_flag: str,
    llm: LLMProvider | None,
) -> tuple[dict[str, Any], str, int, list[LLMCallLog]]:
    """Call LLM designer with <=3 repair rounds; always fall back cleanly to FallbackDesigner."""
    schema_path = template.path / "design.schema.json"
    schema = json.loads(schema_path.read_text(encoding="utf-8")) if schema_path.exists() else None
    calls: list[LLMCallLog] = []

    if llm is not None:
        errors: list[str] | None = None
        for attempt in range(MAX_REPAIRS + 1):
            system_p, user_p = _build_prompts(template, difficulty, theme, seed, errors)
            prompt_hash = hashlib.sha256(f"{system_p}\n{user_p}".encode()).hexdigest()[:16]
            try:
                resp = llm.generate_json(system_p, user_p, schema or {})
                parsed = json.loads(resp.raw_text)
                validate_design(template.id, parsed, difficulty, test_flag, schema=schema)
                calls.append(
                    LLMCallLog(
                        prompt_hash=prompt_hash,
                        provider=resp.provider,
                        model=resp.model,
                        latency_ms=resp.latency_ms,
                        prompt_tokens=resp.prompt_tokens,
                        completion_tokens=resp.completion_tokens,
                        schema_valid=True,
                    )
                )
                source = "llm" if attempt == 0 else "llm_repaired"
                return parsed, source, attempt, calls
            except LLMUnavailableError:
                calls.append(
                    LLMCallLog(
                        prompt_hash=prompt_hash,
                        provider=getattr(llm, "name", "unknown"),
                        model=getattr(llm, "model", "unknown"),
                        latency_ms=0,
                        prompt_tokens=0,
                        completion_tokens=0,
                        schema_valid=False,
                    )
                )
                break
            except DesignValidationError as exc:
                errors = exc.errors
                calls.append(
                    LLMCallLog(
                        prompt_hash=prompt_hash,
                        provider=getattr(llm, "name", "unknown"),
                        model=getattr(llm, "model", "unknown"),
                        latency_ms=0,
                        prompt_tokens=0,
                        completion_tokens=0,
                        schema_valid=False,
                    )
                )
            except (json.JSONDecodeError, ValueError, TypeError) as exc:
                errors = [f"invalid JSON: {exc}"]
                calls.append(
                    LLMCallLog(
                        prompt_hash=prompt_hash,
                        provider=getattr(llm, "name", "unknown"),
                        model=getattr(llm, "model", "unknown"),
                        latency_ms=0,
                        prompt_tokens=0,
                        completion_tokens=0,
                        schema_valid=False,
                    )
                )

    fb = fallback_design_for_template(template.id, seed=seed, difficulty=difficulty, theme=theme)
    validate_design(template.id, fb, difficulty, test_flag, schema=schema)
    return fb, "fallback", MAX_REPAIRS if llm is not None else 0, calls


def run_generation_pipeline(
    *,
    template: TemplateRecord,
    seed: int,
    difficulty: str,
    theme: str,
    test_flag: str,
    artifacts_root: Path,
    llm: LLMProvider | None = None,
    challenge_id: str | None = None,
    existing_hashes: set[str] | None = None,
    existing_stories: list[str] | None = None,
) -> GeneratedChallengeResult:
    """Execute end-to-end hybrid generation, compilation, solver proof, and 5D quality evaluation."""
    cid = challenge_id or f"chl-{uuid.uuid4().hex[:10]}"
    eff_llm = llm if llm is not None else MockLLM(mode="good")

    last_result: GeneratedChallengeResult | None = None
    for seed_offset in range(MAX_SEED_RETRIES):
        cur_seed = seed + seed_offset
        design, source, repairs, call_logs = acquire_design(
            template=template,
            seed=cur_seed,
            difficulty=difficulty,
            theme=theme,
            test_flag=test_flag,
            llm=eff_llm,
        )
        design_json = json.dumps(design, sort_keys=True)
        design_hash = hashlib.sha256(design_json.encode("utf-8")).hexdigest()

        designs_dir = artifacts_root / "designs"
        designs_dir.mkdir(parents=True, exist_ok=True)
        (designs_dir / f"{cid}.json").write_text(json.dumps(design, indent=2), encoding="utf-8")

        out_dir = artifacts_root / "challenges" / cid
        compiled = compile_template(template.path, design, test_flag, out_dir, cur_seed)

        target = compiled.get("solve_target", out_dir)
        checks_res = check_template(template.path, target, design, test_flag)
        solver_flag: str | None = None
        solver_steps: list[str] = []
        try:
            solver_flag, solver_steps = solve_template(template.path, target, design, test_flag=test_flag)
        except Exception as exc:
            checks_res["solver_exception"] = False
            solver_steps = [f"error:{exc}"]

        qreport = evaluate_quality(
            challenge_id=cid,
            template_id=template.id,
            template_version=template.version,
            seed=cur_seed,
            design_source=source,
            design=design,
            test_flag=test_flag,
            checks_result=checks_res,
            solver_flag=solver_flag,
            solver_steps=solver_steps,
            image_digest=compiled.get("image_digest"),
            existing_hashes=existing_hashes,
            existing_stories=existing_stories,
        )
        diff_pred = estimate_difficulty(template.id, design, difficulty)
        if diff_pred["warning"]:
            qreport["difficulty_warning"] = diff_pred["warning"]

        result = GeneratedChallengeResult(
            challenge_id=cid,
            template_id=template.id,
            template_version=template.version,
            seed=cur_seed,
            design_source=source,
            repairs_used=repairs,
            design=design,
            design_hash=design_hash,
            compiled=compiled,
            quality_report=qreport,
            difficulty_prediction=diff_pred,
            llm_calls=call_logs,
        )
        last_result = result
        if qreport["validation_status"] == "pending_review":
            return result

    assert last_result is not None
    return last_result
