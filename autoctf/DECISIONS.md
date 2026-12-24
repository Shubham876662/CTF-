# AutoCTF Engineering Decisions Log

## D-001: Separate Backend/Factory/Runner Root (`e:\CTF\autoctf\`)
- **Decision**: Place the entire backend, challenge factory, templates, restricted runner, and infra in `e:\CTF\autoctf\` without touching `e:\CTF\frontend\`.
- **Reason**: User explicitly requested strict separation from the existing frontend while preserving clean OpenAPI + CORS contracts for future integration.

## D-002: Hybrid Design-Compiler-Solver Pattern
- **Decision**: LLMs output a strict JSON `DESIGN` validated against `design.schema.json` + semantic validators; deterministic Jinja2 compilers build artifacts; template reference solvers verify solvability with a `TEST` flag before admin approval.
- **Reason**: Prevents LLMs from generating broken or insecure code, eliminates flag leakage, and guarantees reproducibility when storing accepted designs.

## D-003: Flag Generation & Storage
- **Decision**: Per-team dynamic flags use `CTF{<24 hex chars>}` derived via `HMAC-SHA256(FLAG_HMAC_SECRET, team_id|challenge_id|instance_nonce)` and only SHA-256 digests are persisted in `instance_flags`. Comparison uses `hmac.compare_digest`.
- **Reason**: Prevents flag sharing across teams, avoids plaintext flags in DB or Docker images, and resists timing attacks.

## D-004: Two-Host Docker Runner Isolation
- **Decision**: Platform API (`backend/`) never mounts `/var/run/docker.sock`. Only `runner/` communicates with Docker on the challenge host using service-key signed HTTP requests and approved image digests.
- **Reason**: Limits blast radius if the public API is compromised and enforces non-root, CPU/RAM/PID limits, per-team networks, and TTL cleanup.

## D-005: MockLLM Default for CI & Offline Verification
- **Decision**: `LLM_PROVIDER` defaults to `mock` (`MockLLM`) with deterministic seeded behavior and deliberate failure modes (`bad_first`, `always_bad`, `bad_json`, `down`), while `ollama` and `gemini` are selectable via env vars.
- **Reason**: Enables offline, zero-cost, reproducible CI and 50-seed release testing across all templates.

## D-006: Initial Quality Weights & Hard Gates
- **Decision**: Technical correctness (25%) and solvability (30%) act as mandatory hard gates; clarity (20%), creativity (10%), and write-up quality (15%) form advisory/review scores that can never override a failed gate.
- **Reason**: Ensures unsolvable or leaking challenges never reach `pending_review` regardless of prose quality.
