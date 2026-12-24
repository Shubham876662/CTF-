"""RSA helpers for weak_rsa challenges (small primes, close primes/Fermat, tiny exponent)."""

from __future__ import annotations

import math
import random

from sympy import isprime, nextprime


def generate_prime_bits(rng: random.Random, bits: int) -> int:
    low = 1 << (bits - 1)
    high = (1 << bits) - 1
    candidate = rng.randint(low, high) | 1
    return int(nextprime(candidate))


def generate_close_primes(rng: random.Random, bits: int, delta_max: int = 5000) -> tuple[int, int]:
    p = generate_prime_bits(rng, bits)
    offset = rng.randint(2, delta_max)
    q = int(nextprime(p + offset))
    while q == p:
        q = int(nextprime(q + 2))
    return p, q


def fermat_factor(n: int) -> tuple[int, int]:
    a = math.isqrt(n)
    if a * a < n:
        a += 1
    for _ in range(200_000):
        b2 = a * a - n
        b = math.isqrt(b2)
        if b * b == b2:
            return a - b, a + b
        a += 1
    raise ValueError("Fermat factorization exceeded bound")


def pollard_rho(n: int) -> int:
    if n % 2 == 0:
        return 2
    if isprime(n):
        return n
    for c in range(1, 30):
        x, y, d = 2 + c, 2 + c, 1
        steps = 0
        while d == 1 and steps < 50_000:
            x = (x * x + c) % n
            y = (y * y + c) % n
            y = (y * y + c) % n
            d = math.gcd(abs(x - y), n)
            steps += 1
        if 1 < d < n:
            return d
    raise ValueError("Pollard rho failed")


def integer_nth_root(val: int, n: int) -> int:
    lo, hi = 0, val
    while lo <= hi:
        mid = (lo + hi) // 2
        p = pow(mid, n)
        if p == val:
            return mid
        if p < val:
            lo = mid + 1
        else:
            hi = mid - 1
    return hi
