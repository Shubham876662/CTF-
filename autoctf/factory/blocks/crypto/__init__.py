"""12 tested cryptographic transform blocks with encode/decode property guarantees."""

from __future__ import annotations

import base64
import binascii
from collections.abc import Callable
from typing import Any

AFFINE_A = [3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25]
ALPHABET_LOWER = "abcdefghijklmnopqrstuvwxyz"


def _shift_char(ch: str, k: int) -> str:
    if ch.isascii() and ch.isalpha():
        base = ord("A") if ch.isupper() else ord("a")
        return chr((ord(ch) - base + k) % 26 + base)
    return ch


def caesar_enc(s: str, p: dict[str, Any]) -> str:
    shift = int(p["shift"])
    return "".join(_shift_char(c, shift) for c in s)


def caesar_dec(s: str, p: dict[str, Any]) -> str:
    shift = int(p["shift"])
    return "".join(_shift_char(c, -shift) for c in s)


def rot13_enc(s: str, p: dict[str, Any]) -> str:
    return caesar_enc(s, {"shift": 13})


def rot13_dec(s: str, p: dict[str, Any]) -> str:
    return caesar_dec(s, {"shift": 13})


def atbash_enc(s: str, p: dict[str, Any]) -> str:
    out: list[str] = []
    for c in s:
        if c.isascii() and c.isalpha():
            base = ord("A") if c.isupper() else ord("a")
            out.append(chr(base + 25 - (ord(c) - base)))
        else:
            out.append(c)
    return "".join(out)


def atbash_dec(s: str, p: dict[str, Any]) -> str:
    return atbash_enc(s, p)


def _vigenere(s: str, key: str, sign: int) -> str:
    if not key:
        raise ValueError("vigenere key must not be empty")
    out: list[str] = []
    i = 0
    for c in s:
        if c.isascii() and c.isalpha():
            k = ord(key[i % len(key)].lower()) - 97
            out.append(_shift_char(c, sign * k))
            i += 1
        else:
            out.append(c)
    return "".join(out)


def vigenere_enc(s: str, p: dict[str, Any]) -> str:
    return _vigenere(s, str(p["key"]), 1)


def vigenere_dec(s: str, p: dict[str, Any]) -> str:
    return _vigenere(s, str(p["key"]), -1)


def xor_single_enc(s: str, p: dict[str, Any]) -> str:
    k = int(p["byte"]) & 0xFF
    return bytes(b ^ k for b in s.encode("utf-8")).hex()


def xor_single_dec(s: str, p: dict[str, Any]) -> str:
    k = int(p["byte"]) & 0xFF
    raw = bytes.fromhex(s.strip())
    return bytes(b ^ k for b in raw).decode("utf-8")


def xor_repeating_enc(s: str, p: dict[str, Any]) -> str:
    key = str(p["key"]).encode("utf-8")
    if not key:
        raise ValueError("xor_repeating key must not be empty")
    raw = s.encode("utf-8")
    return bytes(b ^ key[i % len(key)] for i, b in enumerate(raw)).hex()


def xor_repeating_dec(s: str, p: dict[str, Any]) -> str:
    key = str(p["key"]).encode("utf-8")
    if not key:
        raise ValueError("xor_repeating key must not be empty")
    raw = bytes.fromhex(s.strip())
    return bytes(b ^ key[i % len(key)] for i, b in enumerate(raw)).decode("utf-8")


def b64_enc(s: str, p: dict[str, Any]) -> str:
    return base64.b64encode(s.encode("utf-8")).decode("ascii")


def b64_dec(s: str, p: dict[str, Any]) -> str:
    return base64.b64decode(s.strip().encode("ascii")).decode("utf-8")


def hex_enc(s: str, p: dict[str, Any]) -> str:
    return s.encode("utf-8").hex()


def hex_dec(s: str, p: dict[str, Any]) -> str:
    return bytes.fromhex(s.strip()).decode("utf-8")


def rev_enc(s: str, p: dict[str, Any]) -> str:
    return s[::-1]


def rev_dec(s: str, p: dict[str, Any]) -> str:
    return s[::-1]


def affine_enc(s: str, p: dict[str, Any]) -> str:
    a, b = int(p["a"]), int(p["b"])
    if a not in AFFINE_A:
        raise ValueError(f"affine 'a' must be coprime with 26, got {a}")
    out: list[str] = []
    for c in s:
        if c.isascii() and c.isalpha():
            base = ord("A") if c.isupper() else ord("a")
            out.append(chr(((a * (ord(c) - base) + b) % 26) + base))
        else:
            out.append(c)
    return "".join(out)


