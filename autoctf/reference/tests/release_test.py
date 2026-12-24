"""Release test: every difficulty x many seeds must be generated, started, solved, and pass leak/shortcut checks."""
import sys, os, subprocess, tempfile, time, socket, pathlib, re, importlib.util, requests
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import generator, flags

spec = importlib.util.spec_from_file_location("solve", generator.ROOT / "solve.py"); solver = importlib.util.module_from_spec(spec); spec.loader.exec_module(solver)
SECRET = b"server-secret-for-test"

def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p

def run_case(seed, diff, theme, team):
    params = generator.make_params(seed, diff, theme)
    d = tempfile.mkdtemp(); app = generator.render(params, d)
    flag = flags.make_flag(SECRET, team, "sqli_login", f"{seed}-{diff}")
    # leak check: flag must not be in the generated source
    assert flag not in app.read_text(), "flag in source"
    port = free_port(); base = f"http://127.0.0.1:{port}"
    env = dict(os.environ, FLAG=flag, PORT=str(port), DB_PATH=os.path.join(d, "data.db"))
    p = subprocess.Popen([sys.executable, str(app)], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try: requests.get(base + "/", timeout=0.5); break
            except Exception: time.sleep(0.1)
        else: raise AssertionError("did not start")
        assert requests.get(base + "/login").status_code == 200, "login route"
        # shortcut checks
        r = requests.get(base + "/admin", allow_redirects=False); assert r.status_code == 403 and flag not in r.text, "admin open"
        assert flag not in requests.get(base + "/search", params={"q": "Notice"}).text, "flag in normal search"
        got = solver.solve(base, params)
        assert got == flag, f"solver got {got}"
        assert flags.check(got, flags.digest(flag)) and not flags.check("CTF{wrong}", flags.digest(flag))
    finally:
        p.terminate(); p.wait()
    return True

if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 50
    fails = 0; total = 0
    for diff in ["easy", "medium", "hard"]:
        ok = 0
        for seed in range(n):
            theme = ["hospital", "school", "bank"][seed % 3]
            total += 1
            try: run_case(seed, diff, theme, f"team{seed%4}"); ok += 1
            except AssertionError as e: fails += 1; print(f"FAIL {diff} seed={seed}: {e}")
        print(f"{diff}: {ok}/{n} passed")
    print("TOTAL", total - fails, "/", total)
    sys.exit(1 if fails else 0)
