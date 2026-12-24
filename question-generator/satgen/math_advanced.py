"""Math domain: Advanced Math (about 35% of SAT Math): quadratics, exponentials,
polynomials, functions, equivalent expressions."""
import math
from fractions import Fraction as Fr

from .core import (MATH, build_mcq, ensure, m, mcq_q, pick_format, plain, poly, register,
                   signed, spr_q, tex)

D = "Advanced Math"


def _eval(coeffs, x):
    r = Fr(0)
    for c in coeffs:
        r = r * x + c
    return r


def _mul(p, q):
    out = [Fr(0)] * (len(p) + len(q) - 1)
    for i, a in enumerate(p):
        for j, b in enumerate(q):
            out[i + j] += a * b
    return out


@register(MATH, D, "Nonlinear equations in one variable and systems of equations in two variables")
def quadratic_roots(rng, diff):
    if diff == "hard":
        q1, q2 = rng.choice([1, 2, 3]), rng.choice([2, 3, 5])
        p1, p2 = rng.choice([k for k in range(-7, 8) if k]), rng.choice([k for k in range(-7, 8) if k])
        r1, r2 = Fr(p1, q1), Fr(p2, q2)
        coeffs = _mul([q1, -p1], [q2, -p2])
    else:
        r1, r2 = Fr(rng.randint(-9, 9)), Fr(rng.randint(-9, 9))
        lead = 1 if diff == "easy" else rng.choice([1, 2, 3, -1])
        coeffs = [lead * c for c in _mul([1, -r1], [1, -r2])]
    ensure(r1 != r2 and r1 != 0 and r2 != 0)
    ensure(_eval(coeffs, r1) == 0 and _eval(coeffs, r2) == 0, "roots check")
    a, b, c = coeffs
    eq = m(poly(coeffs) + " = 0")
    if diff == "easy":
        ensure(max(r1, r2) > 0)
        val = max(r1, r2)
        stem = f"What is the positive solution to the equation {eq}?" if min(r1, r2) < 0 else \
            f"What is the greater solution to the equation {eq}?"
        steps = [f"Factor: find two numbers that multiply to {tex(c)} and add to {tex(b)}: {tex(-r1)} and {tex(-r2)}.",
                 f"{m(f'(x {signed(-r1)})(x {signed(-r2)}) = 0')}, so {m(f'x = {tex(r1)}')} or {m(f'x = {tex(r2)}')}.",
                 f"The answer is {m(tex(val))}."]
        wrong = [(m(tex(-val)), "Used the numbers from the factors without flipping the sign."),
                 (m(tex(min(r1, r2))), "Picked the other solution."),
                 (m(tex(-min(r1, r2))), "Sign error on the other factor."),
                 (m(tex(abs(b))), "Gave the coefficient of x instead of a solution.")]
    else:
        ask = "sum" if diff == "medium" else rng.choice(["sum", "product"])
        val = r1 + r2 if ask == "sum" else r1 * r2
        ensure(val != 0)
        stem = f"What is the {ask} of the solutions to {eq}?"
        steps = [f"For {m('ax^2 + bx + c = 0')}, the {ask} of the solutions is {m('-\\frac{b}{a}' if ask == 'sum' else '\\frac{c}{a}')}.",
                 f"Here {m(f'a = {tex(a)}')}, {m(f'b = {tex(b)}')}, {m(f'c = {tex(c)}')}, so the {ask} is {m(tex(val))}.",
                 f"Check by factoring: the solutions are {m(tex(r1))} and {m(tex(r2))}."]
        wrong = [(m(tex(-val)), "Forgot the negative sign in -b/a." if ask == "sum" else "Sign error in c/a."),
                 (m(tex(r1 * r2 if ask == "sum" else r1 + r2)), "Computed the product instead of the sum." if ask == "sum" else "Computed the sum instead of the product."),
                 (m(tex(b if ask == "sum" else c)), "Did not divide by the leading coefficient."),
                 (m(tex(-b if ask == "sum" else -c)), "Did not divide by the leading coefficient.")]
    hint = "Try factoring, or use the relationship between the coefficients and the solutions."
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(val)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Nonlinear functions")
def quadratic_vertex(rng, diff):
    a = rng.choice([1, 2, 3, -1, -2]) if diff != "easy" else rng.choice([1, -1])
    h = rng.choice([k for k in range(-8, 9) if k])
    k = rng.randint(-20, 20)
    coeffs = [Fr(a), Fr(-2 * a * h), Fr(a * h * h + k)]
    ensure(all(_eval(coeffs, h) <= _eval(coeffs, h + d) for d in (-2, -1, 1, 2)) if a > 0 else
           all(_eval(coeffs, h) >= _eval(coeffs, h + d) for d in (-2, -1, 1, 2)), "vertex check")
    word = "minimum" if a > 0 else "maximum"
    if diff == "easy":
        stem = f"The function {m('f')} is defined by {m(f'f(x) = {tex(a) if abs(a) != 1 else ('-' if a < 0 else '')}(x {signed(-h)})^2 {signed(k)}')}. What is the {word} value of {m('f(x)')}?"
        val = Fr(k)
        steps = [f"In vertex form {m('a(x - h)^2 + k')}, the vertex is {m('(h, k)')}.",
                 f"The squared term is {'never negative' if a > 0 else 'never positive after multiplying by a negative'}, so the {word} happens when {m(f'x = {h}')}.",
                 f"The {word} value is {m(tex(k))}."]
        wrong = [(m(str(h)), "Gave the x-coordinate of the vertex instead of the value."),
                 (m(str(-h)), "Read h with the wrong sign and gave it as the value."),
                 (m(str(-k)), "Sign error on k."),
                 (m(tex(_eval(coeffs, 0))), "Gave f(0), the y-intercept.")]
    elif diff == "medium":
        stem = f"The function {m('f')} is defined by {m('f(x) = ' + poly(coeffs))}. For what value of {m('x')} does {m('f(x)')} reach its {word}?"
        val = Fr(h)
        steps = [f"The vertex x-coordinate is {m('-\\frac{b}{2a}')}.",
                 f"{m(f'-\\frac{{{tex(coeffs[1])}}}{{2({a})}} = {h}')}."]
        wrong = [(m(str(-h)), "Forgot the negative sign in -b/(2a)."),
                 (m(tex(-coeffs[1] / a)), "Divided by a instead of 2a."),
                 (m(tex(_eval(coeffs, h))), f"Gave the {word} value instead of the x-value."),
                 (m(tex(coeffs[2])), "Gave the constant term.")]
    else:
        stem = f"The function {m('f')} is defined by {m('f(x) = ' + poly(coeffs))}. What is the {word} value of {m('f')}?"
        val = Fr(k)
        steps = [f"Vertex x-coordinate: {m(f'-\\frac{{{tex(coeffs[1])}}}{{2({a})}} = {h}')}.",
                 f"{m(f'f({h}) = {tex(k)}')}, so the {word} value is {m(tex(k))}.",
                 f"(Completing the square gives {m(f'f(x) = {a}(x {signed(-h)})^2 {signed(k)}')}, which confirms it.)"]
        wrong = [(m(str(h)), "Gave the x-coordinate of the vertex."),
                 (m(tex(coeffs[2])), "Gave the constant term (the y-intercept)."),
                 (m(tex(_eval(coeffs, -h))), "Plugged in -h instead of h."),
                 (m(str(-k)), "Sign error.")]
    hint = "Where is the vertex of the parabola?"
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(val)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


