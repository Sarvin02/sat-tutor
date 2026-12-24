#!/usr/bin/env python3
"""Score a model on the held-out test set, so you can PROVE a change made it better.

Run the same command against each model, then compare:

  python eval.py --endpoint http://localhost:11434/v1@qwen3:1.7b-q8_0 --out results/qwen3-off.json
  python eval.py --endpoint http://localhost:11434/v1@sat-coach       --out results/tuned.json
  python eval.py --compare results/qwen3-off.json results/tuned.json

The endpoint is any OpenAI-compatible server (Ollama, LM Studio, llama.cpp `llama-server`, vLLM).
Every run uses the exact system prompt the model was trained with.

Two scores, because they have different fixes:
  RIGHT VALUE    did the model work out the right answer, however it wrote it? This is the math and
                 grammar skill. A "k = 25 ... Answer: C" on a question with no choices still counts.
  STRICT         right answer AND written the way we asked, on the 'Answer:' line. The website reads
                 that line, so this matters too, but training fixes it easily.
A model that gains on STRICT and drops on RIGHT VALUE learned the format and got worse at solving.

Thinking:
  --think off    (default) the model writes its steps in the visible answer. Temperature 0, so a
                 rerun gives nearly the same replies.
  --think on     the model writes hidden scratch work first. It uses temperature 0.6, because Qwen warns
                 that thinking at temperature 0 can repeat forever. Replies that still hit the length
                 limit are counted as "cut off".

Accuracy on hand-written/teacher items is the honest number: those are NOT from the same templates
the model trained on, so they test generalization rather than pattern-matching.
"""
from __future__ import annotations

import argparse
import collections
import json
import math
import random
import re
import sys
import time
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from satgen.core import parse_number  # noqa: E402
from satgen.formats import SYSTEM_PROMPT, render_question  # noqa: E402


def load_questions(path: Path) -> list[dict]:
    return [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]


def is_template(q: dict) -> bool:
    return q.get("source", "programmatic") == "programmatic"


def pick_sample(qs: list[dict], n: int) -> list[dict]:
    """n questions, the same ones every time. Keeps every hand-written item and fills up with template items."""
    hand = [q for q in qs if not is_template(q)][:n]
    rest = [q for q in qs if is_template(q)]
    chosen = {q["id"] for q in hand + random.Random(0).sample(rest, min(len(rest), n - len(hand)))}
    return [q for q in qs if q["id"] in chosen]


