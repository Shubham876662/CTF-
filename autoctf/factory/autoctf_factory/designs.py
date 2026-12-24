"""FallbackDesigner and deterministic DESIGN builders for all 13 templates."""

from __future__ import annotations

from typing import Any

from blocks.crypto import AFFINE_A, ALPHABET_LOWER, BLOCKS, SIMPLE_BLOCKS

from .seeds import seeded_rng

THEME_POOLS: dict[str, dict[str, Any]] = {
    "hospital": {
        "sites": ["CityCare Portal", "MediLink Hub", "HealthDesk"],
        "keys": ["cardiology", "oncology", "pharmacy", "radiology", "pediatric"],
        "words": ["nurse", "ward", "triage", "clinic", "pulse", "saline", "xray", "chart"],
        "tables": ["ward_notices", "patient_shifts", "clinic_memos", "audit_vault"],
        "staff": ["nurse_riya", "dr_mehta", "tech_arjun", "clerk_neha"],
        "story_crypto": "A hospital IT intern intercepted an anomalous shift roster memo.",
        "story_web": "Internal hospital portal supporting staff bulletins and search.",
    },
    "school": {
        "sites": ["EduPortal", "ClassConnect", "CampusHub"],
        "keys": ["library", "physics", "canteen", "gymnasium", "chemistry"],
        "words": ["chalk", "grade", "tutor", "syllabus", "quiz", "dorm", "locker", "bench"],
        "tables": ["class_notices", "exam_schedules", "faculty_memos", "registrar_vault"],
        "staff": ["teacher_sam", "clerk_ana", "coach_ravi", "lib_meena"],
        "story_crypto": "A proctor found a garbled memo left in the examination office.",
        "story_web": "Campus academic portal used for notices and student records.",
    },
    "bank": {
        "sites": ["QuickBank", "SafeVault", "LedgerDesk"],
        "keys": ["treasury", "ledger", "auditor", "vaultroom", "clearing"],
        "words": ["vault", "swift", "teller", "bond", "escrow", "credit", "debit", "audit"],
        "tables": ["branch_notices", "teller_logs", "rate_sheets", "reserve_vault"],
        "staff": ["teller_dev", "audit_isha", "mgr_kiran", "clerk_om"],
        "story_crypto": "An auditor recovered a scrambled transfer memo from a branch terminal.",
        "story_web": "Branch intranet portal for internal bulletins and account notes.",
    },
    "library": {
        "sites": ["LibArchive", "ShelfIndex", "CatalogNet"],
        "keys": ["catalog", "manuscript", "archive", "folios", "indexcard"],
        "words": ["folio", "isbn", "shelf", "scroll", "atlas", "binder", "author", "spine"],
        "tables": ["shelf_notices", "book_requests", "reading_rooms", "rare_vault"],
        "staff": ["librarian_anu", "archivist_kabir", "clerk_tarun", "curator_maya"],
        "story_crypto": "A curator uncovered an encoded acquisition slip inside a rare folio.",
        "story_web": "Digital library catalog portal for staff and reading rooms.",
    },
    "ecommerce": {
        "sites": ["ShopGrid", "CartOps", "VendorBay"],
        "keys": ["checkout", "warehouse", "invoice", "fulfill", "shipping"],
        "words": ["parcel", "sku", "cart", "coupon", "refund", "vendor", "dispatch", "order"],
        "tables": ["promo_notices", "order_notes", "vendor_updates", "payout_vault"],
        "staff": ["ops_rohan", "support_tina", "vendor_ali", "acct_priya"],
        "story_crypto": "A warehouse scanner logged an obfuscated dispatch manifest.",
        "story_web": "Merchant operations portal for order notices and receipts.",
    },
}

CRYPTO_RULES: dict[str, dict[str, Any]] = {
    "easy": {"min": 1, "max": 2, "allowed": set(SIMPLE_BLOCKS) | {"rail_fence"}, "keyed_min": 0, "distinct_min": 1},
    "medium": {"min": 2, "max": 3, "allowed": set(BLOCKS.keys()), "keyed_min": 1, "distinct_min": 2},
    "hard": {"min": 3, "max": 5, "allowed": set(BLOCKS.keys()), "keyed_min": 1, "distinct_min": 3},
}

