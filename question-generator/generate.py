#!/usr/bin/env python3
"""Build the SAT fine-tuning dataset.

  python generate.py --n 6000            # programmatic items only
  python generate.py --n 6000 --llm-items data/rw_llm_items.jsonl   # plus verified teacher-model items

Outputs (in --out, default data/):
  questions_{train,val,test}.jsonl   the raw verified questions (one per line)
  train.jsonl, val.jsonl             chat examples for Unsloth ({"messages": [...]})
  stats.json                         counts by section / domain / skill / difficulty / task
  sample_for_review.md               40 random items to hand-check before every training run

The test split is generated from a separate seed range, and every test item's
fingerprint is removed from train/val, so the eval can't be memorized.
"""
from __future__ import annotations

import argparse
import collections
import hashlib
import json
import random
import sys
from pathlib import Path

if sys.version_info < (3, 12):
    sys.exit("Please use Python 3.12 or newer.")

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from satgen import REGISTRY, run_generator  # noqa: E402
from satgen.core import MATH, RW  # noqa: E402
from satgen.formats import examples_for, render_question, solve_response, study_plan_example  # noqa: E402

# Share of questions on the real digital SAT, by domain.
DOMAIN_WEIGHTS = {
    MATH: {"Algebra": .35, "Advanced Math": .35, "Problem-Solving and Data Analysis": .15, "Geometry and Trigonometry": .15},
    RW: {"Information and Ideas": .26, "Craft and Structure": .28, "Expression of Ideas": .20, "Standard English Conventions": .26},
}

# Templates only cover part of some domains (Information and Ideas: only the table skill). Scale their
# weight down so one infinite template doesn't crowd out the rest; teacher-model items fill the gap.
COVERAGE = {"Information and Ideas": 0.35}


def content_key(q: dict) -> str:
    """Identity of a question's CONTENT, ignoring choice order. Two items with the same passage and
    stem are the same question for leakage purposes, even if their choices are shuffled."""
    text = " ".join(((q.get("passage") or "") + " | " + q["stem"]).lower().split())
    return hashlib.sha1(text.encode()).hexdigest()


def in_test_partition(q: dict) -> bool:
    """Deterministically reserve ~20% of the content space for the test set. Train never sees it."""
    return int(content_key(q)[:8], 16) % 10 < 2


def sample_questions(n: int, seed_base: int, rng: random.Random, rw_share: float, test: bool,
                     max_repeats: int = 1) -> list[dict]:
    by_domain = collections.defaultdict(list)
    for spec in REGISTRY:
        by_domain[(spec.section, spec.domain)].append(spec)
    # Domains with no programmatic generator (Craft and Structure) get their share from seeds/LLM items,
    # so renormalize over the domains we can generate.
    weights = {}
    for section, share in ((MATH, 1 - rw_share), (RW, rw_share)):
        avail = {d: w * COVERAGE.get(d, 1.0) for d, w in DOMAIN_WEIGHTS[section].items() if (section, d) in by_domain}
        tot = sum(avail.values())
        for d, w in avail.items():
            weights[(section, d)] = share * w / tot
    keys = list(weights)
    out, seen, tries = [], collections.Counter(), 0
    while len(out) < n and tries < n * 30:
        tries += 1
        key = rng.choices(keys, [weights[k] for k in keys])[0]
        spec = rng.choice(by_domain[key])
        diff = rng.choice(spec.difficulties)
        q = run_generator(spec, seed_base + tries, diff).to_dict()
        if in_test_partition(q) != test:
            continue
        ck = content_key(q)
        if seen[ck] >= max_repeats:
            continue  # small banks (e.g. grammar sentences) would otherwise repeat many times
        seen[ck] += 1
        out.append(q)
    return out