def affine_dec(s: str, p: dict[str, Any]) -> str:
    a, b = int(p["a"]), int(p["b"])
    inv = pow(a, -1, 26)
    out: list[str] = []
    for c in s:
        if c.isascii() and c.isalpha():
            base = ord("A") if c.isupper() else ord("a")
            out.append(chr(((inv * ((ord(c) - base) - b)) % 26) + base))
        else:
            out.append(c)
    return "".join(out)


def rail_fence_enc(s: str, p: dict[str, Any]) -> str:
    rails = int(p["rails"])
    if rails <= 1 or len(s) <= 1:
        return s
    fence: list[list[str]] = [[] for _ in range(rails)]
    rail, step = 0, 1
    for ch in s:
        fence[rail].append(ch)
        if rail == 0:
            step = 1
        elif rail == rails - 1:
            step = -1
        rail += step
    return "".join("".join(row) for row in fence)


def rail_fence_dec(s: str, p: dict[str, Any]) -> str:
    rails = int(p["rails"])
    if rails <= 1 or len(s) <= 1:
        return s
    pattern: list[int] = []
    rail, step = 0, 1
    for _ in s:
        pattern.append(rail)
        if rail == 0:
            step = 1
        elif rail == rails - 1:
            step = -1
        rail += step
    counts = [pattern.count(r) for r in range(rails)]
    slices: list[list[str]] = []
    idx = 0
    for cnt in counts:
        slices.append(list(s[idx : idx + cnt]))
        idx += cnt
    pos = [0] * rails
    out: list[str] = []
    for r in pattern:
        out.append(slices[r][pos[r]])
        pos[r] += 1
    return "".join(out)


def substitution_enc(s: str, p: dict[str, Any]) -> str:
    key = str(p["alphabet"]).lower()
    if len(key) != 26 or set(key) != set(ALPHABET_LOWER):
        raise ValueError("substitution alphabet must be a 26-letter permutation")
    mapping = {ALPHABET_LOWER[i]: key[i] for i in range(26)}
    out: list[str] = []
    for c in s:
        if c.isascii() and c.isalpha():
            mapped = mapping[c.lower()]
            out.append(mapped.upper() if c.isupper() else mapped)
        else:
            out.append(c)
    return "".join(out)


def substitution_dec(s: str, p: dict[str, Any]) -> str:
    key = str(p["alphabet"]).lower()
    if len(key) != 26 or set(key) != set(ALPHABET_LOWER):
        raise ValueError("substitution alphabet must be a 26-letter permutation")
    inv_map = {key[i]: ALPHABET_LOWER[i] for i in range(26)}
    out: list[str] = []
    for c in s:
        if c.isascii() and c.isalpha():
            mapped = inv_map[c.lower()]
            out.append(mapped.upper() if c.isupper() else mapped)
        else:
            out.append(c)
    return "".join(out)


BLOCKS: dict[str, dict[str, Any]] = {
    "caesar": {"enc": caesar_enc, "dec": caesar_dec, "keyed": False, "params": ["shift"], "print_safe": True},
    "atbash": {"enc": atbash_enc, "dec": atbash_dec, "keyed": False, "params": [], "print_safe": True},
    "rot13": {"enc": rot13_enc, "dec": rot13_dec, "keyed": False, "params": [], "print_safe": True},
    "base64": {"enc": b64_enc, "dec": b64_dec, "keyed": False, "params": [], "print_safe": True},
    "hex": {"enc": hex_enc, "dec": hex_dec, "keyed": False, "params": [], "print_safe": True},
    "reverse_text": {"enc": rev_enc, "dec": rev_dec, "keyed": False, "params": [], "print_safe": True},
    "affine": {"enc": affine_enc, "dec": affine_dec, "keyed": False, "params": ["a", "b"], "print_safe": True},
    "rail_fence": {"enc": rail_fence_enc, "dec": rail_fence_dec, "keyed": False, "params": ["rails"], "print_safe": True},
    "vigenere": {"enc": vigenere_enc, "dec": vigenere_dec, "keyed": True, "params": ["key"], "print_safe": True},
    "xor_single": {"enc": xor_single_enc, "dec": xor_single_dec, "keyed": True, "params": ["byte"], "print_safe": True},
    "xor_repeating": {"enc": xor_repeating_enc, "dec": xor_repeating_dec, "keyed": True, "params": ["key"], "print_safe": True},
    "substitution": {"enc": substitution_enc, "dec": substitution_dec, "keyed": True, "params": ["alphabet"], "print_safe": True},
}

SIMPLE_BLOCKS = ["caesar", "atbash", "rot13", "base64", "hex", "reverse_text"]
SAFE_ASCII_ERROR = (UnicodeDecodeError, binascii.Error, ValueError)
EncodeFn = Callable[[str, dict[str, Any]], str]
