"""JSON Schema and semantic design validator across all template categories."""

from __future__ import annotations

from typing import Any

import jsonschema
from blocks.crypto import AFFINE_A, BLOCKS

from .designs import CRYPTO_RULES, _is_degenerate_crypto_layers
from .scanner import scan_text_for_leaks
from .seeds import is_safe_identifier


class DesignValidationError(ValueError):
    def __init__(self, errors: list[str]) -> None:
        super().__init__("; ".join(errors))
        self.errors = errors


def _collect_all_text(design: dict[str, Any]) -> list[str]:
    texts: list[str] = []
    sc = design.get("scenario", {})
    texts.extend([str(sc.get("title") or sc.get("site_name") or ""), str(sc.get("story", ""))])
    texts.extend(str(h) for h in design.get("hints", []))
    texts.extend(str(s) for s in design.get("writeup", {}).get("steps", []))
    for c in design.get("clues", []):
        texts.append(str(c.get("text", "")))
    return texts


def _validate_common_prose(design: dict[str, Any], flag: str, errors: list[str]) -> None:
    sc = design.get("scenario")
    has_heading = isinstance(sc, dict) and (isinstance(sc.get("title"), str) or isinstance(sc.get("site_name"), str))
    if not has_heading or not isinstance(sc.get("story"), str):
        errors.append("scenario must include title/site_name and story strings")

    hints = design.get("hints", [])
    if not isinstance(hints, list) or len(hints) != 3:
        errors.append("hints must contain exactly 3 items")
    else:
        for i, h in enumerate(hints):
            sentence_count = len([seg for seg in str(h).replace("...", "").split(".") if seg.strip()])
            if not isinstance(h, str) or not (10 <= len(h) <= 280) or sentence_count > 3:
                errors.append(f"hint[{i}] must be 1 to 2 sentences (10..280 chars)")

    wu = design.get("writeup", {})
    if not isinstance(wu, dict) or not isinstance(wu.get("steps"), list) or len(wu["steps"]) == 0:
        errors.append("writeup.steps must be a non-empty list")

    for text in _collect_all_text(design):
        leaks = scan_text_for_leaks(text, flag)
        if leaks:
            errors.extend(leaks)
            break


def validate_design(
    template_id: str,
    design: dict[str, Any],
    difficulty: str,
    test_flag: str,
    schema: dict[str, Any] | None = None,
) -> bool:
    """Validate DESIGN against JSON schema + template-specific semantic rules."""
    errors: list[str] = []

    if schema:
        try:
            jsonschema.validate(instance=design, schema=schema)
        except jsonschema.ValidationError as exc:
            errors.append(f"schema error: {exc.message}")

    _validate_common_prose(design, test_flag, errors)

    if template_id == "layered_cipher":
        rule = CRYPTO_RULES[difficulty]
        layers = design.get("layers", [])
        clues = design.get("clues", [])
        if not (rule["min"] <= len(layers) <= rule["max"]):
            errors.append(f"layer count {len(layers)} not in {rule['min']}..{rule['max']} for {difficulty}")
        keyed_count = 0
        for i, layer in enumerate(layers):
            btype = layer.get("type")
            if btype not in BLOCKS:
                errors.append(f"layers[{i}] unknown type {btype!r}")
                continue
            if btype not in rule["allowed"]:
                errors.append(f"layers[{i}] type {btype} not allowed for {difficulty}")
            params = layer.get("params", {})
            for req_p in BLOCKS[btype]["params"]:
                if req_p not in params:
                    errors.append(f"layers[{i}] missing param {req_p}")
            if btype == "caesar" and not (1 <= int(params.get("shift", 0)) <= 25):
                errors.append(f"layers[{i}] caesar shift must be 1..25")
            if btype == "affine" and (
                int(params.get("a", 0)) not in AFFINE_A or not (0 <= int(params.get("b", -1)) <= 25)
            ):
                errors.append(f"layers[{i}] affine invalid parameters")
            if BLOCKS[btype]["keyed"]:
                keyed_count += 1
                param_key = BLOCKS[btype]["params"][0]
                key_val = str(params.get(param_key, ""))
                expected_path = f"layers[{i}].params.{param_key}"
                if not any(
                    c.get("reveals") == expected_path and key_val.lower() in str(c.get("text", "")).lower()
                    for c in clues
                ):
                    errors.append(f"no clue reveals {expected_path} and contains {key_val!r}")
        if keyed_count < rule["keyed_min"]:
            errors.append(f"need at least {rule['keyed_min']} keyed layer(s) for {difficulty}")
        if len({L.get("type") for L in layers}) < rule["distinct_min"]:
            errors.append(f"need at least {rule['distinct_min']} distinct layer types")
        if layers and _is_degenerate_crypto_layers(layers):
            errors.append("layers leave flag readable (degenerate combination)")
        if len(design.get("writeup", {}).get("steps", [])) != len(layers):
            errors.append("writeup.steps must match layer count")

    elif template_id in ("sqli_login", "sqli_union_search", "idor_notes", "jwt_weak_secret"):
        routes = design.get("routes", [])
        sinks = [r for r in routes if r.get("kind") == "primitive_sink"]
        if len(sinks) != 1:
            errors.append(f"web design must have exactly 1 primitive_sink route, got {len(sinks)}")
        entities = design.get("entities", {})
        for k, v in entities.items():
            relevant = isinstance(v, str) and ("table" in k or "column" in k or "user" in k)
            if relevant and not is_safe_identifier(v, allow_common=k != "secret_table"):
                errors.append(f"unsafe identifier {k}={v!r}")
        if template_id == "jwt_weak_secret":
            jwt_cfg = design.get("jwt", {})
            opt = design.get("structural_option")
            if opt == "alg_none" and not jwt_cfg.get("allow_alg_none"):
                errors.append("alg_none option requires jwt.allow_alg_none=true")
            if opt == "wordlist_secret" and jwt_cfg.get("allow_alg_none"):
                errors.append("wordlist_secret and alg_none must not be mixed")

    elif template_id == "encoding_chain":
        layers = design.get("layers", [])
        if not (2 <= len(layers) <= 6):
            errors.append("encoding_chain requires 2 to 6 layers")
        if _is_degenerate_crypto_layers(layers):
            errors.append("encoding chain leaves flag readable")

    if errors:
        raise DesignValidationError(errors)
    return True
