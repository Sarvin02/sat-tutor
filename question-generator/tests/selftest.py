#!/usr/bin/env python3
"""Run every generator at every difficulty many times. Every item must pass validation and its
own answer check. Run this after you edit or add a generator:  python tests/selftest.py"""
import collections
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from satgen import REGISTRY, run_generator  # noqa: E402
from satgen.formats import examples_for, render_question  # noqa: E402
import random  # noqa: E402

N = int(sys.argv[1]) if len(sys.argv) > 1 else 300
bad, letters, made = {}, collections.Counter(), 0
for spec in REGISTRY:
    for d in spec.difficulties:
        for s in range(N):
            try:
                q = run_generator(spec, s, d)
                examples_for(q.to_dict(), random.Random(s))  # formatting must not crash either
                render_question(q.to_dict())
                if q.format == "mcq":
                    letters[q.answer] += 1
                made += 1
            except Exception:
                bad[(spec.template_id, d)] = traceback.format_exc().splitlines()[-1]
print(f"{len(REGISTRY)} generators, {made} items built and verified.")
print("MCQ answer-letter balance:", dict(sorted(letters.items())))
if bad:
    print("FAILURES:")
    for k, v in bad.items():
        print(" ", k, v)
    sys.exit(1)
print("All good.")