STEP_TEXT: dict[str, str] = {
    "caesar": "Undo the Caesar shift by subtracting the rotation offset.",
    "atbash": "Apply Atbash reflection to invert alphabetic characters.",
    "rot13": "Apply ROT13 to reverse the 13-character rotation.",
    "base64": "Decode the Base64 layer back to text.",
    "hex": "Convert the hexadecimal string back to UTF-8 text.",
    "reverse_text": "Reverse the character order of the string.",
    "affine": "Invert the affine cipher using modular inverse of a mod 26.",
    "rail_fence": "Reconstruct the zig-zag rail-fence matrix to read the plaintext.",
    "vigenere": "Decrypt the Vigenere cipher using the clue key.",
    "xor_single": "Decode hex and XOR each byte with the single-byte key.",
    "xor_repeating": "Decode hex and XOR with the repeating key revealed in the clue.",
    "substitution": "Invert the monoalphabetic substitution alphabet.",
}


def _theme_pool(theme: str) -> tuple[str, dict[str, Any]]:
    t = theme if theme in THEME_POOLS else "hospital"
    return t, THEME_POOLS[t]


def _is_degenerate_crypto_layers(layers: list[dict[str, Any]]) -> bool:
    probe = "CTF{abcdefghijklmnopqrstuvwx}"
    cur = probe
    try:
        for layer in layers:
            cur = BLOCKS[layer["type"]]["enc"](cur, layer.get("params", {}))
    except Exception:
        return True
    return "CTF{" in cur or "abcdefghijkl" in cur.lower()


