"""Design -> validate (repair loop) -> compile -> reference solve. LLM never sees the real flag."""
import json, hashlib
from blocks import BLOCKS
from design import validate, DesignError
from designers import fallback_design

MAX_REPAIRS = 3

def compile_challenge(design, flag):
    """Deterministic: apply layers in order to the (per-team) flag."""
    text = flag
    for L in design["layers"]: text = BLOCKS[L["type"]]["enc"](text, L["params"])
    sc = design["scenario"]
    readme = f"# {sc['title']}\n\n{sc['story']}\n\n" + "\n".join(f"- {c['text']}" for c in design["clues"]) + "\n\nTask: recover the flag from challenge.txt.\n"
    return {"challenge.txt": text, "README_player.md": readme}

def solve(design, challenge_text):
    """Reference solver derived from the design: undo layers in reverse order. Returns (flag, steps)."""
    text, steps = challenge_text, []
    for L in reversed(design["layers"]):
        text = BLOCKS[L["type"]]["dec"](text, L["params"]); steps.append(L["type"])
    return text, steps

def get_design(llm, seed, difficulty, theme, test_flag):
    """Returns (design, source, repairs). Never raises: falls back if the LLM fails."""
    errors = None
    if llm is not None:
        for attempt in range(MAX_REPAIRS + 1):
            try:
                raw = llm.design(seed, difficulty, theme, errors)
                d = json.loads(raw) if isinstance(raw, str) else raw
                validate(d, difficulty, test_flag)
                return d, ("llm" if attempt == 0 else "llm_repaired"), attempt
            except DesignError as ex: errors = ex.errors
            except (ValueError, ConnectionError, TimeoutError) as ex: errors = [str(ex)]
            if isinstance(errors, list) and any("unavailable" in x for x in errors): break
    d = fallback_design(seed, difficulty, theme); validate(d, difficulty, test_flag)
    return d, "fallback", MAX_REPAIRS

def generate(seed, difficulty, theme, llm=None, test_flag="CTF{0123456789abcdef01234567}"):
    design, source, repairs = get_design(llm, seed, difficulty, theme, test_flag)
    files = compile_challenge(design, test_flag)
    got, steps = solve(design, files["challenge.txt"])
    solvable = got == test_flag
    writeup_ok = len(design["writeup"]["steps"]) == len(steps)
    report = {"seed": seed, "difficulty": difficulty, "design_source": source, "repairs": repairs, "solvability": solvable, "writeup_matches_trace": writeup_ok,
              "correctness": all(k in files for k in ("challenge.txt", "README_player.md")) and test_flag not in "".join(files.values()),
              "design_hash": hashlib.sha256(json.dumps(design, sort_keys=True).encode()).hexdigest()[:12]}
    report["gates_passed"] = report["solvability"] and report["correctness"] and writeup_ok
    return design, files, report
