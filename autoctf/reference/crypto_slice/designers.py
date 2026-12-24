"""FallbackDesigner (seeded, no LLM) and MockLLM (deterministic stand-in for Ollama/Gemini)."""
import random, json
from blocks import BLOCKS, AFFINE_A
from design import RULES, degenerate

KEYS = {"hospital": ["cardiology","oncology","pharmacy","radiology","pediatric"], "school": ["library","physics","canteen","gymnasium","laboratory"], "bank": ["treasury","ledger","auditor","vaultroom","clearing"]}
STORY = {"hospital": ("Intercepted shift roster", "A hospital IT intern found an odd message hidden in the staff roster."),
         "school": ("Lost exam note", "A teacher left a garbled note in the staff room before the exams."),
         "bank": ("Strange ledger memo", "An auditor found a scrambled memo attached to a ledger entry.")}
SIMPLE = ["caesar","atbash","rot13","base64","hex","reverse_text"]
STEP_TEXT = {"caesar":"Undo the Caesar shift.","atbash":"Apply Atbash again to undo it.","rot13":"Apply ROT13 again.","base64":"Decode the Base64 text.","hex":"Convert the hex back to text.",
             "reverse_text":"Reverse the text.","affine":"Undo the affine cipher (a and b are small).","vigenere":"Decrypt with the Vigenere key from the clue.","xor_repeating":"XOR with the repeating key from the clue."}

def fallback_design(seed, difficulty, theme):
    rng = random.Random(seed); r = RULES[difficulty]
    while True:
        n = rng.randint(r["min"], r["max"])
        types = [rng.choice(SIMPLE if difficulty == "easy" else list(BLOCKS)) for _ in range(n)]
        if sum(BLOCKS[t]["keyed"] for t in types) < r["keyed_min"] or len(set(types)) < r["distinct_min"]: continue
        layers, clues = [], []
        for i, t in enumerate(types):
            p = {}
            if t == "caesar": p = {"shift": rng.randint(1, 25)}
            if t == "affine": p = {"a": rng.choice(AFFINE_A), "b": rng.randint(0, 25)}
            if BLOCKS[t]["keyed"]:
                key = rng.choice(KEYS[theme]); p = {"key": key}
                clues.append({"text": f"Note: the department that issued this memo is {key}.", "reveals": f"layers[{i}].params.key"})
            layers.append({"type": t, "params": p})
        if not degenerate(layers): break
    title, story = STORY[theme]
    steps = [STEP_TEXT[L["type"]] for L in reversed(layers)]
    hints = ["Look at the message carefully. What kind of characters does it use?",
             "The message was changed several times. Undo the changes in the opposite order.",
             "Start from the last change applied. " + ("Check the clue for a key." if clues else "No key is needed.")]
    return {"scenario": {"title": title, "story": story, "theme": theme}, "layers": layers, "clues": clues, "hints": hints, "writeup": {"steps": steps}, "difficulty_claim": difficulty}

class MockLLM:
    """Deterministic fake LLM. mode: 'good' | 'bad_first' (invalid design first, valid after repair) | 'always_bad' | 'down' | 'bad_json'."""
    def __init__(self, mode="good"): self.mode, self.calls = mode, 0
    def design(self, seed, difficulty, theme, errors=None):
        self.calls += 1
        if self.mode == "down": raise ConnectionError("LLM unavailable")
        if self.mode == "bad_json": return "not json at all"
        if self.mode == "always_bad" or (self.mode == "bad_first" and self.calls == 1):
            d = fallback_design(seed, difficulty, theme); d["layers"] = d["layers"][:1] + [{"type": "nonexistent", "params": {}}]; return json.dumps(d)
        d = fallback_design(seed + 1000, difficulty, theme)
        d["scenario"]["story"] += " (LLM-styled)"
        return json.dumps(d)