def fallback_design_for_template(
    template_id: str,
    seed: int,
    difficulty: str,
    theme: str = "hospital",
) -> dict[str, Any]:
    """Generate a deterministic, schema-valid DESIGN for any template without an LLM."""
    rng = seeded_rng(seed)
    eff_theme, pool = _theme_pool(theme)

    if template_id == "layered_cipher":
        rule = CRYPTO_RULES[difficulty]
        pool_types = sorted(rule["allowed"])
        for _ in range(80):
            n = rng.randint(rule["min"], rule["max"])
            chosen = [rng.choice(pool_types) for _ in range(n)]
            if sum(1 for t in chosen if BLOCKS[t]["keyed"]) < rule["keyed_min"]:
                continue
            if len(set(chosen)) < rule["distinct_min"]:
                continue
            layers: list[dict[str, Any]] = []
            clues: list[dict[str, Any]] = []
            for idx, btype in enumerate(chosen):
                params: dict[str, Any] = {}
                if btype == "caesar":
                    params = {"shift": rng.randint(2, 24)}
                elif btype == "affine":
                    params = {"a": rng.choice(AFFINE_A), "b": rng.randint(1, 25)}
                elif btype == "rail_fence":
                    params = {"rails": rng.randint(2, 4)}
                elif btype in ("vigenere", "xor_repeating"):
                    key = rng.choice(pool["keys"])
                    params = {"key": key}
                    clues.append(
                        {
                            "text": f"The dispatch header cites division '{key}' for step {idx + 1}.",
                            "reveals": f"layers[{idx}].params.key",
                            "match": key,
                        }
                    )
                elif btype == "xor_single":
                    bval = rng.randint(17, 125)
                    params = {"byte": bval}
                    clues.append(
                        {
                            "text": f"The badge serial ends with byte marker {bval}.",
                            "reveals": f"layers[{idx}].params.byte",
                            "match": str(bval),
                        }
                    )
                elif btype == "substitution":
                    letters = list(ALPHABET_LOWER)
                    rng.shuffle(letters)
                    alpha = "".join(letters)
                    params = {"alphabet": alpha}
                    clues.append(
                        {
                            "text": f"Archival cipher key table: {alpha}",
                            "reveals": f"layers[{idx}].params.alphabet",
                            "match": alpha,
                        }
                    )
                layers.append({"type": btype, "params": params})

            # Avoid consecutive hex/xor bloat or degenerate cancellation
            if _is_degenerate_crypto_layers(layers):
                continue
            steps = [STEP_TEXT[L["type"]] for L in reversed(layers)]
            hints = [
                "Inspect the ciphertext format carefully to spot encoding or hex patterns.",
                "Multiple transformations were stacked; undo them in reverse order.",
                "Start from the outermost layer."
                + (" Use the clue key where a keyed cipher was applied." if clues else " No external key is needed."),
            ]
            return {
                "scenario": {
                    "title": f"{eff_theme.title()} Cipher Dispatch #{seed}",
                    "story": pool["story_crypto"],
                    "theme": eff_theme,
                },
                "layers": layers,
                "clues": clues,
                "hints": hints,
                "writeup": {"steps": steps},
                "difficulty_claim": difficulty,
            }
        # Deterministic safe fallback
        return {
            "scenario": {"title": f"{eff_theme.title()} Cipher #{seed}", "story": pool["story_crypto"], "theme": eff_theme},
            "layers": [{"type": "caesar", "params": {"shift": 7}}, {"type": "base64", "params": {}}],
            "clues": [],
            "hints": ["Check character distribution.", "Decode Base64 first.", "Reverse Caesar shift of 7."],
            "writeup": {"steps": [STEP_TEXT["base64"], STEP_TEXT["caesar"]]},
            "difficulty_claim": difficulty,
        }

    if template_id == "weak_rsa":
        variant = "tiny_exponent" if difficulty == "medium" and seed % 2 == 0 else (
            "close_primes" if difficulty == "hard" else "small_primes"
        )
        return {
            "scenario": {
                "title": f"{eff_theme.title()} RSA Telemetry #{seed}",
                "story": f"{pool['story_crypto']} RSA parameters were captured from an unhardened key service.",
                "theme": eff_theme,
            },
            "structural_option": variant,
            "rsa": {
                "prime_bits": 24 if variant == "small_primes" else 48,
                "e": 3 if variant == "tiny_exponent" else 65537,
                "fermat_delta": rng.randint(4, 900) if variant == "close_primes" else 0,
            },
            "hints": [
                "Examine the modulus size and public exponent e carefully.",
                "Check whether the primes are small, close together (Fermat), or e=3.",
                "Factor n to compute phi(n) and modular inverse d = pow(e, -1, phi).",
            ],
            "writeup": {
                "steps": [
                    f"Inspect RSA modulus n and exponent for {variant}.",
                    "Recover prime factors p and q.",
                    "Compute private key d and decrypt m = pow(c, d, n).",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "substitution_xor":
        variant = "substitution_hint" if difficulty == "easy" else (
            "xor_repeating" if seed % 2 == 0 else "xor_single"
        )
        key = rng.choice(pool["keys"])
        bval = rng.randint(23, 119)
        letters = list(ALPHABET_LOWER)
        rng.shuffle(letters)
        alpha = "".join(letters)
        return {
            "scenario": {
                "title": f"{eff_theme.title()} Substitution & XOR #{seed}",
                "story": pool["story_crypto"],
                "theme": eff_theme,
            },
            "structural_option": variant,
            "cipher": {
                "alphabet": alpha if variant == "substitution_hint" else "",
                "xor_key": key if variant == "xor_repeating" else "",
                "xor_byte": bval if variant == "xor_single" else 0,
            },
            "clues": [
                {
                    "text": (
                        f"Substitution map hint: a->{alpha[0]}, b->{alpha[1]}, table={alpha}"
                        if variant == "substitution_hint"
                        else f"Department tag '{key}' was used as XOR key."
                        if variant == "xor_repeating"
                        else "XOR single-byte stream starts with known prefix CTF{."
                    ),
                    "reveals": f"cipher.{variant}",
                    "match": alpha if variant == "substitution_hint" else (key if variant == "xor_repeating" else "CTF{"),
                }
            ],
            "hints": [
                "Look at whether the output is alphabetic substitution or hex bytes.",
                "Use known CTF{ prefix or clue metadata to recover the key.",
                "Invert the substitution table or XOR the hex bytes with the recovered key.",
            ],
            "writeup": {
                "steps": [
                    "Identify cipher mode from challenge text.",
                    "Recover key or substitution alphabet from clue/prefix.",
                    "Decrypt payload to recover the flag.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "sqli_login":
        variant = "plain_bypass" if difficulty == "easy" else (
            "comment_only" if seed % 2 == 0 else "keyword_filter"
        )
        site = rng.choice(pool["sites"])
        admin_user = f"adm_{rng.choice(pool['staff']).split('_')[0]}_{seed % 90 + 10}"
        secret_table = f"vault_{rng.choice(pool['words'])}_{seed % 900 + 100}"
        return {
            "scenario": {"theme": eff_theme, "site_name": site, "story": pool["story_web"]},
            "structural_option": variant,
            "entities": {
                "users_table": f"staff_{rng.choice(pool['words'])}",
                "notes_table": f"notices_{rng.choice(pool['words'])}",
                "secret_table": secret_table,
                "admin_user": admin_user,
            },
            "routes": [
                {"path": "/", "kind": "landing"},
                {"path": "/login", "kind": "primitive_sink"},
                {"path": "/admin", "kind": "flag_vault"},
                {"path": "/notices", "kind": "decoy_list"},
            ],
            "attack_path": ["open /login", "submit SQL comment bypass payload", "read /admin"],
            "clues": [{"text": f"Staff portal for {admin_user} is hosted on /login.", "reveals": "routes[/login]"}],
            "hints": [
                "Inspect how the /login form handles single quotes in the username.",
                "Try closing the username quote and commenting out the password check with '-- '.",
                f"Log in as {admin_user}' --  with any password to reach /admin.",
            ],
            "writeup": {
                "steps": [
                    "Open /login form.",
                    f"Submit SQL injection username payload targeting {admin_user}.",
                    "Read the flag displayed on /admin.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "sqli_union_search":
        variant = "blind_boolean" if seed % 3 == 0 else ("extra_decoys" if seed % 2 == 0 else "union_random_table")
        site = rng.choice(pool["sites"])
        secret_table = f"sec_{rng.choice(pool['words'])}_{seed % 9000 + 1000}"
        decoy_tables = [f"log_{w}" for w in rng.sample(pool["words"], 2)]
        return {
            "scenario": {"theme": eff_theme, "site_name": site, "story": pool["story_web"]},
            "structural_option": variant,
            "entities": {
                "users_table": "staff_accounts",
                "content_table": f"{eff_theme}_bulletins",
                "secret_table": secret_table,
                "secret_column": "flag_token",
                "decoy_tables": decoy_tables,
            },
            "routes": [
                {"path": "/", "kind": "landing"},
                {"path": "/notices", "kind": "decoy_list"},
                {"path": "/search", "kind": "primitive_sink", "param": "q"},
                {"path": "/staff/login", "kind": "login_safe"},
            ],
            "attack_path": [
                "visit /search",
                "confirm SQL injection",
                "query sqlite_master to find secret table",
                f"select flag_token from {secret_table}",
            ],
            "clues": [{"text": "Bulletins are searchable via /search?q=.", "reveals": "routes[/search]"}],
            "hints": [
                "The login endpoint uses parameterized SQL; check /search instead.",
                "Use UNION SELECT against sqlite_master to discover table names.",
                "Query the discovered secret table's column to extract the flag.",
            ],
            "writeup": {
                "steps": [
                    "Inspect /search query parameter.",
                    "Enumerate table names from sqlite_master via UNION SELECT.",
                    "Read the flag column from the discovered secret table.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "idor_notes":
        variant = "sequential_id" if difficulty == "easy" else (
            "base64_id" if difficulty == "medium" else "header_id"
        )
        site = rng.choice(pool["sites"])
        target_id = 1001 + (seed % 7)
        start_id = target_id + 12 + (seed % 5)
        return {
            "scenario": {"theme": eff_theme, "site_name": site, "story": pool["story_web"]},
            "structural_option": variant,
            "idor": {
                "target_id": target_id,
                "start_id": start_id,
                "param_name": "note_id",
                "header_name": "X-Account-Ref",
            },
            "routes": [
                {"path": "/", "kind": "landing"},
                {"path": "/notes", "kind": "primitive_sink"},
                {"path": "/about", "kind": "decoy_list"},
            ],
            "attack_path": ["inspect /notes", f"access target note ({variant})", "read admin note flag"],
            "clues": [{"text": f"Personal notes start around ID {start_id}.", "reveals": "routes[/notes]"}],
            "hints": [
                "Look at how note identifiers are passed to /notes.",
                "Test whether changing or decoding the identifier exposes other records.",
                f"Retrieve note ID {target_id} via {variant} to read the confidential note.",
            ],
            "writeup": {
                "steps": [
                    "Open /notes endpoint.",
                    f"Manipulate identifier using {variant} to target {target_id}.",
                    "Extract flag from the restricted note response.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "jwt_weak_secret":
        variant = "alg_none" if difficulty == "hard" and seed % 2 == 0 else "wordlist_secret"
        site = rng.choice(pool["sites"])
        wordlist = ["secret123", "campus2026", "hospital99", "adminpass", "autoctf_key"]
        secret = wordlist[seed % len(wordlist)]
        return {
            "scenario": {"theme": eff_theme, "site_name": site, "story": pool["story_web"]},
            "structural_option": variant,
            "jwt": {
                "secret": secret,
                "wordlist": wordlist,
                "allow_alg_none": variant == "alg_none",
            },
            "routes": [
                {"path": "/", "kind": "landing"},
                {"path": "/token", "kind": "guest_token"},
                {"path": "/admin", "kind": "primitive_sink"},
            ],
            "attack_path": ["fetch guest JWT from /token", "forge admin JWT", "submit to /admin"],
            "clues": [{"text": "Guest sessions receive a JWT from /token.", "reveals": "routes[/token]"}],
            "hints": [
                "Inspect the JWT header and claims issued by /token.",
                "Determine whether the server accepts alg=none or uses a weak HS256 secret.",
                "Forge a token with role=admin and send it to /admin.",
            ],
            "writeup": {
                "steps": [
                    "Obtain guest JWT from /token.",
                    f"Forge admin role JWT using {variant}.",
                    "Request /admin with the forged Authorization Bearer token.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "encoding_chain":
        count = 2 if difficulty == "easy" else (4 if difficulty == "medium" else 6)
        choices = ["base64", "hex", "rot13", "reverse_text"]
        layers = [{"type": choices[(seed + i) % len(choices)], "params": {}} for i in range(count)]
        # Ensure non-degenerate
        if _is_degenerate_crypto_layers(layers):
            layers.append({"type": "base64", "params": {}})
        return {
            "scenario": {
                "title": f"{eff_theme.title()} Encoding Chain #{seed}",
                "story": f"An automated script wrapped a secret token in {len(layers)} encoding layers.",
                "theme": eff_theme,
            },
            "layers": layers,
            "hints": [
                "Look at the character set of the outer layer (Base64 '=' padding, hex 0-9a-f, etc.).",
                "Peel each encoding one layer at a time.",
                "Reverse all layers in opposite order until CTF{...} appears.",
            ],
            "writeup": {"steps": [STEP_TEXT[L["type"]] for L in reversed(layers)]},
            "difficulty_claim": difficulty,
        }

    if template_id == "archive_wordlist":
        words = list(pool["words"])
        rng.shuffle(words)
        password = words[0]
        return {
            "scenario": {
                "title": f"{eff_theme.title()} Protected Archive #{seed}",
                "story": f"A staff member encrypted a zip-compatible manifest using a {eff_theme} term.",
                "theme": eff_theme,
            },
            "structural_option": "themed_wordlist",
            "archive": {
                "wordlist": words,
                "password": password,
            },
            "hints": [
                "Check the accompanying wordlist.txt file.",
                "Try each candidate password against the encrypted payload.",
                "Decrypt the payload once the matching password is found.",
            ],
            "writeup": {
                "steps": [
                    "Load candidate passwords from wordlist.txt.",
                    "Test passwords against encrypted_bundle.json until checksum verifies.",
                    "Decrypt inner flag.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "log_analysis":
        variant = "access_anomaly" if difficulty == "easy" else (
            "failed_login_burst" if difficulty == "medium" else "encoded_exfil"
        )
        attacker_ip = f"10.42.{(seed % 200) + 10}.{(seed * 7) % 220 + 15}"
        return {
            "scenario": {
                "title": f"{eff_theme.title()} Log Triage #{seed}",
                "story": "SOC telemetry captured suspicious requests against the internal portal.",
                "theme": eff_theme,
            },
            "structural_option": variant,
            "log": {
                "attacker_ip": attacker_ip,
                "line_count": 60 if difficulty == "easy" else 120,
            },
            "hints": [
                "Filter out routine /health 200 entries from access.log.",
                "Look for unusual query parameters or anomalous source IP bursts.",
                "Decode the extracted exfil token from the suspicious log line.",
            ],
            "writeup": {
                "steps": [
                    "Parse access.log lines.",
                    f"Locate suspicious {variant} event.",
                    "Decode payload to retrieve the flag.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "image_metadata_hidden":
        variant = "trailing_bytes" if difficulty == "medium" and seed % 2 == 0 else (
            "lsb_data" if difficulty == "hard" else "exif_field"
        )
        return {
            "scenario": {
                "title": f"{eff_theme.title()} Badge Forensics #{seed}",
                "story": "An internal ID badge PNG image may carry concealed metadata.",
                "theme": eff_theme,
            },
            "structural_option": variant,
            "image": {"width": 64, "height": 64, "method": variant},
            "hints": [
                "Inspect PNG chunks, EXIF/tEXt metadata, or trailing bytes after IEND.",
                "If metadata is clean, inspect pixel LSB bitstreams.",
                "Extract and decode the embedded flag string.",
            ],
            "writeup": {
                "steps": [
                    "Inspect badge.png structure.",
                    f"Extract hidden payload via {variant}.",
                    "Recover flag string.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "reverse_keycheck":
        variant = "xor_table" if difficulty == "medium" else "transformed_key"
        xor_mask = rng.randint(19, 95)
        add_offset = rng.randint(3, 17)
        return {
            "scenario": {
                "title": f"{eff_theme.title()} KeyCheck Binary #{seed}",
                "story": "Reverse the offline license validation logic to reconstruct the accepted token.",
                "theme": eff_theme,
            },
            "structural_option": variant,
            "reverse": {"xor_mask": xor_mask, "add_offset": add_offset},
            "hints": [
                "Examine the target byte array inside the validator source/binary.",
                "Invert the arithmetic or XOR mask byte-by-byte.",
                "Assemble the resulting ASCII characters to obtain the flag.",
            ],
            "writeup": {
                "steps": [
                    "Inspect target array and transform operation.",
                    f"Invert {variant} operation for each element.",
                    "Reconstruct flag string.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    if template_id == "reverse_checksum":
        variant = "polynomial_checksum" if difficulty == "hard" else "additive_checksum"
        salt = rng.randint(11, 97)
        return {
            "scenario": {
                "title": f"{eff_theme.title()} Checksum Validator #{seed}",
                "story": "Analyze the deterministic checksum verification routine.",
                "theme": eff_theme,
            },
            "structural_option": variant,
            "reverse": {"salt": salt, "mode": variant},
            "hints": [
                "Trace how each byte updates the accumulator or XOR register.",
                "Invert the check equation against the expected target table.",
                "Verify the recovered token passes the check script.",
            ],
            "writeup": {
                "steps": [
                    "Analyze checksum step function.",
                    f"Invert {variant} against target values.",
                    "Output recovered flag.",
                ]
            },
            "difficulty_claim": difficulty,
        }

    raise ValueError(f"Unsupported template_id: {template_id}")
