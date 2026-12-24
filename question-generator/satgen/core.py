"""Core types and helpers shared by every generator.

Design idea: a generator never "guesses" an answer. It builds the question
FROM the answer (pick the solution first, then build the problem around it),
then re-checks that answer by an independent route (usually substitution).
If anything fails, the item is thrown away. That is what makes this dataset
trustworthy, which the previous public datasets were not.
"""
from __future__ import annotations

import hashlib
import random
import re
from dataclasses import asdict, dataclass, field
from fractions import Fraction
from typing import Callable

LETTERS = "ABCD"

# Official digital SAT domain names (used only as a spec, no College Board content).
MATH = "Math"
RW = "Reading and Writing"

DIFFICULTIES = ("easy", "medium", "hard")


class GenReject(Exception):
    """Raised when a randomly drawn item is unusable. The runner just retries."""


def ensure(cond: bool, msg: str = "verification failed") -> None:
    if not cond:
        raise GenReject(msg)


@dataclass
class Question:
    section: str              # MATH or RW
    domain: str               # e.g. "Algebra", "Standard English Conventions"
    skill: str                # e.g. "Systems of two linear equations"
    difficulty: str           # easy | medium | hard
    format: str               # "mcq" or "spr" (student-produced response / grid-in)
    stem: str                 # the question text
    answer: str               # letter for mcq, canonical value for spr
    solution_steps: list[str] # worked solution, one step per item
    passage: str | None = None
    choices: list[str] | None = None
    accepted_answers: list[str] | None = None   # spr: every acceptable entry
    distractor_notes: dict[str, str] = field(default_factory=dict)  # letter -> why it's wrong
    hint: str | None = None
    template_id: str = ""
    seed: int = 0
    source: str = "programmatic"
    id: str = ""

    def to_dict(self) -> dict:
        d = asdict(self)
        return {k: v for k, v in d.items() if v not in (None, {}, [])}

    def fingerprint(self) -> str:
        """Used for de-duplication and for keeping eval items out of training."""
        text = norm_ws((self.passage or "") + "|" + self.stem + "|" + "|".join(self.choices or []))
        return hashlib.sha1(text.lower().encode()).hexdigest()[:16]


