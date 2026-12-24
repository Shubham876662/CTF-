# How to Add a New AutoCTF Template (8-Step Guide)

## Team Ownership Split (4-Member Team)
- **Security / Docker Owner**: Builds Web templates and peer-reviews all templates for unintended easier paths.
- **Generation Engine Owner**: Maintains selector, validator, repair loop, crypto, and misc templates.
- **Backend Owner**: Maintains Forensics generators, FastAPI endpoints, job workers, and scoring DB.
- **Frontend & Evaluation Owner**: Integrates the separate React frontend via `openapi.yaml` and runs ablation/load measurements.

## 8 Steps to Add a Template
1. **Hand-build one working challenge** with a known deterministic solution.
2. **Separate variable vs fixed parts**: mark names, copy, layer order, or routes that vary, and lock the vulnerability sink and flag injection point.
3. **Write `design.schema.json`** describing only the variable DESIGN fields.
4. **Write Jinja2 templates (`*.j2`) with `autoescape` ON**; keep the vulnerable sink fixed and read `FLAG` from `os.environ["FLAG"]` for Docker challenges.
5. **Write `solve.py`** returning `(recovered_flag, steps_list)` derived solely from the design.
6. **Write `hints.yaml`** with 3 progressive hint levels aligned to `steps_list`.
7. **Write `checks.py` and run `release_test.py`**: verify 50 seeds x every supported difficulty pass both correctness and solvability gates.
8. **Peer review**: a second engineer confirms no unintended shortcut exists before setting `status: active` in `spec.yaml`.

## Worked Example Folder Layout
```text
factory/templates/web/sqli_login/
  spec.yaml
  design.schema.json
  app.py.j2
  Dockerfile.j2
  compile.py
  solve.py
  checks.py
  hints.yaml
```
