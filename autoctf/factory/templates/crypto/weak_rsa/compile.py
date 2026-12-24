from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

from autoctf_factory.seeds import seeded_rng
from blocks.crypto.rsa_math import generate_close_primes, generate_prime_bits


def compile_challenge(
    design: dict[str, Any],
    flag: str,
    output_dir: Path,
    seed: int,
) -> dict[str, Any]:
    rng = seeded_rng(seed)
    opt = design["structural_option"]
    m = int.from_bytes(flag.encode("utf-8"), "big")

    if opt == "tiny_exponent":
        e = 3
        p = generate_prime_bits(rng, 360)
        while math.gcd(e, p - 1) != 1:
            p = generate_prime_bits(rng, 360)
        q = generate_prime_bits(rng, 360)
        while q == p or math.gcd(e, q - 1) != 1:
            q = generate_prime_bits(rng, 360)
    elif opt == "close_primes":
        e = 65537
        p, q = generate_close_primes(rng, 128, delta_max=800)
        while math.gcd(e, (p - 1) * (q - 1)) != 1:
            p, q = generate_close_primes(rng, 128, delta_max=800)
    else:
        # Unbalanced small prime factor p (18-bit) and large q (236-bit) so n > m and factoring is <1ms
        e = 65537
        p = generate_prime_bits(rng, 18)
        while math.gcd(e, p - 1) != 1:
            p = generate_prime_bits(rng, 18)
        q = generate_prime_bits(rng, 236)
        while q == p or math.gcd(e, q - 1) != 1:
            q = generate_prime_bits(rng, 236)

    n = p * q
    assert n > m, "RSA modulus must exceed message integer"
    c = pow(m, e, n)

    payload = {"n": str(n), "e": e, "c": str(c)}
    (output_dir / "rsa_params.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    sc = design["scenario"]
    (output_dir / "README_player.md").write_text(
        f"# {sc['title']}\n\n{sc['story']}\n\nTask: Recover the flag from rsa_params.json.\n",
        encoding="utf-8",
    )
    return {"files": ["rsa_params.json", "README_player.md"], "solve_target": output_dir}
