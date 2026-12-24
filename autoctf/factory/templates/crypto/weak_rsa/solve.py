from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from blocks.crypto.rsa_math import fermat_factor, integer_nth_root, pollard_rho


def solve(target: Path, design: dict[str, Any]) -> tuple[str, list[str]]:
    data = json.loads((Path(target) / "rsa_params.json").read_text(encoding="utf-8"))
    n = int(data["n"])
    e = int(data["e"])
    c = int(data["c"])
    opt = design["structural_option"]

    if opt == "tiny_exponent" and e == 3:
        m = integer_nth_root(c, 3)
        steps = ["inspect e=3", "compute integer cube root of c", "decode big-endian bytes"]
    elif opt == "close_primes":
        p, q = fermat_factor(n)
        phi = (p - 1) * (q - 1)
        d = pow(e, -1, phi)
        m = pow(c, d, n)
        steps = ["inspect n", "apply Fermat factorization", "compute d and decrypt"]
    else:
        p = pollard_rho(n)
        q = n // p
        phi = (p - 1) * (q - 1)
        d = pow(e, -1, phi)
        m = pow(c, d, n)
        steps = ["inspect n", "factor small prime via Pollard rho", "compute d and decrypt"]

    raw = m.to_bytes((m.bit_length() + 7) // 8, "big")
    return raw.decode("utf-8"), steps
