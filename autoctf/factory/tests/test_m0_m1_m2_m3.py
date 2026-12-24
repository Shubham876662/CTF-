"""Acceptance tests for Milestones M0, M1, M2, and M3."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
import yaml
from autoctf_factory.compiler import compile_template, solve_template
from autoctf_factory.designs import fallback_design_for_template
from autoctf_factory.flags import FLAG_PATTERN, check_flag, digest_flag, make_flag
from autoctf_factory.llm import MockLLM, get_llm_provider
from autoctf_factory.pipeline import run_generation_pipeline
from autoctf_factory.scanner import scan_text_for_leaks
from autoctf_factory.seeds import is_safe_identifier, seeded_rng
from autoctf_factory.selector import (
    SelectionRequest,
    TemplateSelectionError,
    discover_templates,
    select_templates,
)
from autoctf_factory.validator import DesignValidationError, validate_design
from blocks.crypto import AFFINE_A, ALPHABET_LOWER, BLOCKS

ROOT = Path(__file__).resolve().parents[2]
TEMPLATES_DIR = ROOT / "factory" / "templates"


def test_m0_contracts_parse():
    openapi = yaml.safe_load((ROOT / "openapi.yaml").read_text(encoding="utf-8"))
    assert openapi["openapi"] == "3.1.0"
    assert "/admin/generate" in openapi["paths"]
    spec_schema = json.loads((ROOT / "factory" / "schemas" / "spec.schema.json").read_text(encoding="utf-8"))
    qr_schema = json.loads((ROOT / "factory" / "schemas" / "quality_report.schema.json").read_text(encoding="utf-8"))
    assert "id" in spec_schema["required"]
    assert "validation_status" in qr_schema["required"]


def test_m1_flags_and_scanner():
    secret = b"test-server-secret"
    f1 = make_flag(secret, "team-a", "chl-1", "nonce-1")
    f2 = make_flag(secret, "team-b", "chl-1", "nonce-1")
    assert FLAG_PATTERN.match(f1)
    assert f1 != f2
    d1 = digest_flag(f1)
    assert check_flag(f1, d1)
    assert not check_flag(f2, d1)
    assert not check_flag("CTF{wrong}", d1)

    leaks_plain = scan_text_for_leaks(f"hint: {f1}", f1)
    assert leaks_plain
    leaks_hex = scan_text_for_leaks(f1.encode().hex(), f1)
    assert leaks_hex
    assert is_safe_identifier("audit_vault_12", allow_common=False)
    assert not is_safe_identifier("select", allow_common=False)
    assert not is_safe_identifier("bad-name!")


def test_m1_selector_determinism_and_constraints():
    catalog = discover_templates(TEMPLATES_DIR)
    res1 = select_templates(catalog, SelectionRequest(category="crypto", difficulty="medium", theme="hospital", count=2, seed=42))
    res2 = select_templates(catalog, SelectionRequest(category="crypto", difficulty="medium", theme="hospital", count=2, seed=42))
    assert [t.id for t in res1.templates] == [t.id for t in res2.templates]
    assert not res1.theme_fallback_used

    fb = select_templates(catalog, SelectionRequest(category="crypto", difficulty="medium", theme="space_station", count=1, seed=42))
    assert fb.theme_fallback_used

    with pytest.raises(TemplateSelectionError, match="unmatched constraint"):
        select_templates(catalog, SelectionRequest(category="pwn", difficulty="easy"))


@pytest.mark.parametrize("name", list(BLOCKS.keys()))
def test_m2_all_12_crypto_blocks_roundtrip_200(name: str):
    rng = seeded_rng(100)
    block = BLOCKS[name]
    letters = list(ALPHABET_LOWER)
    for _ in range(200):
        sample = "".join(rng.choice("abcXYZ 019{}_-") for _ in range(rng.randint(4, 38)))
        rng.shuffle(letters)
        params = {
            "shift": rng.randint(1, 25),
            "key": "cardiology",
            "byte": rng.randint(1, 254),
            "a": rng.choice(AFFINE_A),
            "b": rng.randint(0, 25),
            "rails": rng.randint(2, 5),
            "alphabet": "".join(letters),
        }
        encoded = block["enc"](sample, params)
        decoded = block["dec"](encoded, params)
        assert decoded == sample


@pytest.mark.parametrize("template_id,difficulties", [
    ("layered_cipher", ["easy", "medium", "hard"]),
    ("weak_rsa", ["medium", "hard"]),
    ("substitution_xor", ["easy", "medium"]),
])
def test_m2_crypto_50_seed_release(tmp_path: Path, template_id: str, difficulties: list[str]):
    catalog = {t.id: t for t in discover_templates(TEMPLATES_DIR)}
    tpl = catalog[template_id]
    test_flag = make_flag(b"release-secret", "test-team", template_id, "0")
    for diff in difficulties:
        for mode in ("fallback", "mock"):
            llm = None if mode == "fallback" else MockLLM("good")
            for seed in range(50):
                theme = ["hospital", "school", "bank"][seed % 3]
                res = run_generation_pipeline(
                    template=tpl,
                    seed=seed + 1,
                    difficulty=diff,
                    theme=theme,
                    test_flag=test_flag,
                    artifacts_root=tmp_path / f"{template_id}_{diff}_{mode}_{seed}",
                    llm=llm,
                )
                assert res.quality_report["validation_status"] == "pending_review"
                assert res.quality_report["solvability"]["passed"]
                assert res.quality_report["correctness"]["passed"]


def test_m2_reproducibility_and_per_team_artifacts(tmp_path: Path):
    catalog = {t.id: t for t in discover_templates(TEMPLATES_DIR)}
    tpl = catalog["layered_cipher"]
    flag_a = make_flag(b"s", "team-alpha", "layered_cipher", "1")
    flag_b = make_flag(b"s", "team-beta", "layered_cipher", "1")
    design = fallback_design_for_template("layered_cipher", seed=15, difficulty="hard", theme="hospital")

    d1 = tmp_path / "run1"
    d2 = tmp_path / "run2"
    d3 = tmp_path / "run3"
    compile_template(tpl.path, design, flag_a, d1, 15)
    compile_template(tpl.path, design, flag_a, d2, 15)
    compile_template(tpl.path, design, flag_b, d3, 15)

    assert (d1 / "challenge.txt").read_bytes() == (d2 / "challenge.txt").read_bytes()
    assert (d1 / "challenge.txt").read_bytes() != (d3 / "challenge.txt").read_bytes()
    assert solve_template(tpl.path, d1, design)[0] == flag_a
    assert solve_template(tpl.path, d3, design)[0] == flag_b


def test_m3_llm_repair_and_fallback(tmp_path: Path):
    catalog = {t.id: t for t in discover_templates(TEMPLATES_DIR)}
    tpl = catalog["layered_cipher"]
    test_flag = make_flag(b"s", "t", "layered_cipher", "0")

    repaired = run_generation_pipeline(
        template=tpl,
        seed=5,
        difficulty="medium",
        theme="bank",
        test_flag=test_flag,
        artifacts_root=tmp_path / "repaired",
        llm=MockLLM("bad_first"),
    )
    assert repaired.design_source == "llm_repaired"
    assert repaired.quality_report["validation_status"] == "pending_review"
    assert len(repaired.llm_calls) == 2

    for mode in ("always_bad", "bad_json", "down"):
        fb = run_generation_pipeline(
            template=tpl,
            seed=5,
            difficulty="hard",
            theme="school",
            test_flag=test_flag,
            artifacts_root=tmp_path / f"fb_{mode}",
            llm=MockLLM(mode),
        )
        assert fb.design_source == "fallback"
        assert fb.quality_report["validation_status"] == "pending_review"

    assert isinstance(get_llm_provider("mock"), MockLLM)

    bad_d = fallback_design_for_template("layered_cipher", seed=3, difficulty="medium", theme="hospital")
    bad_d["clues"] = []
    with pytest.raises(DesignValidationError):
        validate_design("layered_cipher", bad_d, "medium", test_flag)
