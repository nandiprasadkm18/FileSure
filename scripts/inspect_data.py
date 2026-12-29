"""Phase 0 dataset inspection script for data/companies.csv.

Reproduces all schema, completeness, duplicate, CIN format, old-name,
longest-name, and confusingly-similar-pair counts reported in Phase 0.
"""

from __future__ import annotations

import csv
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "data" / "companies.csv"
CIN_RE = re.compile(r"^([LU])(\d{5})([A-Z]{2})(\d{4})([A-Z]{3})(\d{6})$")


def norm_basic(name: str) -> str:
    s = name.lower().replace("(india)", "india")
    s = re.sub(r"\bpvt\b", "private", s)
    s = re.sub(r"\bltd\b", "limited", s)
    return " ".join(s.split())


def main() -> None:
    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        columns = list(reader.fieldnames or [])
        rows = list(reader)

    print(f"Dataset: {CSV_PATH}")
    print(f"Total rows: {len(rows)}")
    print(f"Columns ({len(columns)}): {columns}")

    print("\n=== MISSING / WHITESPACE CHECKS ===")
    for col in columns:
        missing = sum(1 for r in rows if r[col] is None or r[col].strip() == "")
        ws = sum(1 for r in rows if r[col] is not None and r[col] != r[col].strip())
        print(f"  {col}: empty={missing}, leading_or_trailing_ws={ws}")

    dates = [r["incorporated"] for r in rows]
    date_re = re.compile(r"^\d{4}-\d{2}-\d{2}$")
    bad_dates = [d for d in dates if not date_re.match(d)]
    caps = [int(r["paid_up_capital_inr"]) for r in rows]
    print("\n=== TYPES & RANGES ===")
    print(
        f"  incorporated: valid={len(dates) - len(bad_dates)}/{len(dates)}, "
        f"min={min(dates)}, max={max(dates)}"
    )
    print(
        f"  paid_up_capital_inr: ints={len(caps)}/{len(rows)}, "
        f"min={min(caps)}, max={max(caps)}"
    )

    print("\n=== COMPANY NUMBER (CIN) FORMAT ===")
    lengths = Counter(len(r["company_number"]) for r in rows)
    listing_flags: Counter[str] = Counter()
    entity_types: Counter[str] = Counter()
    state_map: dict[str, set[str]] = defaultdict(set)
    ind_codes: set[str] = set()
    seqs: list[int] = []
    year_mismatches = 0
    non_cin: list[str] = []

    for r in rows:
        cn = r["company_number"]
        m = CIN_RE.match(cn)
        if not m:
            non_cin.append(cn)
            continue
        lst, ind, st, yr, etype, seq = m.groups()
        listing_flags[lst] += 1
        ind_codes.add(ind)
        state_map[st].add(r["state"])
        entity_types[etype] += 1
        seqs.append(int(seq))
        if r["incorporated"][:4] != yr:
            year_mismatches += 1

    seqs_sorted = sorted(seqs)
    seq_diffs = Counter(
        seqs_sorted[i + 1] - seqs_sorted[i] for i in range(len(seqs_sorted) - 1)
    )
    print(f"  Lengths: {dict(lengths)}")
    print(f"  Valid 21-char CINs: {len(rows) - len(non_cin)}/{len(rows)}")
    print(f"  Listing flags: {dict(listing_flags)}")
    print(f"  Entity types: {dict(entity_types)}")
    print(f"  Unique 5-digit industry codes: {len(ind_codes)}")
    print(f"  CIN year != incorporated year: {year_mismatches}")
    print(f"  CIN state code mapping: { {k: sorted(v) for k, v in sorted(state_map.items())} }")
    print(f"  Sequence range: {min(seqs)}..{max(seqs)}, step diffs: {dict(seq_diffs)}")

    print("\n=== STATES (10) ===")
    for k, v in Counter(r["state"] for r in rows).most_common():
        print(f"  {k}: {v}")

    print("\n=== STATUSES (4) ===")
    for k, v in Counter(r["status"] for r in rows).most_common():
        print(f"  {k}: {v}")

    old_rows = [r for r in rows if r["old_name"].strip()]
    old_suffixes: Counter[str] = Counter()
    for r in old_rows:
        o = r["old_name"]
        if o.endswith("Private Limited"):
            old_suffixes["Private Limited"] += 1
        elif o.endswith("Pvt Ltd"):
            old_suffixes["Pvt Ltd"] += 1
        elif o.endswith("Limited"):
            old_suffixes["Limited"] += 1
        else:
            old_suffixes[o] += 1

    print("\n=== OLD NAMES ===")
    print(f"  Populated: {len(old_rows)}/{len(rows)}")
    print(f"  Old-name suffixes: {dict(old_suffixes)}")

    by_name = defaultdict(list)
    for r in rows:
        by_name[r["name"]].append(r)
    dup_groups = {k: v for k, v in by_name.items() if len(v) > 1}
    mult_dist = Counter(len(v) for v in by_name.values())

    same_name_state = sum(
        1
        for grp in dup_groups.values()
        for c in Counter(r["state"] for r in grp).values()
        if c > 1
    )
    same_name_state_status = sum(
        1
        for c in Counter((r["name"], r["state"], r["status"]) for r in rows).values()
        if c > 1
    )
    same_name_state_incorp = sum(
        1
        for c in Counter((r["name"], r["state"], r["incorporated"]) for r in rows).values()
        if c > 1
    )

    cur_exact = {r["name"].lower() for r in rows}
    cur_norm = {norm_basic(r["name"]) for r in rows}
    old_matches_cur_exact = sum(
        1 for r in old_rows if r["old_name"].lower() in cur_exact
    )
    old_matches_cur_norm = sum(
        1 for r in old_rows if norm_basic(r["old_name"]) in cur_norm
    )
    dup_old = {
        k: v
        for k, v in Counter(r["old_name"].lower() for r in old_rows).items()
        if v > 1
    }

    print("\n=== DUPLICATES & OVERLAPS ===")
    print(f"  Exact duplicate rows: {len(rows) - len({tuple(r.items()) for r in rows})}")
    print(f"  Unique company_number: {len({r['company_number'] for r in rows})}/{len(rows)}")
    print(f"  Unique current names: {len(by_name)}")
    print(
        f"  Duplicate name groups: {len(dup_groups)} "
        f"(rows={sum(len(v) for v in dup_groups.values())}), multiplicity={dict(sorted(mult_dist.items()))}"
    )
    print(f"  Duplicate (name, state) groups: {same_name_state}")
    print(f"  Duplicate (name, state, status) groups: {same_name_state_status}")
    print(f"  Duplicate (name, state, incorporated) groups: {same_name_state_incorp}")
    print(f"  Duplicate old_name: {dup_old}")
    print(f"  old_name matching another current name (exact): {old_matches_cur_exact}")
    print(f"  old_name matching another current name (Pvt/Private normalised): {old_matches_cur_norm}")

    print("\n=== LONGEST NAMES ===")
    for r in sorted(rows, key=lambda x: len(x["name"]), reverse=True)[:5]:
        print(f"  len={len(r['name'])}: {r['name']} ({r['company_number']})")
    print("  Longest old_names:")
    for r in sorted(old_rows, key=lambda x: len(x["old_name"]), reverse=True)[:5]:
        print(f"  len={len(r['old_name'])}: {r['old_name']} ({r['company_number']})")


if __name__ == "__main__":
    main()
