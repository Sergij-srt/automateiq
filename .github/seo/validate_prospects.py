"""Validate public, no-contact outreach prospects and summarize actionable states."""
import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

from verify_backlinks import url_key, UnsafeURL, MAX_INPUT

HEADER = ["id", "name", "channel", "status", "priority", "entry_url", "evidence_url", "next_step"]
STATES = {"prospect", "blocked", "research_needed"}
CHANNELS = {"directory", "partner", "template", "editorial"}
LIMIT = 50


def read_registry(path):
    import io
    with path.open("rb") as stream:
        raw = stream.read(MAX_INPUT + 1)
    if len(raw) > MAX_INPUT:
        raise ValueError("registry size limit")
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""))
    if reader.fieldnames != HEADER:
        raise ValueError("wrong prospect CSV header")
    seen_id, seen_url = set(), set()
    rows = []
    for row in reader:
        if None in row or any(value is None for value in row.values()):
            raise ValueError("invalid CSV row")
        if any(not value.strip() or len(value) > 500 or any(ord(c) < 32 for c in value)
               for value in row.values()):
            raise ValueError("missing, oversized or unsafe field")
        row = {k: v.strip() for k, v in row.items()}
        if (not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", row["id"])
                or row["id"] in seen_id):
            raise ValueError("duplicate or invalid id")
        if row["channel"] not in CHANNELS or row["status"] not in STATES or row["priority"] not in {"1", "2", "3"}:
            raise ValueError("invalid channel, status or priority")
        for field in ("entry_url", "evidence_url"):
            canonical = url_key(row[field])
            parsed = urlsplit(canonical)
            if parsed.scheme != "https" or parsed.query or "@" in row[field] or parsed.hostname == "sergij-srt.github.io":
                raise UnsafeURL("expected public HTTPS official source, no query/credentials")
            row[field] = canonical
        entry = row["entry_url"].rstrip("/")
        if entry in seen_url:
            raise ValueError("duplicate normalized entry URL")
        seen_id.add(row["id"])
        seen_url.add(entry)
        rows.append(row)
        if len(rows) > LIMIT:
            raise ValueError("registry exceeds 50 curated routes")
    return sorted(rows, key=lambda row: (int(row["priority"]), row["id"]))


def report(rows):
    return {"count": len(rows), "by_status": dict(Counter(row["status"] for row in rows)),
            "by_channel": dict(Counter(row["channel"] for row in rows)),
            "prospects": rows,
            "note": "Prospect registry only. No approval, contact, published placement or backlink is implied."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    args = parser.parse_args()
    print(json.dumps(report(read_registry(args.csv)), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