def norm_ws(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


# ---------------------------------------------------------------------------
# Number formatting
# ---------------------------------------------------------------------------

def F(x) -> Fraction:
    return x if isinstance(x, Fraction) else Fraction(x)


def plain(x) -> str:
    """3/4, -2, 5  (used for grid-in answers and plain text)."""
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def tex(x) -> str:
    """LaTeX number: \\frac{3}{4}, -\\frac{3}{4}, 5. Put inside $...$."""
    x = F(x)
    if x.denominator == 1:
        return str(x.numerator)
    sign = "-" if x < 0 else ""
    return f"{sign}\\frac{{{abs(x.numerator)}}}{{{x.denominator}}}"


def m(s: str) -> str:
    """Wrap in inline-math delimiters."""
    return f"${s}$"


def poly(coeffs: list, var: str = "x") -> str:
    """LaTeX polynomial from coefficients, highest degree first. poly([2,-3,1]) -> 2x^2 - 3x + 1"""
    coeffs = [F(c) for c in coeffs]
    deg = len(coeffs) - 1
    out = []
    for i, c in enumerate(coeffs):
        p = deg - i
        if c == 0:
            continue
        mag = abs(c)
        if p == 0:
            body = tex(mag)
        else:
            coef = "" if mag == 1 else tex(mag)
            body = coef + (var if p == 1 else f"{var}^{{{p}}}" if p > 9 else f"{var}^{p}")
        if not out:
            out.append(("-" if c < 0 else "") + body)
        else:
            out.append(("- " if c < 0 else "+ ") + body)
    return " ".join(out) if out else "0"


def signed(c, var: str = "") -> str:
    """'+ 3x' / '- 3x' for appending a term."""
    c = F(c)
    mag = abs(c)
    coef = "" if (mag == 1 and var) else tex(mag)
    return ("- " if c < 0 else "+ ") + coef + var


def money(x) -> str:
    x = F(x)
    if x.denominator == 1:
        return f"\\${x.numerator:,}"
    return f"\\${float(x):,.2f}"


# ---------------------------------------------------------------------------
# Grid-in (SPR) rules: positive answers fit 5 characters, negative fit 6.
# ---------------------------------------------------------------------------

def spr_fits(s: str) -> bool:
    return len(s) <= (6 if s.startswith("-") else 5)


def spr_accepted(x) -> list[str]:
    """Every string the official grid-in rules would accept for value x."""
    x = F(x)
    out: list[str] = []
    p = plain(x)
    if spr_fits(p):
        out.append(p)
    if x.denominator != 1:
        neg = x < 0
        limit = 6 if neg else 5
        v = abs(x)
        exact = _exact_decimal(v)
        if exact is not None:
            cands = [exact]
            if exact.startswith("0."):
                cands.append(exact[1:])
            for c in cands:
                c = ("-" if neg else "") + c
                if spr_fits(c):
                    out.append(c)
        else:
            # repeating decimal: fill every slot, truncated or rounded
            avail = limit - (1 if neg else 0)
            prefixes = [str(int(v)) + "."] if v >= 1 else ["0.", "."]
            frac_part = v - int(v)
            for pre in prefixes:
                room = avail - len(pre)
                if room <= 0:
                    continue
                trunc = int(frac_part * 10**room)
                rnd = int(frac_part * 10**room + Fraction(1, 2))
                for d in (trunc, rnd):
                    if d >= 10**room:
                        continue
                    s = ("-" if neg else "") + f"{pre}{d:0{room}d}"
                    if spr_fits(s):
                        out.append(s)
    seen, res = set(), []
    for s in out:
        if s not in seen:
            seen.add(s)
            res.append(s)
    return res


def _exact_decimal(v: Fraction) -> str | None:
    d = v.denominator
    while d % 2 == 0:
        d //= 2
    while d % 5 == 0:
        d //= 5
    if d != 1:
        return None
    s = f"{float(v):.10f}".rstrip("0").rstrip(".")
    return s


def parse_number(s: str) -> Fraction | None:
    s = s.strip().replace(",", "").replace("$", "").replace("\\", "")
    try:
        if "/" in s:
            a, b = s.split("/", 1)
            return Fraction(a.strip()) / Fraction(b.strip())
        return Fraction(s)
    except (ValueError, ZeroDivisionError):
        return None


# ---------------------------------------------------------------------------
# Multiple-choice assembly
# ---------------------------------------------------------------------------

def build_mcq(rng: random.Random, correct: str, distractors: list[tuple[str, str]],
              sort_numeric: bool = False):
    """correct: choice text. distractors: (choice text, why a student picks it / why it's wrong).

    Returns (choices, answer_letter, notes). Drops duplicate distractors; rejects the
    item if fewer than 3 distinct wrong choices remain (a 3-choice item is not SAT-like).
    """
    seen = {norm_ws(correct).lower()}
    uniq = []
    for text, why in distractors:
        k = norm_ws(text).lower()
        if k in seen:
            continue
        seen.add(k)
        uniq.append((text, why))
    ensure(len(uniq) >= 3, "not enough distinct distractors")
    picked = rng.sample(uniq, 3) if len(uniq) > 3 else uniq
    options = [(correct, None)] + picked
    if sort_numeric:
        # SAT orders numeric choices from least to greatest.
        options.sort(key=lambda o: _numeric_key(o[0]))
    else:
        rng.shuffle(options)
    choices = [o[0] for o in options]
    letter = LETTERS[[o[1] is None for o in options].index(True)]
    notes = {LETTERS[i]: o[1] for i, o in enumerate(options) if o[1] is not None}
    return choices, letter, notes


def _numeric_key(s: str) -> float:
    t = s.replace("$", "").replace("\\%", "").replace("%", "")
    mfrac = re.fullmatch(r"\s*(-?)\\frac\{(-?\d+)\}\{(\d+)\}\s*", t)
    if mfrac:
        v = int(mfrac.group(2)) / int(mfrac.group(3))
        return -v if mfrac.group(1) else v
    mpi = re.fullmatch(r"\s*(-?\d*\.?\d*)\\pi\s*", t)
    if mpi:
        g = mpi.group(1)
        return float(g) if g not in ("", "-") else (-1.0 if g == "-" else 1.0)
    try:
        return float(t.replace(",", "").replace("\\", ""))
    except ValueError:
        return 0.0


# ---------------------------------------------------------------------------
# Generator registry
# ---------------------------------------------------------------------------

@dataclass
class GenSpec:
    func: Callable[[random.Random, str], Question]
    section: str
    domain: str
    skill: str
    template_id: str
    difficulties: tuple = DIFFICULTIES


REGISTRY: list[GenSpec] = []


def register(section: str, domain: str, skill: str, difficulties=DIFFICULTIES):
    def deco(func):
        tid = func.__module__.split(".")[-1] + "." + func.__name__
        REGISTRY.append(GenSpec(func, section, domain, skill, tid, tuple(difficulties)))
        return func
    return deco


def validate(q: Question) -> None:
    """Structural checks every item must pass, whatever generated it."""
    ensure(q.section in (MATH, RW), "bad section")
    ensure(q.difficulty in DIFFICULTIES, "bad difficulty")
    ensure(bool(q.stem.strip()), "empty stem")
    ensure(len(q.solution_steps) >= 1, "no solution")
    if q.format == "mcq":
        ensure(q.choices is not None and len(q.choices) == 4, "need 4 choices")
        ensure(len({norm_ws(c).lower() for c in q.choices}) == 4, "duplicate choices")
        ensure(q.answer in LETTERS, "answer must be a letter")
        ensure(all(c.strip() for c in q.choices), "empty choice")
    elif q.format == "spr":
        ensure(q.choices is None, "spr has no choices")
        ensure(bool(q.accepted_answers), "spr needs accepted answers")
        ensure(all(spr_fits(a) for a in q.accepted_answers), "answer doesn't fit grid")
    else:
        raise GenReject("bad format")
    for text in [q.stem, *(q.choices or [])]:
        ensure(len(re.findall(r"(?<!\\)\$", text)) % 2 == 0, "unbalanced $ math delimiters")


def run_generator(spec: GenSpec, seed: int, difficulty: str, max_tries: int = 50) -> Question:
    """Try seeds seed, seed+1M, ... until a valid item comes out."""
    last = None
    for t in range(max_tries):
        s = seed + t * 1_000_003
        rng = random.Random(f"{spec.template_id}|{difficulty}|{s}")
        try:
            q = spec.func(rng, difficulty)
            q.section, q.domain, q.skill = spec.section, spec.domain, spec.skill
            q.difficulty, q.template_id, q.seed = difficulty, spec.template_id, s
            validate(q)
            q.id = f"{spec.template_id}:{difficulty}:{s}"
            return q
        except GenReject as e:
            last = e
    raise RuntimeError(f"{spec.template_id} ({difficulty}) kept failing: {last}")


def mcq_q(choices, letter, notes, **kw) -> Question:
    return Question(section="", domain="", skill="", difficulty="", format="mcq",
                    choices=choices, answer=letter, distractor_notes=notes, **kw)


def spr_q(value, **kw) -> Question:
    acc = spr_accepted(value)
    ensure(bool(acc), "answer can't be gridded")
    return Question(section="", domain="", skill="", difficulty="", format="spr",
                    answer=acc[0], accepted_answers=acc, **kw)


def pick_format(rng: random.Random, spr_share: float = 0.3) -> str:
    """About a quarter to a third of SAT math questions are grid-ins."""
    return "spr" if rng.random() < spr_share else "mcq"
