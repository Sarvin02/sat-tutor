"""Teacher-model pipeline for passage-based Reading & Writing skills.

Why this exists: words-in-context, central ideas, inferences, etc. need fresh
prose, which a template can't write. So a strong "teacher" model writes items,
and we only KEEP an item if independent "verifier" models, seeing the question
blind (choices reshuffled, no answer key), all pick the keyed answer AND all
agree that exactly one choice is defensible. Anything else is thrown away.
Expect to throw away 30-60%; that's the point.

Works with any OpenAI-compatible chat endpoint:
  - local: Ollama (http://localhost:11434/v1), LM Studio (http://localhost:1234/v1), llama.cpp server
  - hosted: any provider with an OpenAI-compatible API (check its terms allow using outputs for training)

Usage:
  python -m satgen.rw_llm --n 40 \
      --teacher  http://localhost:11434/v1@qwen3:14b \
      --verifier http://localhost:11434/v1@llama3.1:8b \
      --verifier http://localhost:11434/v1@gemma3:12b \
      --out data/rw_llm_items.jsonl
  (set SATGEN_API_KEY if the endpoint needs a key)
"""
from __future__ import annotations

import argparse
import json
import os
import random
import re
import sys
import urllib.request
from pathlib import Path

RW = "Reading and Writing"
SEEDS = Path(__file__).resolve().parent.parent / "seeds" / "rw_seed_items.jsonl"

SKILLS = {
    ("Craft and Structure", "Words in Context"):
        "A 40-100 word passage with one blank. The question asks for the most logical and precise word or phrase. "
        "All four choices are the same part of speech and plausible-sounding; exactly one fits the context's meaning and tone. "
        "Stem: 'Which choice completes the text with the most logical and precise word or phrase?'",
    ("Craft and Structure", "Text Structure and Purpose"):
        "A 60-150 word passage (science, history, social science, humanities, or literary). Ask for the main purpose of the text, "
        "the overall structure, or the function of one underlined-style sentence (quote that sentence in the stem).",
    ("Craft and Structure", "Cross-Text Connections"):
        "Two short passages labeled 'Text 1' and 'Text 2' (40-90 words each) on the same topic with different views or evidence. "
        "Ask how the author of one text (or a named researcher) would most likely respond to a claim in the other.",
    ("Information and Ideas", "Central Ideas and Details"):
        "A 60-150 word passage (informational or literary prose). Ask for the main idea, or for a detail the text states. "
        "Wrong choices should be too narrow, too broad, contradicted, or unsupported.",
    ("Information and Ideas", "Command of Evidence (Textual)"):
        "A 40-100 word passage stating a researcher's claim or hypothesis. Ask which finding, if true, would most directly support "
        "(or weaken) it. Wrong choices should be irrelevant, do the opposite, or only loosely relate.",
    ("Information and Ideas", "Inferences"):
        "A 60-130 word passage ending with a blank ('...These findings suggest that ______'). Ask which choice most logically "
        "completes the text. Exactly one choice follows from the evidence; the others overreach, contradict, or reverse cause and effect.",
}

GEN_PROMPT = """You write ORIGINAL practice questions in the style of the digital SAT Reading and Writing section.
Never copy or paraphrase real SAT, College Board, or published test items. Invent the passage yourself.
If you mention real facts, they must be accurate; otherwise use clearly fictional researchers or places.

Domain: {domain}
Skill: {skill}
Difficulty: {difficulty}
Requirements: {spec}

Rules:
- Exactly 4 choices (A-D). Exactly ONE is defensibly correct; a careful expert must agree with no debate.
- Each wrong choice must be wrong for a clear, statable reason (give it in distractor_notes).
- Put the correct answer at letter {letter}.
- solution_steps: 2-4 short sentences that reason from the passage to the answer.
- Reply with JSON only, no markdown fences.

Example of the exact JSON format and quality bar:
{examples}
"""

SOLVE_PROMPT = """Answer this SAT Reading and Writing question. Think briefly, then end with a final line exactly like:
Answer: X

{question}"""

AUDIT_PROMPT = """You are reviewing a draft SAT Reading and Writing question for flaws.

{question}

Keyed answer: {answer}

Check: (1) Is the keyed answer clearly correct? (2) Could any OTHER choice also be defended as correct?
(3) Is the passage self-contained and factually sound? (4) Is anything copied from a real test?
Reply with JSON only: {{"keyed_answer_correct": true/false, "another_choice_defensible": true/false, "problems": "short text"}}"""