def write_jsonl(path: Path, rows):
    with path.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def load_jsonl(path: Path) -> list[dict]:
    return [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--n", type=int, default=5000, help="programmatic questions for train+val")
    ap.add_argument("--test-n", type=int, default=400, help="programmatic questions for the held-out test set")
    ap.add_argument("--rw-share", type=float, default=0.45, help="share of programmatic items from Reading & Writing")
    ap.add_argument("--val-frac", type=float, default=0.05)
    ap.add_argument("--llm-items", type=Path, action="append", default=[], help="verified items from satgen.rw_llm")
    ap.add_argument("--llm-test-frac", type=float, default=0.15, help="share of LLM items held out for test")
    ap.add_argument("--study-plans", type=int, default=150)
    ap.add_argument("--out", type=Path, default=ROOT / "data")
    ap.add_argument("--seed", type=int, default=1234)
    args = ap.parse_args()

    rng = random.Random(args.seed)
    args.out.mkdir(parents=True, exist_ok=True)

    # 1) Held-out test set first, from a seed range training never uses.
    test = sample_questions(args.test_n, 10**9, random.Random(args.seed + 1), args.rw_share, test=True)
    seeds_path = ROOT / "seeds" / "rw_seed_items.jsonl"
    if seeds_path.exists():
        test += load_jsonl(seeds_path)  # hand-written gold items are eval-only
    llm = [q for p in args.llm_items for q in load_jsonl(p)]
    rng.shuffle(llm)
    k = int(len(llm) * args.llm_test_frac)
    test += llm[:k]
    test_keys = {content_key(q) for q in test}

    # 2) Train/val pool, with anything that matches a test item removed.
    # Bank-based items (grammar sentences, transitions...) may appear up to 3 times with different
    # choices; that's mild augmentation, not memorization of the test.
    pool = sample_questions(args.n, 0, rng, args.rw_share, test=False, max_repeats=3) + llm[k:]
    pool = [q for q in pool if content_key(q) not in test_keys]
    rng.shuffle(pool)
    nval = max(1, int(len(pool) * args.val_frac))
    val, train = pool[:nval], pool[nval:]

    # 3) Chat examples.
    def to_chat(qs, plans):
        ex = [e for q in qs for e in examples_for(q, rng)]
        ex += [study_plan_example(rng) for _ in range(plans)]
        rng.shuffle(ex)
        return ex

    train_chat = to_chat(train, args.study_plans)
    val_chat = to_chat(val, max(5, args.study_plans // 20))

    write_jsonl(args.out / "questions_train.jsonl", train)
    write_jsonl(args.out / "questions_val.jsonl", val)
    write_jsonl(args.out / "questions_test.jsonl", test)
    write_jsonl(args.out / "train.jsonl", train_chat)
    write_jsonl(args.out / "val.jsonl", val_chat)

    def counts(rows, key):
        return dict(collections.Counter(r.get(key, "?") for r in rows).most_common())

    stats = {
        "questions": {"train": len(train), "val": len(val), "test": len(test)},
        "chat_examples": {"train": len(train_chat), "val": len(val_chat)},
        "train_by_section": counts(train, "section"),
        "train_by_domain": counts(train, "domain"),
        "train_by_skill": counts(train, "skill"),
        "train_by_difficulty": counts(train, "difficulty"),
        "train_by_format": counts(train, "format"),
        "train_answer_letters": counts([q for q in train if q["format"] == "mcq"], "answer"),
        "train_by_task": counts(train_chat, "task"),
        "test_by_source": counts(test, "source"),
        "test_by_domain": counts(test, "domain"),
    }
    (args.out / "stats.json").write_text(json.dumps(stats, indent=2))

    # 4) Hand-check sheet: always read some before training. Data quality is the whole game.
    sample = random.Random(args.seed + 2).sample(train, min(40, len(train)))
    md = ["# Hand-check sample\n", "Read each one. If ANY is wrong or confusing, fix the generator before training.\n"]
    for i, q in enumerate(sample, 1):
        md.append(f"## {i}. {q['domain']} / {q['skill']} ({q['difficulty']}, {q['format']})  `{q['id']}`\n")
        md.append(render_question(q) + "\n")
        md.append("**Model target:**\n\n" + solve_response(q) + "\n\n---\n")
    (args.out / "sample_for_review.md").write_text("\n".join(md), encoding="utf-8")

    print(json.dumps(stats["questions"]), json.dumps(stats["chat_examples"]))
    print(f"Wrote dataset to {args.out}")


if __name__ == "__main__":
    main()
