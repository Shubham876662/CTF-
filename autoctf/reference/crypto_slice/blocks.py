"""Tested crypto building blocks. Every block: encode(str, params)->str and decode(str, params)->str."""
import base64, binascii, math

def _shift(c, k):
    if c.isascii() and c.isalpha():
        b = ord('A') if c.isupper() else ord('a')
        return chr((ord(c) - b + k) % 26 + b)
    return c

def caesar_enc(s, p): return "".join(_shift(c, p["shift"]) for c in s)
def caesar_dec(s, p): return "".join(_shift(c, -p["shift"]) for c in s)

def atbash(s, p):
    out = []
    for c in s:
        if c.isascii() and c.isalpha():
            b = ord('A') if c.isupper() else ord('a'); out.append(chr(b + 25 - (ord(c) - b)))
        else: out.append(c)
    return "".join(out)

def rot13_enc(s, p): return caesar_enc(s, {"shift": 13})
def rot13_dec(s, p): return caesar_dec(s, {"shift": 13})

def vig(s, key, sign):
    out, i = [], 0
    for c in s:
        if c.isascii() and c.isalpha():
            out.append(_shift(c, sign * (ord(key[i % len(key)].lower()) - 97))); i += 1
        else: out.append(c)
    return "".join(out)
def vigenere_enc(s, p): return vig(s, p["key"], 1)
def vigenere_dec(s, p): return vig(s, p["key"], -1)

def xor_enc(s, p):
    k = p["key"].encode(); b = s.encode()
    return bytes(x ^ k[i % len(k)] for i, x in enumerate(b)).hex()
def xor_dec(s, p):
    k = p["key"].encode(); b = bytes.fromhex(s)
    return bytes(x ^ k[i % len(k)] for i, x in enumerate(b)).decode()

def b64_enc(s, p): return base64.b64encode(s.encode()).decode()
def b64_dec(s, p): return base64.b64decode(s.encode()).decode()
def hex_enc(s, p): return s.encode().hex()
def hex_dec(s, p): return bytes.fromhex(s).decode()
def rev_enc(s, p): return s[::-1]
def rev_dec(s, p): return s[::-1]

def affine_enc(s, p):
    a, b = p["a"], p["b"]
    return "".join(chr((a * (ord(c) - (65 if c.isupper() else 97)) + b) % 26 + (65 if c.isupper() else 97)) if c.isascii() and c.isalpha() else c for c in s)
def affine_dec(s, p):
    a, b = p["a"], p["b"]; inv = pow(a, -1, 26)
    return "".join(chr((inv * (ord(c) - (65 if c.isupper() else 97) - b)) % 26 + (65 if c.isupper() else 97)) if c.isascii() and c.isalpha() else c for c in s)

BLOCKS = {
    "caesar":        dict(enc=caesar_enc,    dec=caesar_dec,    keyed=False, params=["shift"]),
    "atbash":        dict(enc=atbash,        dec=atbash,        keyed=False, params=[]),
    "rot13":         dict(enc=rot13_enc,     dec=rot13_dec,     keyed=False, params=[]),
    "base64":        dict(enc=b64_enc,       dec=b64_dec,       keyed=False, params=[]),
    "hex":           dict(enc=hex_enc,       dec=hex_dec,       keyed=False, params=[]),
    "reverse_text":  dict(enc=rev_enc,       dec=rev_dec,       keyed=False, params=[]),
    "affine":        dict(enc=affine_enc,    dec=affine_dec,    keyed=False, params=["a", "b"]),
    "vigenere":      dict(enc=vigenere_enc,  dec=vigenere_dec,  keyed=True,  params=["key"]),
    "xor_repeating": dict(enc=xor_enc,       dec=xor_dec,       keyed=True,  params=["key"]),
}
AFFINE_A = [3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25]  # coprime with 26