_GROWTH = [
    ("The population of a town", "people", "increases", "year"),
    ("The value of a used car", "dollars", "decreases", "year"),
    ("The number of bacteria in a sample", "bacteria", "increases", "hour"),
    ("The amount of a medication in a patient's bloodstream", "milligrams", "decreases", "hour"),
    ("The number of subscribers to a newsletter", "subscribers", "increases", "month"),
    ("The mass of a radioactive substance", "grams", "decreases", "day"),
]


@register(MATH, D, "Nonlinear functions")
def exponential_model(rng, diff):
    what, units, direction, per = rng.choice(_GROWTH)
    up = direction == "increases"
    P = rng.choice([200, 500, 800, 1200, 1500, 2400, 3000, 5000])
    r = rng.choice([2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25])
    base = Fr(100 + r, 100) if up else Fr(100 - r, 100)
    base_s = str(float(base)).rstrip("0").rstrip(".")
    if diff == "easy":
        stem = (f"{what} {direction} by {r}% each {per}. It is {P:,} {units} at time {m('t = 0')}. "
                f"Which equation models the amount {m('A')} after {m('t')} {per}s?")
        correct = m(f"A = {P}({base_s})^t")
        other = str(float(Fr(100 - r, 100) if up else Fr(100 + r, 100))).rstrip("0").rstrip(".")
        wrong = [(m(f"A = {P}({other})^t"), f"Used {'decay' if up else 'growth'} instead of {'growth' if up else 'decay'}."),
                 (m(f"A = {P}(0.{r:02d})^t"), f"Used the rate alone as the base; the base must be 1 {'+' if up else '-'} the rate."),
                 (m(f"A = {P}(1 {'+' if up else '-'} {r / 100:g}t)"), "Used a linear model; a percent change each period is exponential."),
                 (m(f"A = {P}({r})^t"), "Used the percent itself as the base.")]
        steps = [f"A fixed percent change each {per} means an exponential model {m('A = P(b)^t')}.",
                 f"{'Growth' if up else 'Decay'} of {r}% means each {per} the amount is multiplied by {m(f'1 {'+' if up else '-'} {r / 100:g} = {base_s}')}.",
                 f"With {m(f'P = {P}')}: {m(f'A = {P}({base_s})^t')}."]
        ch, letter, notes = build_mcq(rng, correct, wrong)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps,
                     hint="What do you multiply by each period when something changes by a fixed percent?")
    if diff == "medium":
        t = rng.choice([2, 3])
        val = P * base ** t
        ensure(val.denominator == 1 or (val * 100).denominator == 1)
        stem = (f"{what} {direction} by {r}% each {per}. At {m('t = 0')} it is {P:,} {units}. "
                f"To the nearest whole number, how many {units} will there be after {t} {per}s?")
        ans = Fr(round(val))
        steps = [f"Multiply by {base_s} once per {per}: {m(f'{P}({base_s})^{t}')}.",
                 f"{m(f'{P}({base_s})^{t} = {float(val):g}')}, which rounds to {plain(ans)}."]
        lin = P * (1 + (Fr(r, 100) if up else -Fr(r, 100)) * t)
        wrong = [(f"{int(round(lin)):,}", "Applied the percent to the starting amount each time (linear), not compounded."),
                 (f"{int(round(P * base ** (t - 1))):,}", f"Applied the change only {t - 1} time(s)."),
                 (f"{int(round(P * base ** (t + 1))):,}", f"Applied the change {t + 1} times."),
                 (f"{int(round(P * (Fr(100 - r, 100) if up else Fr(100 + r, 100)) ** t)):,}", "Used growth/decay in the wrong direction.")]
        if pick_format(rng) == "spr":
            return spr_q(ans, stem=stem, solution_steps=steps, hint="Multiply by the same factor once for each period.")
        ch, letter, notes = build_mcq(rng, f"{int(ans):,}", wrong, sort_numeric=True)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Multiply by the same factor once for each period.")
    # hard: change period differs from time unit
    months = rng.choice([3, 4, 6])
    per_year = 12 // months
    stem = (f"An investment account starts with \\${P:,} and its value {'increases' if up else 'decreases'} by {r}% every {months} months. "
            f"Which function gives the value {m('V(t)')}, in dollars, after {m('t')} years?")
    correct = m(f"V(t) = {P}({base_s})^{{{per_year}t}}")
    wrong = [(m(f"V(t) = {P}({base_s})^{{t}}"), "Applied the change once per year instead of once per period."),
             (m(f"V(t) = {P}({base_s})^{{\\frac{{t}}{{{per_year}}}}}"), "Divided by the number of periods per year instead of multiplying."),
             (m(f"V(t) = {P}({base_s})^{{{months}t}}"), f"Used the number of months ({months}) as the number of periods per year."),
             (m(f"V(t) = {P}({str(float(1 + (Fr(r * per_year, 100) if up else -Fr(r * per_year, 100)))).rstrip('0').rstrip('.')})^{{t}}"),
              "Multiplied the percent by the periods per year; percent changes compound, they don't add.")]
    steps = [f"There are {m(f'12 \\div {months} = {per_year}')} periods in a year, so after t years there have been {m(f'{per_year}t')} periods.",
             f"Each period multiplies the value by {base_s}.",
             f"{m(f'V(t) = {P}({base_s})^{{{per_year}t}}')}."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps,
                 hint="How many times does the change happen in one year?")


