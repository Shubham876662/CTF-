"""Template loader, deterministic compiler wrapper, and AST allowlist guard."""

from __future__ import annotations

import ast
import hashlib
import importlib.util
import json
from pathlib import Path
from typing import Any

from .scanner import scan_text_for_leaks

REQUIRED_WEB_FILES = (
    "app.py",
    "seed_data.json",
    "requirements.txt",
    "Dockerfile",
    "README_player.md",
    "design.json",
    "solve.py",
)

ALLOWED_AST_MODULES = {"math", "datetime", "json"}
FORBIDDEN_NAMES = {"os", "subprocess", "socket", "open", "eval", "exec", "__import__", "compile"}


def ast_check_code_slot(source: str) -> list[str]:
    """Phase-2 AST allow-list check for optional LLM decoy code slots."""
    violations: list[str] = []
    try:
        tree = ast.parse(source)
    except SyntaxError as exc:
        return [f"syntax error: {exc}"]

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name not in ALLOWED_AST_MODULES:
                    violations.append(f"disallowed import: {alias.name}")
        elif isinstance(node, ast.ImportFrom):
            if node.module not in ALLOWED_AST_MODULES:
                violations.append(f"disallowed import-from: {node.module}")
        elif isinstance(node, ast.Name) and node.id in FORBIDDEN_NAMES:
            violations.append(f"forbidden symbol: {node.id}")
        elif (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Name)
            and node.func.id in FORBIDDEN_NAMES
        ):
            violations.append(f"forbidden call: {node.func.id}")
    return violations


def load_template_module(template_dir: Path, filename: str) -> Any:
    """Dynamically load a template's compile.py, solve.py, or checks.py."""
    mod_path = template_dir / filename
    if not mod_path.exists():
        raise FileNotFoundError(f"Missing template module: {mod_path}")
    unique_name = f"autoctf_tpl_{template_dir.parent.name}_{template_dir.name}_{filename[:-3]}"
    spec = importlib.util.spec_from_file_location(unique_name, mod_path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load {mod_path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _finalize_web_bundle(
    template_dir: Path,
    design: dict[str, Any],
    output_dir: Path,
    compiled: dict[str, Any],
) -> dict[str, Any]:
    """Ensure every compiled Web challenge outputs seed_data.json, README_player.md, design.json, solve.py, and image_digest."""
    sc = design.get("scenario", {})
    title = sc.get("title") or sc.get("site_name") or template_dir.name
    story = sc.get("story", "")
    routes = design.get("routes", [])

    seed_payload = {
        "template_id": template_dir.name,
        "structural_option": design.get("structural_option"),
        "scenario": sc,
        "entities": design.get("entities") or design.get("idor") or design.get("jwt") or {},
        "routes": routes,
    }
    (output_dir / "seed_data.json").write_text(
        json.dumps(seed_payload, indent=2, sort_keys=True),
        encoding="utf-8",
    )

    routes_md = "\n".join(f"- `{r.get('path', '/')}` ({r.get('kind', 'route')})" for r in routes) or "- `/`"
    readme = (
        f"# {title}\n\n"
        f"{story}\n\n"
        f"## Environment & Flag Format\n"
        f"- Container port: `5000` (reads `PORT` and `FLAG` from runtime environment variables)\n"
        f"- Dynamic flag format: `CTF{{...}}`\n\n"
        f"## Application Routes\n"
        f"{routes_md}\n"
    )
    (output_dir / "README_player.md").write_text(readme, encoding="utf-8")
    (output_dir / "design.json").write_text(
        json.dumps(design, indent=2, sort_keys=True),
        encoding="utf-8",
    )
    solve_src = template_dir / "solve.py"
    if solve_src.exists():
        (output_dir / "solve.py").write_text(solve_src.read_text(encoding="utf-8"), encoding="utf-8")

    files = list(compiled.get("files", []))
    for extra in ("seed_data.json", "README_player.md", "design.json", "solve.py"):
        if extra not in files and (output_dir / extra).exists():
            files.append(extra)
    compiled["files"] = files

    if not compiled.get("image_digest"):
        # Content fingerprint of the compiled sources in valid Docker digest
        # format (sha256: + 64 hex chars). Note: no registry build/push pipeline
        # exists yet, so this is a source fingerprint, not a pushed-image digest.
        digest_src = "".join(
            (output_dir / name).read_text(encoding="utf-8", errors="replace")
            for name in ("app.py", "Dockerfile", "requirements.txt")
            if (output_dir / name).exists()
        )
        compiled["image_digest"] = f"sha256:{hashlib.sha256(digest_src.encode('utf-8')).hexdigest()}"
    return compiled


def compile_template(
    template_dir: Path,
    design: dict[str, Any],
    flag: str,
    output_dir: Path,
    seed: int,
) -> dict[str, Any]:
    """Compile design into challenge artifacts inside output_dir."""
    output_dir.mkdir(parents=True, exist_ok=True)
    mod = load_template_module(template_dir, "compile.py")
    compiled = mod.compile_challenge(design=design, flag=flag, output_dir=output_dir, seed=seed)
    if template_dir.parent.name == "web" or (output_dir / "app.py").exists():
        compiled = _finalize_web_bundle(template_dir, design, output_dir, compiled)
    return compiled


def solve_template(
    template_dir: Path,
    target: Any,
    design: dict[str, Any],
    test_flag: str | None = None,
) -> tuple[str, list[str]]:
    """Run the template's reference solver against compiled target."""
    import inspect

    mod = load_template_module(template_dir, "solve.py")
    sig = inspect.signature(mod.solve)
    if "test_flag" in sig.parameters and test_flag is not None:
        return mod.solve(target, design, test_flag=test_flag)
    return mod.solve(target, design)


def check_template(
    template_dir: Path,
    target: Any,
    design: dict[str, Any],
    test_flag: str,
) -> dict[str, bool]:
    """Run template-specific leak/shortcut/health checks if checks.py exists."""
    checks_path = template_dir / "checks.py"
    if not checks_path.exists():
        return {"files_present": True, "no_flag_leak": True}
    mod = load_template_module(template_dir, "checks.py")
    res = dict(mod.run_checks(target, design, test_flag))
    if template_dir.parent.name == "web" and isinstance(target, Path) and target.is_dir():
        res["files_present"] = all((target / name).exists() for name in REQUIRED_WEB_FILES)
        df_text = (target / "Dockerfile").read_text(encoding="utf-8") if (target / "Dockerfile").exists() else ""
        res["dockerfile_nonroot_no_flag"] = ("USER 10001" in df_text) and (test_flag not in df_text) and ("CTF{" not in df_text)
        leaks = []
        for fname in ("app.py", "seed_data.json", "requirements.txt", "Dockerfile", "README_player.md", "design.json"):
            fpath = target / fname
            if fpath.exists():
                leaks.extend(scan_text_for_leaks(fpath.read_text(encoding="utf-8", errors="replace"), test_flag))
        res["no_flag_in_source"] = len(leaks) == 0
    return res
