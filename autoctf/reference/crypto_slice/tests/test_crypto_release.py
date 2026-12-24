import sys, pathlib, random, json
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent)); sys.path.insert(0, str(pathlib.Path(__file__).parent.parent.parent))
import pytest
import blocks, pipeline, designers, design as D
import flags

@pytest.mark.parametrize("name", list(blocks.BLOCKS))
def test_block_roundtrip(name):
    rng = random.Random(1); b = blocks.BLOCKS[name]
    for _ in range(200):
        s = "".join(rng.choice("abcXYZ 019{}_-") for _ in range(rng.randint(1, 40)))
        p = {"shift": rng.randint(1, 25), "key": "abcd", "a": rng.choice(blocks.AFFINE_A), "b": rng.randint(0, 25)}
        assert b["dec"](b["enc"](s, p), p) == s

@pytest.mark.parametrize("difficulty", ["easy", "medium", "hard"])
@pytest.mark.parametrize("mode", ["fallback", "mock_good"])
def test_release_50_seeds(difficulty, mode):
    for seed in range(50):
        llm = None if mode == "fallback" else designers.MockLLM("good")
        theme = ["hospital", "school", "bank"][seed % 3]
        d, files, rep = pipeline.generate(seed, difficulty, theme, llm)
        assert rep["gates_passed"], rep

def test_repair_and_fallback_paths():
    _, _, r = pipeline.generate(5, "medium", "bank", designers.MockLLM("bad_first")); assert r["design_source"] == "llm_repaired" and r["gates_passed"]
    for mode in ["always_bad", "down", "bad_json"]:
        _, _, r = pipeline.generate(5, "hard", "school", designers.MockLLM(mode)); assert r["design_source"] == "fallback" and r["gates_passed"]

def test_validator_rejects_bad_designs():
    flag = "CTF{0123456789abcdef01234567}"
    d = designers.fallback_design(3, "medium", "hospital")
    d["clues"] = []                                   # keyed layer without clue
    with pytest.raises(D.DesignError): D.validate(d, "medium", flag)
    d = designers.fallback_design(3, "easy", "hospital"); d["scenario"]["story"] += " " + flag   # leak
    with pytest.raises(D.DesignError): D.validate(d, "easy", flag)
    d = designers.fallback_design(3, "easy", "hospital"); d["hints"] = ["too short"] * 3
    with pytest.raises(D.DesignError): D.validate(d, "easy", flag)
    d = designers.fallback_design(3, "easy", "hospital")
    with pytest.raises(D.DesignError): D.validate(d, "hard", flag)   # too few layers for hard

def test_same_design_same_seed_same_output():
    a = pipeline.generate(11, "hard", "bank", None); b = pipeline.generate(11, "hard", "bank", None)
    assert a[1] == b[1] and a[2]["design_hash"] == b[2]["design_hash"]
    c = pipeline.generate(12, "hard", "bank", None); assert c[1]["challenge.txt"] != a[1]["challenge.txt"] or c[2]["design_hash"] != a[2]["design_hash"]

def test_per_team_files_differ_and_each_solves():
    d = designers.fallback_design(9, "hard", "school"); secret = b"k"
    seen = set()
    for team in ["alpha", "beta", "gamma"]:
        f = flags.make_flag(secret, team, "layered_cipher", "9-hard")
        D.validate(d, "hard", f)
        files = pipeline.compile_challenge(d, f)
        got, _ = pipeline.solve(d, files["challenge.txt"]); assert got == f
        seen.add(files["challenge.txt"])
    assert len(seen) == 3
