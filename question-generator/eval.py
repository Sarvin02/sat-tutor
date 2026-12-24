#!/usr/bin/env python3
"""Score a model on the held-out test set, so you can PROVE the fine-tune beats the base model.

Run the same command against the base model and the fine-tuned model, then compare:

  python eval.py --endpoint http://localhost:11434/v1@qwen2.5:3b-instruct      --out results/base.json
  python eval.py --endpoint http://localhost:11434/v1@sat-coach                --out results/finetuned.json
  python eval.py --compare results/base.json results/finetuned.json

The endpoint is any OpenAI-compatible server (Ollama, LM Studio, llama.cpp `llama-server`, vLLM).
Both runs use the exact system prompt the model was trained with. Greedy decoding (temperature 0)
keeps runs comparable.

What it reports:
  accuracy         overall and by section, domain, difficulty, source (template vs hand-written)
  format_rate      how often the model ended with a parseable 'Answer: X' line
Accuracy on hand-written/teacher items is the honest number: those are NOT from the same templates
the model trained on, so they test generalization rather than pattern-matching.
"""
from __future__ import annotations

import argparse
import collections
import json
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from satgen.core import parse_number  # noqa: E402
from satgen.formats import SYSTEM_PROMPT, render_question  # noqa: E402


def call(endpoint: str, user: str, max_tokens: int) -> str:
    import os
    import urllib.request
    base, model = endpoint.rsplit("@", 1)
    body = json.dumps({"model": model, "temperature": 0, "reasoning_effort": "none", "max_tokens": max_tokens,
                       "messages": [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": user}]}).encode()
    req = urllib.request.Request(base.rstrip("/") + "/chat/completions", data=body,
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {os.environ.get('SATGEN_API_KEY', 'none')}"})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read())["choices"][0]["message"]["content"]


def extract(text: str) -> str | None:
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.S)
    m = re.findall(r"Answer:\s*\**\s*([^\n*]+)", text)
    return m[-1].strip().rstrip(".").strip("$ ") if m else None


def is_correct(q: dict, got: str | None) -> bool:
    if got is None:
        return False
    if q["format"] == "mcq":
        mm = re.match(r"\(?([A-D])\)?", got.strip())
        return bool(mm) and mm.group(1) == q["answer"]
    want = parse_number(q["answer"])
    g = parse_number(got.replace("\\frac{", "").replace("}{", "/").replace("}", ""))
    if g is None or want is None:
        return got.strip() in q.get("accepted_answers", [])
    if g == want:
        return True
    return got.strip() in q.get("accepted_answers", [])


def summarize(rows: list[dict]) -> dict:
    def acc(sub):
        return round(sum(r["correct"] for r in sub) / len(sub), 3) if sub else None
    out = {"n": len(rows), "accuracy": acc(rows),
           "format_rate": round(sum(r["got"] is not None for r in rows) / len(rows), 3) if rows else None}
    for key in ("section", "domain", "difficulty", "source"):
        groups = collections.defaultdict(list)
        for r in rows:
            groups[r[key]].append(r)
        out[f"by_{key}"] = {k: {"n": len(v), "accuracy": acc(v)} for k, v in sorted(groups.items())}
    return out


def compare(a_path: Path, b_path: Path):
    a, b = json.loads(a_path.read_text(encoding="utf-8")), json.loads(b_path.read_text(encoding="utf-8"))
    sa, sb = a["summary"], b["summary"]
    print(f"{'':40} {a_path.stem:>12} {b_path.stem:>12} {'change':>8}")
    def line(name, x, y):
        if x is None or y is None:
            return
        print(f"{name:40} {x:>12.1%} {y:>12.1%} {y - x:>+8.1%}")
    line("OVERALL accuracy", sa["accuracy"], sb["accuracy"])
    line("answer-format rate", sa["format_rate"], sb["format_rate"])
    for key in ("by_section", "by_domain", "by_difficulty", "by_source"):
        print(f"-- {key[3:]}")
        for k in sa[key]:
            if k in sb[key]:
                line("  " + k[:38], sa[key][k]["accuracy"], sb[key][k]["accuracy"])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--endpoint", help="BASE_URL@MODEL")
    ap.add_argument("--test", type=Path, default=ROOT / "data" / "questions_test.jsonl")
    ap.add_argument("--limit", type=int, default=0, help="only the first N questions (quick smoke test)")
    ap.add_argument("--max-tokens", type=int, default=1024)
    ap.add_argument("--out", type=Path, default=ROOT / "results" / "run.json")
    ap.add_argument("--compare", nargs=2, type=Path, metavar=("BASE.json", "TUNED.json"))
    args = ap.parse_args()

    if args.compare:
        return compare(*args.compare)
    if not args.endpoint:
        ap.error("--endpoint is required (or use --compare)")

    qs = [json.loads(l) for l in args.test.read_text(encoding="utf-8").splitlines() if l.strip()]
    if args.limit:
        qs = qs[: args.limit]
    rows, t0 = [], time.time()
    for i, q in enumerate(qs, 1):
        reply = call(args.endpoint, render_question(q), args.max_tokens)
        got = extract(reply)
        ok = is_correct(q, got)
        rows.append({"id": q.get("id"), "section": q["section"], "domain": q["domain"], "difficulty": q["difficulty"],
                     "source": "template" if q.get("source", "programmatic") == "programmatic" else "hand-written/teacher",
                     "answer": q["answer"], "got": got, "correct": ok, "reply": reply})
        if i % 10 == 0 or i == len(qs):
            done = sum(r["correct"] for r in rows)
            print(f"{i}/{len(qs)}  running accuracy {done / i:.1%}  ({time.time() - t0:.0f}s)")
    summary = summarize(rows)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps({"endpoint": args.endpoint, "summary": summary, "rows": rows}, indent=1, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({k: summary[k] for k in ("n", "accuracy", "format_rate")}))
    print(f"Saved details to {args.out}. Read some wrong answers in it: they tell you what data to add next.")


if __name__ == "__main__":
    main()