@register(MATH, D, "Nonlinear functions")
def function_composition(rng, diff):
    a, b = rng.choice([2, 3, 4, -2, -3, 5]), rng.randint(-9, 9)
    c, d = rng.choice([1, 2, 3, -1]), rng.randint(-8, 8)
    k = rng.randint(-4, 5)
    f = lambda x: a * x + b
    g = lambda x: c * x * x + d
    if diff == "easy":
        val = Fr(g(k))
        stem = f"The function {m('g')} is defined by {m('g(x) = ' + poly([c, 0, d]))}. What is the value of {m(f'g({k})')}?"
        steps = [f"Substitute {k} for x: {m(f'{tex(c) if abs(c) != 1 else ('-' if c < 0 else '')}({k})^2 {signed(d)} = {val}')}."]
        wrong = [(m(str(c * 2 * k + d)), "Multiplied by 2 instead of squaring."),
                 (m(str(-c * k * k + d)), f"Computed {m(f'-{abs(k)}^2')} instead of {m(f'({k})^2')}." if k < 0 else "Sign error."),
                 (m(str((c * k) ** 2 + d)), "Squared the coefficient too."),
                 (m(str(c * k * k - d)), "Sign error on the constant.")]
    else:
        inner, outer = (g, f) if rng.random() < 0.5 else (f, g)
        names = ("g", "f") if inner is g else ("f", "g")
        val = Fr(outer(inner(k)))
        stem = (f"The functions {m('f')} and {m('g')} are defined by {m('f(x) = ' + poly([a, b]))} and {m('g(x) = ' + poly([c, 0, d]))}. "
                f"What is the value of {m(f'{names[1]}({names[0]}({k}))')}?")
        def sub(name, v):
            if name == "f":
                return f"{a}({v})" + (f" {signed(b)}" if b else "")
            lead = "" if c == 1 else "-" if c == -1 else str(c)
            return f"{lead}({v})^2" + (f" {signed(d)}" if d else "")
        steps = [f"Work from the inside out: {m(f'{names[0]}({k}) = {sub(names[0], k)} = {inner(k)}')}.",
                 f"Then {m(f'{names[1]}({inner(k)}) = {sub(names[1], inner(k))} = {val}')}."]
        wrong = [(m(str(inner(outer(k)))), "Composed in the wrong order."),
                 (m(str(f(k) * g(k))), "Multiplied f(k) and g(k) instead of composing."),
                 (m(str(f(k) + g(k))), "Added f(k) and g(k) instead of composing."),
                 (m(str(outer(k))), "Applied only the outer function.")]
    hint = "Evaluate the inside function first."
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(val)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Equivalent expressions")
def expand_product(rng, diff):
    a, b = rng.choice([1, 2, 3, 4, 5]), rng.choice([k for k in range(-9, 10) if k])
    c, d = rng.choice([1, 2, 3, -2]), rng.choice([k for k in range(-9, 10) if k])
    if diff == "easy":
        a = c = 1
    prod = _mul([a, b], [c, d])
    for x in (-3, 0, 2, 7):  # equivalence check at several points
        ensure(_eval(prod, x) == (a * x + b) * (c * x + d))
    lhs = f"({poly([a, b])})({poly([c, d])})"
    if diff == "hard":
        e = rng.choice([k for k in range(-5, 6) if k])
        lhs = f"{lhs} {signed(e, 'x')}"
        prod = [prod[0], prod[1] + e, prod[2]]
    stem = f"Which expression is equivalent to {m(lhs)}?"
    steps = [f"Multiply each term in the first factor by each term in the second (FOIL): "
             f"{m(f'{tex(a * c)}x^2 {signed(a * d, 'x')} {signed(b * c, 'x')} {signed(b * d)}')}.",
             f"Combine like terms: {m(poly(prod))}."]
    if diff == "hard":
        steps.append("The extra x-term is combined with the middle term.")
    p0, p1, p2 = prod
    wrong = [(m(poly([p0, 0, p2] if p1 else [p0, 1, p2])), "Forgot the middle (outer + inner) terms."),
             (m(poly([p0, p1 - 2 * b * c, p2])), "Sign or arithmetic error in the middle term."),
             (m(poly([p0, -p1, p2])), "Sign error in the middle term."),
             (m(poly([p0, p1, -p2])), "Sign error when multiplying the constants."),
             (m(poly([a + c, b + d])), "Added the factors instead of multiplying.")]
    ch, letter, notes = build_mcq(rng, m(poly(prod)), wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Multiply every term by every term, then combine like terms.")


@register(MATH, D, "Nonlinear equations in one variable and systems of equations in two variables")
def discriminant(rng, diff):
    if diff == "easy":
        a = rng.choice([1, 2, 3])
        b = rng.randint(-10, 10)
        c = rng.randint(-10, 10)
        disc = b * b - 4 * a * c
        n = 2 if disc > 0 else (1 if disc == 0 else 0)
        stem = f"How many distinct real solutions does the equation {m(poly([a, b, c]) + ' = 0')} have?"
        steps = [f"Use the discriminant {m('b^2 - 4ac')}: {m(f'({b})^2 - 4({a})({c}) = {disc}')}.",
                 f"{'Positive' if disc > 0 else 'Zero' if disc == 0 else 'Negative'}, so there {'are 2 real solutions' if n == 2 else 'is exactly 1 real solution' if n == 1 else 'are no real solutions'}."]
        opts = {0: "Zero", 1: "Exactly one", 2: "Exactly two", 3: "Infinitely many"}
        wrong = [(opts[i], "Misjudged the sign of the discriminant." if i != 3 else "A quadratic can't have infinitely many solutions.") for i in opts if i != n]
        ch, letter, notes = build_mcq(rng, opts[n], wrong)
        ch.sort(key=lambda s: ["Zero", "Exactly one", "Exactly two", "Infinitely many"].index(s))
        letter = "ABCD"[ch.index(opts[n])]
        notes = {"ABCD"[i]: wrong[[w[0] for w in wrong].index(t)][1] for i, t in enumerate(ch) if t != opts[n]}
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Compute b^2 - 4ac.")
    # exactly one solution: find b>0
    a = rng.choice([1, 1, 4, 9]) if diff == "hard" else 1
    s = rng.randint(2, 9)
    c = s * s
    b = 2 * s * int(math.isqrt(a))
    ensure(b * b - 4 * a * c == 0)
    stem = (f"In the equation {m(poly([a, 0, c]).replace(' + ', ' + bx + ', 1) + ' = 0')}, {m('b')} is a positive constant. "
            f"If the equation has exactly one real solution, what is the value of {m('b')}?")
    steps = [f"Exactly one real solution means the discriminant is zero: {m(f'b^2 - 4({a})({c}) = 0')}.",
             f"{m(f'b^2 = {4 * a * c}')}, so {m(f'b = {b}')} (b is positive)."]
    wrong = [(m(str(s)), "Took the square root of c but did not double it."),
             (m(str(4 * a * c)), "Gave b^2 instead of b."),
             (m(str(c)), "Used c itself."),
             (m(str(2 * c)), "Doubled c instead of its square root.")]
    hint = "One real solution means the discriminant equals zero."
    if pick_format(rng, 0.4) == "spr":
        return spr_q(b, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(str(b)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Nonlinear functions")
def polynomial_factor(rng, diff):
    r = rng.choice([k for k in range(-4, 5) if k])
    a, b = rng.randint(-6, 6), rng.randint(-9, 9)
    if diff == "easy":
        # remainder theorem
        d = rng.randint(-12, 12)
        coeffs = [1, a, b, d]
        val = _eval(coeffs, r)
        stem = (f"The polynomial {m('p(x) = ' + poly(coeffs))} is divided by {m(f'x {signed(-r)}')}. What is the remainder?")
        steps = [f"Remainder theorem: the remainder when dividing by {m(f'x {signed(-r)}')} is {m(f'p({r})')}.",
                 f"{m(f'p({r}) = ({r})^3 {signed(a)}({r})^2 {signed(b)}({r}) {signed(d)} = {tex(val)}')}."]
        wrong = [(m(tex(_eval(coeffs, -r))), f"Evaluated p({-r}) instead of p({r})."),
                 (m(tex(d)), "Gave the constant term."),
                 (m(tex(-val)), "Sign error."),
                 (m(tex(val + 1)), "Arithmetic slip.")]
    else:
        k = -(r ** 3 + a * r * r + b * r)
        coeffs = [1, a, b, k]
        ensure(_eval(coeffs, r) == 0, "factor check")
        val = Fr(k)
        stem = (f"In the polynomial {m('p(x) = ' + poly([1, a, b, 0]) + ' + k')}, "
                f"{m('k')} is a constant. If {m(f'x {signed(-r)}')} is a factor of {m('p(x)')}, what is the value of {m('k')}?")
        steps = [f"If {m(f'x {signed(-r)}')} is a factor, then {m(f'p({r}) = 0')}.",
                 f"{m(f'({r})^3 {signed(a)}({r})^2 {signed(b)}({r}) + k = 0')}, so {m(f'{r ** 3 + a * r * r + b * r} + k = 0')} and {m(f'k = {k}')}."]
        wrong = [(m(tex(-(-r ** 3 + a * r * r - b * r))), f"Used x = {-r} (wrong sign from the factor)."),
                 (m(tex(-k)), "Sign error when solving for k."),
                 (m(str(r)), "Gave the root instead of k."),
                 (m(tex(-k + 2 * r)), "Arithmetic slip.")]
    hint = "If x - r is a factor (or divisor), what is special about p(r)?"
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(val)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Equivalent expressions")
def exponent_rules(rng, diff):
    if diff == "easy":
        p, q, s = rng.randint(2, 9), rng.randint(2, 9), rng.randint(1, 6)
        e = p + q - s
        ensure(e not in (0, 1))
        stem = f"Which expression is equivalent to {m(f'\\frac{{x^{{{p}}} \\cdot x^{{{q}}}}}{{x^{{{s}}}}}')}, where {m('x > 0')}?"
        correct = m(f"x^{{{e}}}")
        wrong = [(m(f"x^{{{p * q - s}}}"), "Multiplied exponents when multiplying powers; you add them."),
                 (m(f"x^{{{p * q // s if p * q % s == 0 else p + q + s}}}"), "Divided (or added) exponents incorrectly."),
                 (m(f"x^{{{p + q + s}}}"), "Added the exponent of the denominator instead of subtracting."),
                 (m(f"x^{{{e + 1}}}"), "Arithmetic slip.")]
        steps = [f"Same base, multiply: add exponents, {p} + {q} = {p + q}.", f"Divide: subtract, {p + q} - {s} = {e}.", f"Result: {m(f'x^{{{e}}}')}."]
    else:
        n = rng.choice([2, 3, 4, 5])
        mm = rng.choice([k for k in range(1, 12) if math.gcd(k, n) == 1 and k != n])
        e = Fr(mm, n)
        root = "\\sqrt" if n == 2 else f"\\sqrt[{n}]"
        stem = f"Which expression is equivalent to {m(f'{root}{{x^{{{mm}}}}}')}, where {m('x > 0')}?"
        correct = m(f"x^{{{tex(e)}}}")
        wrong = [(m(f"x^{{{tex(Fr(n, mm))}}}"), "Flipped the fraction: the root's index goes in the denominator."),
                 (m(f"x^{{{mm * n}}}"), "Multiplied the exponent by the index."),
                 (m(f"x^{{{mm - n}}}"), "Subtracted the index from the exponent."),
                 (m(f"x^{{{mm + n}}}"), "Added the index to the exponent.")]
        steps = [f"An nth root is the same as the exponent 1/n, so {m(f'{root}{{x^{{{mm}}}}} = (x^{{{mm}}})^{{\\frac{{1}}{{{n}}}}}')}.",
                 f"Multiply exponents: {m(f'{mm} \\cdot \\frac{{1}}{{{n}}} = {tex(e)}')}."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Review the exponent rules for products, quotients and roots.")
