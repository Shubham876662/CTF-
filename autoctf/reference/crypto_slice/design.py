"""DESIGN schema checks + semantic validator + text scanner for the layered_cipher template."""
import re
from blocks import BLOCKS, AFFINE_A

RULES = {
    "easy":   dict(min=1, max=2, allowed={"caesar","atbash","rot13","base64","hex","reverse_text"}, keyed_min=0, distinct_min=1),
    "medium": dict(min=2, max=3, allowed=set(BLOCKS), keyed_min=1, distinct_min=2),
    "hard":   dict(min=3, max=5, allowed=set(BLOCKS), keyed_min=1, distinct_min=3),
}
KEY_RE = re.compile(r"^[a-z]{4,12}$")

class DesignError(Exception):
    def __init__(self, errors): super().__init__("; ".join(errors)); self.errors = errors

def degenerate(layers):
    """True if the layers leave the plaintext readable (for example two ROT13 layers cancel out)."""
    probe = "CTF{abcdefghijklmnopqrstuvwx}"; t = probe
    try:
        for L in layers: t = BLOCKS[L["type"]]["enc"](t, L.get("params", {}))
    except Exception:
        return False
    return "CTF{" in t or "abcdefghijkl" in t.lower()

def scan_text(text, flag):
    """Reject text that leaks the flag, its inner token, or an encoding of them."""
    import base64
    inner = flag[4:-1]
    bad = [flag, inner, flag.encode().hex(), base64.b64encode(flag.encode()).decode(), flag[::-1]]
    return [b for b in bad if b and b.lower() in text.lower()]

def all_texts(d):
    t = [d["scenario"]["title"], d["scenario"]["story"]] + list(d["hints"]) + list(d["writeup"]["steps"]) + [c["text"] for c in d["clues"]]
    return t

def validate(d, difficulty, flag):
    e = []
    try:
        sc, layers, clues, hints, wr = d["scenario"], d["layers"], d["clues"], d["hints"], d["writeup"]
        assert isinstance(sc["title"], str) and isinstance(sc["story"], str)
    except Exception:
        raise DesignError(["missing or malformed fields: need scenario{title,story}, layers, clues, hints, writeup{steps}"])
    r = RULES[difficulty]
    if not (r["min"] <= len(layers) <= r["max"]): e.append(f"layer count {len(layers)} not in {r['min']}..{r['max']} for {difficulty}")
    keyed = 0
    for i, L in enumerate(layers):
        t = L.get("type")
        if t not in BLOCKS: e.append(f"layers[{i}] unknown type {t!r}"); continue
        if t not in r["allowed"]: e.append(f"layers[{i}] type {t} not allowed for {difficulty}")
        p = L.get("params", {})
        for need in BLOCKS[t]["params"]:
            if need not in p: e.append(f"layers[{i}] ({t}) missing param {need}")
        if t == "caesar" and not (1 <= p.get("shift", 0) <= 25): e.append(f"layers[{i}] shift must be 1..25")
        if t == "affine" and (p.get("a") not in AFFINE_A or not (0 <= p.get("b", -1) <= 25)): e.append(f"layers[{i}] affine a must be coprime with 26, b in 0..25")
        if BLOCKS[t]["keyed"]:
            keyed += 1
            if not KEY_RE.match(str(p.get("key", ""))): e.append(f"layers[{i}] key must match {KEY_RE.pattern}")
    if not e and degenerate(layers): e.append("layers cancel out or leave the flag readable (for example two ROT13 layers); change the layer order or types")
    if keyed < r["keyed_min"]: e.append(f"need at least {r['keyed_min']} keyed layer(s) for {difficulty}")
    if len({L.get('type') for L in layers}) < r["distinct_min"]: e.append(f"need at least {r['distinct_min']} distinct layer types")
    # clue rule: every keyed layer's key must be revealed by a clue containing the key
    for i, L in enumerate(layers):
        if L.get("type") in BLOCKS and BLOCKS[L["type"]]["keyed"]:
            key = str(L.get("params", {}).get("key", ""))
            if not any(c.get("reveals") == f"layers[{i}].params.key" and key and key in c.get("text", "").lower() for c in clues):
                e.append(f"no clue reveals layers[{i}] key (clue.reveals must be 'layers[{i}].params.key' and its text must contain the key)")
    if len(hints) != 3: e.append("exactly 3 hints required")
    else:
        for i, h in enumerate(hints):
            if not (10 <= len(h) <= 240) or h.count(".") > 3: e.append(f"hint {i+1} must be 1 to 2 short sentences")
    if len(wr.get("steps", [])) != len(layers): e.append("writeup.steps must have one step per layer, in solving order")
    for t in all_texts(d):
        leak = scan_text(t, flag)
        if leak: e.append("text leaks flag or its encoding"); break
    if e: raise DesignError(e)
    return True
