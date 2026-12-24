"""Acceptance tests for M4 (Web slice), M5 (Quality Hard Gates), and M8 (Misc/Forensics/Reverse)."""

from __future__ import annotations

from pathlib import Path

import pytest
from autoctf_factory.flags import make_flag
from autoctf_factory.llm import MockLLM
from autoctf_factory.pipeline import run_generation_pipeline
from autoctf_factory.quality import evaluate_quality
from autoctf_factory.selector import discover_templates

ROOT = Path(__file__).resolve().parents[2]
TEMPLATES_DIR = ROOT / "factory" / "templates"


@pytest.mark.parametrize("template_id,difficulty", [
    ("sqli_login", "easy"),
    ("sqli_login", "medium"),
    ("sqli_union_search", "hard"),
    ("idor_notes", "easy"),
    ("idor_notes", "medium"),
    ("idor_notes", "hard"),
    ("jwt_weak_secret", "medium"),
    ("jwt_weak_secret", "hard"),
])
def test_m4_web_templates_live_subprocess_and_checks(tmp_path: Path, template_id: str, difficulty: str):
    catalog = {t.id: t for t in discover_templates(TEMPLATES_DIR)}
    tpl = catalog[template_id]
    test_flag = make_flag(b"web-test-secret", "test-team", template_id, difficulty)

    for seed in (1, 2, 3):
        res = run_generation_pipeline(
            template=tpl,
            seed=seed,
            difficulty=difficulty,
            theme=["hospital", "school", "bank"][seed % 3],
            test_flag=test_flag,
            artifacts_root=tmp_path / f"{template_id}_{difficulty}_{seed}",
            llm=MockLLM("good"),
        )
        assert res.quality_report["validation_status"] == "pending_review"
        assert res.quality_report["correctness"]["passed"]
        assert res.quality_report["solvability"]["passed"]


def test_m4_web_xss_escaping(tmp_path: Path):
    catalog = {t.id: t for t in discover_templates(TEMPLATES_DIR)}
    tpl = catalog["sqli_login"]
    test_flag = make_flag(b"s", "t", "sqli", "1")
    res = run_generation_pipeline(
        template=tpl,
        seed=1,
        difficulty="easy",
        theme="hospital",
        test_flag=test_flag,
        artifacts_root=tmp_path / "xss_check",
        llm=MockLLM("good"),
    )
    app_src = (tmp_path / "xss_check" / "challenges" / res.challenge_id / "app.py").read_text(encoding="utf-8")
    assert "escape(" in app_src
    assert test_flag not in app_src


def test_guard_web_challenges_complete_and_solver_proven(tmp_path: Path):
    """Guard: every Web challenge must output full runnable files, solver proof, and distinct seed variants."""
    catalog = {t.id: t for t in discover_templates(TEMPLATES_DIR)}
    required = ("app.py", "seed_data.json", "requirements.txt", "Dockerfile", "README_player.md", "design.json", "solve.py")

    seen_apps: dict[str, str] = {}
    for tpl_id, diff in (("sqli_login", "easy"), ("sqli_union_search", "hard"), ("idor_notes", "medium"), ("jwt_weak_secret", "medium")):
        tpl = catalog[tpl_id]
        test_flag = make_flag(b"guard-secret", "guard-team", tpl_id, diff)
        r1 = run_generation_pipeline(
            template=tpl,
            seed=11,
            difficulty=diff,
            theme="hospital",
            test_flag=test_flag,
            artifacts_root=tmp_path / f"{tpl_id}_1",
            llm=MockLLM("good"),
        )
        r2 = run_generation_pipeline(
            template=tpl,
            seed=29,
            difficulty=diff,
            theme="bank",
            test_flag=test_flag,
            artifacts_root=tmp_path / f"{tpl_id}_2",
            llm=MockLLM("good"),
        )
        ch_dir = tmp_path / f"{tpl_id}_1" / "challenges" / r1.challenge_id
        for fname in required:
            assert (ch_dir / fname).exists(), f"{tpl_id} missing {fname}"
            assert fname in r1.compiled["files"]
        assert r1.quality_report["solvability"]["passed"] is True
        assert r1.quality_report["correctness"]["checks"].get("shortcut_blocked") is True
        assert r1.quality_report["correctness"]["checks"].get("no_flag_in_source") is True
        assert r1.quality_report["correctness"]["checks"].get("dockerfile_nonroot_no_flag") is True
        assert r1.quality_report["image_digest"]
        assert r1.design_source in ("llm", "llm_repaired", "fallback")

        app1 = (ch_dir / "app.py").read_text(encoding="utf-8")
        app2 = (tmp_path / f"{tpl_id}_2" / "challenges" / r2.challenge_id / "app.py").read_text(encoding="utf-8")
        assert app1 != app2, f"{tpl_id} produced identical apps for different seeds"
        seen_apps[tpl_id] = app1
    assert len(seen_apps) == 4


def test_m5_hard_gate_cannot_be_overridden():
    report = evaluate_quality(
        challenge_id="chl-bad",
        template_id="layered_cipher",
        template_version="1.0.0",
        seed=1,
        design_source="llm",
        design={
            "scenario": {"title": "Test", "story": "Clean story text here."},
            "hints": [
                "First helpful hint sentence.",
                "Second helpful hint sentence.",
                "Third helpful hint sentence.",
            ],
            "writeup": {"steps": ["step 1", "step 2"]},
        },
        test_flag="CTF{0123456789abcdef01234567}",
        checks_result={"files_present": True, "no_flag_in_source": True},
        solver_flag="CTF{wrong_flag_output}",
        solver_steps=["step 1", "step 2"],
    )
    assert report["total_score"] > 50.0
    assert report["solvability"]["passed"] is False
    assert report["validation_status"] == "rejected"


@pytest.mark.parametrize("template_id,difficulties", [
    ("encoding_chain", ["easy", "medium", "hard"]),
    ("archive_wordlist", ["medium"]),
    ("log_analysis", ["easy", "medium", "hard"]),
    ("image_metadata_hidden", ["medium", "hard"]),
    ("reverse_keycheck", ["easy", "medium"]),
    ("reverse_checksum", ["medium", "hard"]),
])
def test_m8_misc_forensics_reverse_templates(tmp_path: Path, template_id: str, difficulties: list[str]):
    catalog = {t.id: t for t in discover_templates(TEMPLATES_DIR)}
    tpl = catalog[template_id]
    test_flag = make_flag(b"m8-secret", "team-1", template_id, "0")
    for diff in difficulties:
        for seed in range(1, 11):
            res = run_generation_pipeline(
                template=tpl,
                seed=seed,
                difficulty=diff,
                theme=["hospital", "school", "bank"][seed % 3],
                test_flag=test_flag,
                artifacts_root=tmp_path / f"{template_id}_{diff}_{seed}",
                llm=MockLLM("good"),
            )
            assert res.quality_report["validation_status"] == "pending_review"
            assert res.quality_report["solvability"]["passed"]
            assert res.quality_report["correctness"]["passed"]
