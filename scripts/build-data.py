#!/usr/bin/env python3
"""
Build compact data/ngsl.json and data/ecdict.json for ReadEasily Chrome Extension.

Usage:
  python3 scripts/build-data.py --ngsl /tmp/ngsl.csv --ecdict /tmp/ecdict.csv
"""

import argparse
import csv
import json
import os
import re

csv.field_size_limit(10_000_000)


def clean_text(text: str, max_len: int = 180) -> str:
    if not text:
        return ""
    # ECDICT uses literal \n for line breaks
    text = text.replace("\\n", "\n").strip()
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    # Drop [网络] / [电影] noisy lines if there are standard definitions
    filtered = [l for l in lines if not l.startswith("[网络]") and not l.startswith("[人名]")]
    if filtered:
        lines = filtered
    joined = "; ".join(lines[:3])
    if len(joined) > max_len:
        joined = joined[: max_len - 1].rstrip() + "…"
    return joined


def build_ngsl(ngsl_csv_path: str, out_path: str) -> set[str]:
    words = set()
    with open(ngsl_csv_path, "r", encoding="utf-8") as f:
        for row in csv.reader(f):
            for cell in row:
                w = cell.strip().lower()
                if w and w.isalpha():
                    words.add(w)

    extras = [
        "also", "just", "like", "really", "actually", "basically", "literally",
        "something", "anything", "everything", "nothing", "someone", "anyone",
        "everyone", "nobody", "somewhere", "anywhere", "everywhere", "nowhere",
        "however", "therefore", "although", "though", "because", "since", "while",
        "where", "when", "what", "which", "who", "whom", "whose", "why", "how",
        "dont", "doesnt", "didnt", "isnt", "arent", "wasnt", "werent", "cant",
        "couldnt", "wont", "wouldnt", "shouldnt", "havent", "hasnt", "hadnt",
        "youre", "theyre", "were", "hes", "shes", "its", "thats", "whats",
        "theres", "heres", "ive", "youve", "weve", "theyve", "ill", "youll",
        "hell", "shell", "well", "theyll", "id", "youd", "hed", "shed", "theyd",
        "etc", "eg", "ie", "vs", "via", "per", "amp", "quot", "http", "https", "www", "com",
    ]
    words.update(extras)

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(sorted(words), f, separators=(",", ":"))
    print(f"Wrote {len(words)} words to {out_path} ({os.path.getsize(out_path) / 1024:.1f} KB)")
    return words


def is_useful_word(row: dict) -> bool:
    word = row.get("word", "").strip()
    if not word or not re.fullmatch(r"[a-z]{2,24}", word):
        return False
    # Must have both English definition and Chinese translation (or at least Chinese + something)
    definition = (row.get("definition") or "").strip()
    translation = (row.get("translation") or "").strip()
    if not definition or not translation:
        return False

    collins = int(row["collins"]) if (row.get("collins") or "").isdigit() else 0
    oxford = int(row["oxford"]) if (row.get("oxford") or "").isdigit() else 0
    bnc = int(row["bnc"]) if (row.get("bnc") or "").isdigit() else 0
    frq = int(row["frq"]) if (row.get("frq") or "").isdigit() else 0
    tag = (row.get("tag") or "").strip()

    if collins >= 1 or oxford == 1 or tag:
        return True
    if 0 < frq <= 35000 or 0 < bnc <= 35000:
        return True
    return False


def build_ecdict(ecdict_csv_path: str, out_path: str) -> None:
    entries = {}
    with open(ecdict_csv_path, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f)
        for row in reader:
            if not is_useful_word(row):
                continue
            word = row["word"].strip().lower()
            phonetic = (row.get("phonetic") or "").strip()
            en = clean_text(row.get("definition") or "", max_len=160)
            zh = clean_text(row.get("translation") or "", max_len=140)
            if not en or not zh:
                continue
            # Compact array format: [phonetic, en, zh] to minimize JSON size
            entries[word] = [phonetic, en, zh]

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, separators=(",", ":"))
    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f"Wrote {len(entries)} entries to {out_path} ({size_mb:.2f} MB)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ngsl", default="/tmp/ngsl.csv")
    parser.add_argument("--ecdict", default="/tmp/ecdict.csv")
    parser.add_argument("--out-dir", default="data")
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    if os.path.exists(args.ngsl):
        build_ngsl(args.ngsl, os.path.join(args.out_dir, "ngsl.json"))
    if os.path.exists(args.ecdict):
        build_ecdict(args.ecdict, os.path.join(args.out_dir, "ecdict.json"))


if __name__ == "__main__":
    main()
