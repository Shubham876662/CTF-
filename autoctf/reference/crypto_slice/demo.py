"""Generate and show one crypto challenge. Run: python3 crypto_slice/demo.py [seed] [easy|medium|hard]"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent)); sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import pipeline, designers, flags, json
seed = int(sys.argv[1]) if len(sys.argv) > 1 else 7; diff = sys.argv[2] if len(sys.argv) > 2 else "medium"
design_in = designers.MockLLM("bad_first")      # first LLM answer is invalid, repair loop fixes it
flag = flags.make_flag(b"demo-secret", "team-alpha", "layered_cipher", f"{seed}-{diff}")
design, files, rep = pipeline.generate(seed, diff, "hospital", design_in, test_flag=flag)
print("REPORT:", json.dumps(rep, indent=1)); print("\n--- README_player.md ---\n" + files["README_player.md"]); print("--- challenge.txt ---\n" + files["challenge.txt"])
print("\nSolver recovers:", pipeline.solve(design, files["challenge.txt"])[0]); print("Hints:", *design["hints"], sep="\n - ")
