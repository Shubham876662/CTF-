"""Dynamic per-team flags. Only the digest is stored; the flag is derived with HMAC."""
import hmac, hashlib

def make_flag(server_secret: bytes, team_id: str, challenge_id: str, instance_nonce: str) -> str:
    msg = f"{team_id}|{challenge_id}|{instance_nonce}".encode()
    return "CTF{" + hmac.new(server_secret, msg, hashlib.sha256).hexdigest()[:24] + "}"

def digest(flag: str) -> str:
    return hashlib.sha256(flag.encode()).hexdigest()

def check(submitted: str, stored_digest: str) -> bool:
    return hmac.compare_digest(digest(submitted), stored_digest)