def chat(endpoint: str, prompt: str, temperature: float = 0.7, max_tokens: int = 1500) -> str:
    base, model = endpoint.rsplit("@", 1)
    body = json.dumps({"model": model, "messages": [{"role": "user", "content": prompt}],
                       "temperature": temperature, "max_tokens": max_tokens}).encode()
    req = urllib.request.Request(base.rstrip("/") + "/chat/completions", data=body,
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {os.environ.get('SATGEN_API_KEY', 'none')}"})
    with urllib.request.urlopen(req, timeout=300) as r:
        out = json.loads(r.read())
    text = out["choices"][0]["message"]["content"]
    return re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()  # drop reasoning blocks from thinking models


def parse_json(text: str) -> dict | None:
    m = re.search(r"\{.*\}", text, flags=re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        return None


def render(item: dict, order: list[int] | None = None) -> tuple[str, str]:
    """Question text with choices in a given order; returns (text, letter of correct answer)."""
    order = order or [0, 1, 2, 3]
    key = "ABCD".index(item["answer"])
    lines = [item["passage"], "", item["stem"], ""]
    for new_i, old_i in enumerate(order):
        lines.append(f"{'ABCD'[new_i]}) {item['choices'][old_i]}")
    return "\n".join(lines), "ABCD"[order.index(key)]


def extract_answer(text: str) -> str | None:
    m = re.findall(r"Answer:\s*\(?([A-D])\)?", text)
    return m[-1] if m else None


def check_structure(item: dict) -> str | None:
    need = ["passage", "stem", "choices", "answer", "solution_steps", "distractor_notes"]
    if any(k not in item for k in need):
        return "missing fields"
    if not isinstance(item["choices"], list) or len(item["choices"]) != 4 or len(set(item["choices"])) != 4:
        return "need 4 distinct choices"
    if item["answer"] not in "ABCD":
        return "bad answer letter"
    words = len(item["passage"].split())
    if not 25 <= words <= 220:
        return f"passage length {words} words"
    if set(item["distractor_notes"]) != set("ABCD") - {item["answer"]}:
        return "distractor notes must cover exactly the 3 wrong letters"
    return None


def verify(item: dict, verifiers: list[str], rng: random.Random, solves_per_verifier: int = 2) -> tuple[bool, str]:
    for v in verifiers:
        for _ in range(solves_per_verifier):
            order = [0, 1, 2, 3]
            rng.shuffle(order)
            text, correct = render(item, order)
            got = extract_answer(chat(v, SOLVE_PROMPT.format(question=text), temperature=0.3))
            if got != correct:
                return False, f"{v} answered {got}, key {correct}"
        q, _ = render(item)
        audit = parse_json(chat(v, AUDIT_PROMPT.format(question=q, answer=item["answer"]), temperature=0.0))
        if not audit or not audit.get("keyed_answer_correct") or audit.get("another_choice_defensible"):
            return False, f"{v} audit failed: {audit}"
    return True, "ok"


def load_seeds() -> list[dict]:
    if not SEEDS.exists():
        sys.exit("Run `python seeds/build_seeds.py` first.")
    return [json.loads(l) for l in SEEDS.read_text(encoding="utf-8").splitlines() if l.strip()]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--n", type=int, default=20, help="number of KEPT items to produce")
    ap.add_argument("--teacher", required=True, help="BASE_URL@MODEL for the writer model")
    ap.add_argument("--verifier", action="append", required=True, help="BASE_URL@MODEL; repeat for several (use different model families)")
    ap.add_argument("--out", default="data/rw_llm_items.jsonl")
    ap.add_argument("--rejects", default="data/rw_llm_rejects.jsonl")
    ap.add_argument("--seed", type=int, default=0)
    args = ap.parse_args()

    rng = random.Random(args.seed)
    seeds = load_seeds()
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    kept = tried = 0
    with open(args.out, "a", encoding="utf-8") as fo, open(args.rejects, "a", encoding="utf-8") as fr:
        while kept < args.n:
            tried += 1
            (domain, skill), spec = rng.choice(list(SKILLS.items()))
            difficulty = rng.choice(["easy", "medium", "hard"])
            same = [s for s in seeds if s["skill"] == skill] or seeds
            ex = rng.choice(same)
            ex_json = json.dumps({k: ex[k] for k in ["passage", "stem", "choices", "answer", "solution_steps", "distractor_notes"]},
                                 ensure_ascii=False, indent=1)
            letter = rng.choice("ABCD")  # spread keys evenly; models love "B"
            raw = chat(args.teacher, GEN_PROMPT.format(domain=domain, skill=skill, difficulty=difficulty, spec=spec,
                                                       letter=letter, examples=ex_json), temperature=0.9)
            item = parse_json(raw)
            problem = "unparseable JSON" if item is None else check_structure(item)
            if problem is None:
                ok, why = verify(item, args.verifier, rng)
                problem = None if ok else why
            if problem:
                fr.write(json.dumps({"problem": problem, "raw": raw[:4000]}, ensure_ascii=False) + "\n")
                print(f"[{kept}/{args.n}] rejected ({problem})")
                continue
            item.update(section=RW, domain=domain, skill=skill, difficulty=difficulty, format="mcq",
                        source=f"teacher:{args.teacher.rsplit('@', 1)[1]}", id=f"llm:{args.seed}:{tried}",
                        template_id=f"llm.{skill}")
            fo.write(json.dumps(item, ensure_ascii=False) + "\n")
            fo.flush()
            kept += 1
            print(f"[{kept}/{args.n}] kept {skill} ({difficulty})")
    print(f"Done. Kept {kept} of {tried} drafts ({kept / tried:.0%}). Hand-check a sample before training!")


if __name__ == "__main__":
    main()