def call(endpoint: str, user: str, max_tokens: int, think: bool = False) -> dict:
    """Ask one question. Returns the visible text, any hidden thinking, and whether the reply hit the length limit."""
    import os
    import urllib.request
    base, model = endpoint.rsplit("@", 1)
    # reasoning_effort is how Ollama's OpenAI-style API switches thinking: "none" is off, a level is on.
    # presence_penalty is set because Ollama's Qwen3.5 defaults to 1.5, which punishes reusing numbers.
    settings = ({"reasoning_effort": "medium", "temperature": 0.6, "top_p": 0.95, "seed": 3407} if think
                else {"reasoning_effort": "none", "temperature": 0})
    body = json.dumps({"model": model, "presence_penalty": 0, "max_tokens": max_tokens, **settings,
                       "messages": [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": user}]}).encode()
    req = urllib.request.Request(base.rstrip("/") + "/chat/completions", data=body,
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {os.environ.get('SATGEN_API_KEY', 'none')}"})
    with urllib.request.urlopen(req, timeout=600) as r:
        choice = json.loads(r.read())["choices"][0]
    msg = choice["message"]
    return {"text": msg.get("content") or "", "thinking": msg.get("reasoning") or msg.get("reasoning_content") or "",
            "cut_off": choice.get("finish_reason") == "length"}


# --- Strict score: the right answer, written the way we asked ---------------------------------------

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


# --- Right-value score: the right answer, however it is written -------------------------------------

NUMBER = r"-?\s*(?:\\[dt]?frac\{\s*-?\d+\s*\}\{\s*\d+\s*\}|\d[\d,]*(?:\.\d+)?(?:\s*/\s*\d+)?|\.\d+)"


def numbers(text: str) -> list[Fraction]:
    """Every number in a piece of text, in order. Reads 3/4, 0.75, 1,200 and \\frac{3}{4}."""
    out = []
    for raw in re.findall(NUMBER, text):
        t = re.sub(r"\\[dt]?frac\{\s*(-?\d+)\s*\}\{\s*(\d+)\s*\}", r"\1/\2", raw)
        n = parse_number(re.sub(r"[\s,]", "", t))
        if n is not None:
            out.append(n)
    return out


def boxed(text: str) -> str | None:
    """What's inside the last \\boxed{...}, allowing nested braces."""
    i = text.rfind("\\boxed{")
    if i < 0:
        return None
    start, depth = i + len("\\boxed{"), 1
    for j in range(start, len(text)):
        depth += {"{": 1, "}": -1}.get(text[j], 0)
        if depth == 0:
            return text[start:j]
    return text[start:]


def same_value(got: Fraction, q: dict) -> bool:
    want = parse_number(q["answer"])
    if want is None:
        return False
    if got == want or any(parse_number(a) == got for a in q.get("accepted_answers", [])):
        return True
    # A longer decimal than the SAT grid allows, such as 16.714 for 117/7, is still the right value.
    places = len(str(got.denominator)) - 1
    if got.denominator != 10 ** places:  # 0.25 is stored as 1/4, so work out how many decimals it needs
        places = next((p for p in range(1, 8) if (got * 10 ** p).denominator == 1), 0)
    return places >= 2 and got in (Fraction(math.floor(want * 10 ** places), 10 ** places), round(want, places))


def value_correct(q: dict, reply: str) -> bool:
    """Did the model reach the right answer, in any form?

    The answer line decides if it says something usable. Otherwise look in \\boxed{...}, then (for
    questions with no choices) at the last number in the work. A wrong letter on a multiple-choice question is
    wrong even when the work was right, because the letter is what the student would pick.
    """
    if is_correct(q, extract(reply)):
        return True
    text = re.sub(r"<think>.*?</think>", "", reply, flags=re.S)
    work, _, line = text.rpartition("Answer:")
    if not work:  # rpartition puts everything in the last part when there is no answer line
        work, line = (text, "") if "Answer:" not in text else ("", line)
    line = line.strip().split("\n")[0]
    box = boxed(text)

    if q["format"] == "mcq":
        said = line if re.match(r"[\s*$(]*[A-D]\b", line) else box or line
        letter = re.match(r"[\s*$(]*(?:\\text\{)?\(?([A-D])\b", said)
        if letter:
            return letter.group(1) == q["answer"]
        norm = lambda s: re.sub(r"[\s$]", "", s)
        return bool(said) and norm(said) == norm(q["choices"]["ABCD".index(q["answer"])])

    for part in (line, box or "", work):
        found = numbers(part)
        if found:
            return same_value(found[-1], q)
    return False


# --- Reports ----------------------------------------------------------------------------------------

def rate(rows: list[dict], key: str) -> float | None:
    return round(sum(bool(r[key]) for r in rows) / len(rows), 3) if rows else None


def summarize(rows: list[dict]) -> dict:
    out = {"n": len(rows), "value_accuracy": rate(rows, "value_correct"), "accuracy": rate(rows, "correct"),
           "format_rate": round(sum(r["got"] is not None for r in rows) / len(rows), 3) if rows else None}
    if rows and all("seconds" in r for r in rows):
        out["cut_off"] = sum(r["cut_off"] for r in rows)
        out["seconds_per_question"] = round(sum(r["seconds"] for r in rows) / len(rows), 1)
    for key in ("section", "domain", "difficulty", "source"):
        groups = collections.defaultdict(list)
        for r in rows:
            groups[r[key]].append(r)
        out[f"by_{key}"] = {k: {"n": len(v), "value_accuracy": rate(v, "value_correct"), "accuracy": rate(v, "correct")}
                            for k, v in sorted(groups.items())}
    return out


def luck(better: int, worse: int) -> float:
    """Sign test: if the two models were equally good, how often would the split be at least this lopsided?"""
    n = better + worse
    if n == 0:
        return 1.0
    tail = sum(math.comb(n, i) for i in range(min(better, worse) + 1)) / 2 ** n
    return min(1.0, 2 * tail)


def compare(paths: list[Path], test: Path):
    """Compare runs on the questions they all answered. Replies are scored again here, so old files work too."""
    questions = {q["id"]: q for q in load_questions(test)}
    runs = []
    for p in paths:
        rows = {r["id"]: r for r in json.loads(p.read_text(encoding="utf-8"))["rows"] if r["id"] in questions}
        for i, r in rows.items():
            r["value_correct"] = value_correct(questions[i], r["reply"])
        runs.append(rows)
    shared = [i for i in questions if all(i in rows for rows in runs)]
    if not shared:
        sys.exit("These files have no questions in common. Use --test to name the test file they were run on.")
    sums = [summarize([rows[i] for i in shared]) for rows in runs]

    print(f"{len(shared)} questions answered by every model\n")
    names = [p.stem[:14] for p in paths]
    print(f"{'':38}" + "".join(f"{n:>16}" for n in names))

    def line(name, values, fmt=".1%"):
        print(f"{name:38}" + "".join(f"{'-' if v is None else format(v, fmt):>16}" for v in values))

    line("RIGHT VALUE (solving skill)", [s["value_accuracy"] for s in sums])
    line("STRICT (value and format)", [s["accuracy"] for s in sums])
    line("has an 'Answer:' line", [s["format_rate"] for s in sums])
    if any("cut_off" in s for s in sums):
        line("replies cut off", [s.get("cut_off") for s in sums], "d")
        line("seconds per question", [s.get("seconds_per_question") for s in sums], ".1f")
    for key in ("by_section", "by_domain", "by_difficulty", "by_source"):
        print(f"-- right value by {key[3:]}")
        for k, v in sums[0][key].items():
            line(f"  {k[:28]} ({v['n']})", [s[key][k]["value_accuracy"] for s in sums])

    for p, rows in zip(paths[1:], runs[1:]):
        better = sum(rows[i]["value_correct"] and not runs[0][i]["value_correct"] for i in shared)
        worse = sum(runs[0][i]["value_correct"] and not rows[i]["value_correct"] for i in shared)
        chance = luck(better, worse)
        verdict = "is probably a real difference" if chance < 0.05 else "could easily be luck"
        print(f"\n{p.stem} vs {paths[0].stem}: got {better} right that {paths[0].stem} missed, and missed {worse} that it got.")
        print(f"  Two equally good models would split this unevenly {chance:.0%} of the time, so this {verdict}.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--endpoint", help="BASE_URL@MODEL")
    ap.add_argument("--test", type=Path, default=ROOT / "data" / "questions_test.jsonl")
    ap.add_argument("--think", choices=("off", "on"), default="off", help="let the model write hidden scratch work first")
    ap.add_argument("--limit", type=int, default=0, help="only the first N questions (quick smoke test)")
    ap.add_argument("--sample", type=int, default=0, help="a fixed mix of N questions (for slow runs)")
    ap.add_argument("--max-tokens", type=int, default=0, help="longest reply (default 1024, or 3500 with --think on)")
    ap.add_argument("--out", type=Path, default=ROOT / "results" / "run.json")
    ap.add_argument("--compare", nargs="+", type=Path, metavar="RUN.json", help="two or more saved runs, baseline first")
    args = ap.parse_args()

    if args.compare:
        if len(args.compare) < 2:
            ap.error("--compare needs at least two files")
        return compare(args.compare, args.test)
    if not args.endpoint:
        ap.error("--endpoint is required (or use --compare)")

    think = args.think == "on"
    max_tokens = args.max_tokens or (3500 if think else 1024)
    qs = load_questions(args.test)
    if args.sample:
        qs = pick_sample(qs, args.sample)
    if args.limit:
        qs = qs[: args.limit]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    rows, t0 = [], time.time()
    for i, q in enumerate(qs, 1):
        t = time.time()
        reply = call(args.endpoint, render_question(q), max_tokens, think)
        got = extract(reply["text"])
        rows.append({"id": q.get("id"), "section": q["section"], "domain": q["domain"], "difficulty": q["difficulty"],
                     "source": "template" if is_template(q) else "hand-written/teacher",
                     "answer": q["answer"], "got": got, "correct": is_correct(q, got),
                     "value_correct": value_correct(q, reply["text"]), "cut_off": reply["cut_off"],
                     "seconds": round(time.time() - t, 2), "reply": reply["text"], "thinking": reply["thinking"]})
        if i % 10 == 0 or i == len(qs):
            # Save as we go, so a crash near the end doesn't lose the run.
            summary = summarize(rows)
            args.out.write_text(json.dumps({"endpoint": args.endpoint, "think": args.think, "summary": summary, "rows": rows},
                                           indent=1, ensure_ascii=False), encoding="utf-8")
            left = (time.time() - t0) / i * (len(qs) - i)
            print(f"{i}/{len(qs)}  right value {summary['value_accuracy']:.1%}  strict {summary['accuracy']:.1%}"
                  f"  cut off {summary['cut_off']}  (about {left / 60:.0f} min left)", flush=True)
    if not any(r["reply"] for r in rows):
        print("Every reply was empty. Check that the model runs in Ollama, and that --think matches what you want.")
    print(f"Saved details to {args.out}. Read some wrong answers in it: they tell you what data to add next.")


if __name__ == "__main__":
    main()
