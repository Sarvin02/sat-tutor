"""Math domain: Algebra (about 35% of SAT Math).

Every generator follows the same recipe:
  1. pick the answer first,
  2. build the problem around it,
  3. build wrong choices from REAL student mistakes (each gets a note saying which mistake),
  4. re-check the answer by an independent route with ensure(...).
"""
from fractions import Fraction as Fr

from .core import (MATH, build_mcq, ensure, m, mcq_q, money, pick_format, plain, poly,
                   register, signed, spr_q, tex)

D = "Algebra"


@register(MATH, D, "Linear equations in one variable")
def linear_one_var(rng, diff):
    if diff == "easy":
        x = Fr(rng.randint(-9, 12))
        a = rng.choice([2, 3, 4, 5, 6, 7, 8, 9])
        b = rng.randint(-20, 20)
        ensure(b != 0)
        c = a * x + b
        stem = f"If {m(poly([a, b]) + ' = ' + tex(c))}, what is the value of {m('x')}?"
        steps = [f"Undo the constant: {m(f'{a}x = {tex(c)} {signed(-b)}')}, so {m(f'{a}x = {tex(c - b)}')}.",
                 f"Divide both sides by {a}: {m('x = ' + tex(x))}."]
        wrong = [(m(tex((c + b) / a)), "Added the constant to both sides instead of subtracting it."),
                 (m(tex(c - b)), "Forgot to divide by the coefficient of x."),
                 (m(tex(-x)), "Made a sign error when solving."),
                 (m(tex(c / a - b)), "Divided only the right side by the coefficient before moving the constant.")]
        hint = "Get the x-term by itself first, then divide by its coefficient."
    else:
        a = rng.randint(2, 7)
        b = rng.randint(-9, 9)
        c = rng.choice([k for k in range(-6, 9) if k not in (0, a, -a)])
        if diff == "medium":
            x = Fr(rng.randint(-8, 10))
        else:
            x = Fr(rng.randint(-40, 40), rng.choice([2, 3, 4, 5, 7]))
            ensure(x.denominator != 1)
        d = a * (x + b) - c * x
        ensure(d.denominator == 1 and b != 0)
        lhs = f"{a}(x {signed(b)})"
        rhs = poly([c, d])
        stem = f"{m(lhs + ' = ' + rhs)}\n\nWhat is the solution to the given equation?"
        steps = [f"Distribute on the left: {m(poly([a, a * b]) + ' = ' + rhs)}.",
                 f"Collect x-terms on one side: {m(f'{a - c}x = {tex(d - a * b)}')}.",
                 f"Divide by {a - c}: {m('x = ' + tex(x))}.",
                 f"Check: left side {m(f'{a}({tex(x)} {signed(b)}) = {tex(a * (x + b))}')}, right side {m(tex(c * x + d))}. They match."]
        wrong = [(m(tex(Fr(d - b, a - c))), f"Forgot to distribute the {a} to the second term inside the parentheses."),
                 (m(tex(Fr(d + a * b, a - c))), "Moved the constant term to the other side without changing its sign."),
                 (m(tex(Fr(d - a * b, a + c))), "Added the x-terms instead of subtracting them when collecting."),
                 (m(tex(-x)), "Made a sign error in the last step.")]
        hint = "Distribute first, then get all the x-terms on one side."
    if diff == "easy":
        ensure(a * x + b == c, "substitution check")
    else:
        ensure(a * (x + b) == c * x + d, "substitution check")
    if pick_format(rng) == "spr":
        return spr_q(x, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(x)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


_SERVICES = [
    ("A plumber", "a one-time service fee", "hour", "hours of work"),
    ("A bike rental shop", "a fixed rental fee", "hour", "hours"),
    ("A phone company", "a monthly base charge", "gigabyte", "gigabytes of data used"),
    ("A moving company", "a flat booking fee", "mile", "miles driven"),
    ("An online tutoring service", "a one-time sign-up fee", "session", "sessions"),
    ("A taxi company", "a fixed pickup fee", "mile", "miles traveled"),
    ("A photographer", "a flat booking fee", "hour", "hours of shooting"),
    ("A kayak rental", "a one-time safety-gear fee", "hour", "hours"),
]


@register(MATH, D, "Linear equations in two variables")
def linear_cost_model(rng, diff):
    who, fee_name, unit, units = rng.choice(_SERVICES)
    fee = rng.choice(range(15, 120, 5))
    rate = rng.choice(range(4, 60, 2))
    who_l = who[0].lower() + who[1:]
    if diff == "easy":
        stem = (f"{who} charges {fee_name} of {money(fee)} plus {money(rate)} per {unit}. "
                f"Which equation gives the total charge {m('C')}, in dollars, for {m('n')} {units}?")
        correct = m(f"C = {rate}n + {fee}")
        wrong = [(m(f"C = {fee}n + {rate}"), "Swapped the per-unit rate and the one-time fee."),
                 (m(f"C = {rate + fee}n"), "Added the fee and the rate, then multiplied the total by n."),
                 (m(f"C = {rate}n - {fee}"), "Subtracted the fee instead of adding it."),
                 (m(f"C = {rate}(n + {fee})"), "Multiplied the fee by the rate too.")]
        steps = [f"The fee is paid once, so it is the constant term: {fee}.",
                 f"Each {unit} adds {money(rate)}, so the variable term is {m(f'{rate}n')}.",
                 f"Total: {m(f'C = {rate}n + {fee}')}."]
        ch, letter, notes = build_mcq(rng, correct, wrong)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps,
                     hint="Which amount is paid once, and which is paid again for each unit?")
    if diff == "medium":
        stem = (f"The equation {m(f'C = {rate}n + {fee}')} gives the total charge {m('C')}, in dollars, "
                f"that {who_l} charges for {m('n')} {units}. What is the best interpretation of {rate} in this context?")
        correct = f"The charge, in dollars, for each additional {unit}"
        wrong = [(f"The one-time charge, in dollars, before any {units} are counted", "That describes the constant term, not the coefficient of n."),
                 (f"The total charge, in dollars, for {rate} {units}", "Read the coefficient as a number of units."),
                 (f"The number of {units} that can be bought for {money(fee)}", "Mixed up the rate with a quantity."),
                 (f"The total charge, in dollars, for 1 {unit}", f"The total for 1 {unit} is {rate} + {fee} = {rate + fee}, because the fee is included.")]
        steps = [f"In {m('C = mn + b')}, the coefficient {m('m')} is how much C changes when n goes up by 1.",
                 f"So {rate} is the extra cost in dollars for each additional {unit}."]
        ch, letter, notes = build_mcq(rng, correct, wrong)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps,
                     hint=f"What happens to C when n increases by 1?")
    # hard: recover the fee from two data points
    n1, n2 = sorted(rng.sample(range(2, 15), 2))
    c1, c2 = rate * n1 + fee, rate * n2 + fee
    stem = (f"{who} charges {fee_name} plus a constant amount per {unit}. The total charge is {money(c1)} for "
            f"{n1} {units} and {money(c2)} for {n2} {units}. What is the {fee_name.split(' ', 1)[1]}, in dollars?")
    r = Fr(c2 - c1, n2 - n1)
    ensure(r == rate and c1 - r * n1 == fee)
    steps = [f"Rate per {unit}: {m(f'\\frac{{{c2} - {c1}}}{{{n2} - {n1}}} = {tex(r)}')} dollars.",
             f"Fee: {m(f'{c1} - {tex(r)}({n1}) = {fee}')}."]
    wrong = [(m(str(rate)), "Gave the per-unit rate instead of the fee."),
             (m(str(c1 - c2 + c1)), "Extrapolated backward by the wrong number of units."),
             (m(tex(Fr(c1, n1))), "Divided the total by the number of units, ignoring the fee."),
             (m(str(c2 - c1)), "Took the difference of the totals.")]
    if pick_format(rng, 0.5) == "spr":
        return spr_q(fee, stem=stem, solution_steps=steps, hint="Find the rate per unit first from the two totals.")
    ch, letter, notes = build_mcq(rng, m(str(fee)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps,
                 hint="Find the rate per unit first from the two totals.")


def _coef_line(a, b, c):
    """ax + by = c in LaTeX."""
    left = ("-" if a == -1 else "" if a == 1 else tex(a)) + "x"
    return f"{left} {signed(b, 'y')} = {tex(c)}"


@register(MATH, D, "Systems of two linear equations in two variables")
def linear_system(rng, diff):
    rng_x = range(-6, 9) if diff != "hard" else range(-12, 13)
    x, y = Fr(rng.choice(rng_x)), Fr(rng.choice(rng_x))
    while True:
        a1, b1, a2, b2 = (rng.choice([k for k in range(-7, 8) if k]) for _ in range(4))
        if diff == "easy":
            b1, b2 = 1, -1  # elimination by adding
        if a1 * b2 - a2 * b1 != 0:
            break
    c1, c2 = a1 * x + b1 * y, a2 * x + b2 * y
    det = a1 * b2 - a2 * b1
    xs, ys = Fr(c1 * b2 - c2 * b1, det), Fr(a1 * c2 - a2 * c1, det)   # Cramer's rule: independent check
    ensure(xs == x and ys == y)
    ask = {"easy": "x", "medium": rng.choice(["y", "x + y"]), "hard": rng.choice(["x - y", "xy", "2x + y"])}[diff]
    val = {"x": x, "y": y, "x + y": x + y, "x - y": x - y, "xy": x * y, "2x + y": 2 * x + y}[ask]
    stem = (f"$$\\begin{{aligned}} {_coef_line(a1, b1, c1)} \\\\ {_coef_line(a2, b2, c2)} \\end{{aligned}}$$\n\n"
            f"The solution to the given system of equations is {m('(x, y)')}. What is the value of {m(ask)}?")
    steps = []
    if diff == "easy":
        steps.append(f"Add the equations to eliminate y: {m(f'{a1 + a2}x = {tex(c1 + c2)}')}, so {m('x = ' + tex(x))}.")
    else:
        steps.append(f"Eliminate a variable (or use substitution). Multiply the first equation by {a2} and the second by {a1}, then subtract: "
                     f"{m(f'{tex(b1 * a2 - b2 * a1)}y = {tex(c1 * a2 - c2 * a1)}')}, so {m('y = ' + tex(y))}.")
        steps.append(f"Substitute back into the first equation to get {m('x = ' + tex(x))}.")
    steps.append(f"Check in both equations: {m(f'{tex(a1)}({tex(x)}) {signed(b1)}({tex(y)}) = {tex(c1)}')} and "
                 f"{m(f'{tex(a2)}({tex(x)}) {signed(b2)}({tex(y)}) = {tex(c2)}')}.")
    if ask != "x":
        steps.append(f"So {m(f'{ask} = {tex(val)}')}.")
    wrong = [(m(tex(y if ask != "y" else x)), "Gave the value of the other variable."),
             (m(tex(-val)), "Made a sign error while eliminating."),
             (m(tex(x + y)), "Computed x + y instead of what was asked."),
             (m(tex(x - y)), "Computed x - y instead of what was asked."),
             (m(tex(val + 1)), "Arithmetic slip when substituting back.")]
    hint = "Line up the equations and eliminate one variable by adding or subtracting."
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(val)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


_CARRY = [
    ("An elevator", "a maximum load of {W} pounds", "A worker weighing {d} pounds rides with boxes that each weigh {b} pounds", "boxes"),
    ("A delivery van", "a maximum cargo weight of {W} pounds", "The driver's equipment weighs {d} pounds and each crate weighs {b} pounds", "crates"),
    ("A small boat", "a weight limit of {W} kilograms", "The captain weighs {d} kilograms and each bag of supplies weighs {b} kilograms", "bags of supplies"),
    ("A shipping pallet", "a maximum load of {W} kilograms", "The empty pallet weighs {d} kilograms and each carton weighs {b} kilograms", "cartons"),
]


@register(MATH, D, "Linear inequalities in one or two variables")
def inequality_capacity(rng, diff):
    name, cap, setup, things = rng.choice(_CARRY)
    b = rng.choice([12, 15, 18, 22, 25, 30, 35, 40, 45])
    d = rng.choice(range(60, 260, 5))
    ans = rng.randint(8, 40)
    W = d + ans * b + rng.randint(1, b - 1)  # leftover space smaller than one box
    ensure(ans * b + d <= W < (ans + 1) * b + d, "max check")
    stem = (f"{name} has {cap.format(W=W)}. {setup.format(d=d, b=b)}. "
            f"What is the maximum number of {things} that can be carried in one trip?")
    if diff == "easy":
        stem = stem.replace(f"What is the maximum", f"If {m('n')} is the number of {things}, the situation is modeled by {m(f'{b}n + {d} \\le {W}')}. What is the maximum")
    steps = [f"Write the inequality: {m(f'{b}n + {d} \\le {W}')}.",
             f"Subtract {d}: {m(f'{b}n \\le {W - d}')}.",
             f"Divide by {b}: {m(f'n \\le {tex(Fr(W - d, b))}')}, which is about {float(Fr(W - d, b)):.2f}.",
             f"n must be a whole number, so the maximum is {ans}."]
    wrong = [(str(ans + 1), "Rounded up; that many would go over the limit."),
             (str(W // b), "Ignored the fixed weight that is always on board."),
             (str((W + d) // b), "Added the fixed weight instead of subtracting it."),
             (str(ans - 1), "Off-by-one when rounding down.")]
    hint = "Write total weight as fixed weight + (weight per item)(number of items), and keep it at or below the limit."
    if diff == "hard" or pick_format(rng, 0.4) == "spr":
        return spr_q(ans, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, str(ans), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Linear functions")
def line_through_points(rng, diff):
    slope = Fr(rng.choice([k for k in range(-6, 7) if k]), rng.choice([1, 1, 2, 3]))
    x1 = rng.randint(-6, 6)
    y1 = rng.randint(-10, 10)
    dx = rng.choice([1, 2, 3, 4, 6]) * slope.denominator
    x2, y2 = x1 + dx, y1 + slope * dx
    ensure(y2.denominator == 1)
    intercept = y1 - slope * x1
    if diff == "easy":
        val, ask = slope, "slope"
        stem = f"A line in the xy-plane passes through the points {m(f'({x1}, {y1})')} and {m(f'({x2}, {tex(y2)})')}. What is the slope of the line?"
        steps = [f"Slope = change in y / change in x = {m(f'\\frac{{{tex(y2)} - ({y1})}}{{{x2} - ({x1})}} = \\frac{{{tex(y2 - y1)}}}{{{dx}}} = {tex(slope)}')}."]
        wrong = [(m(tex(1 / slope)), "Divided change in x by change in y (flipped the ratio)."),
                 (m(tex(-slope)), "Subtracted the coordinates in opposite orders."),
                 (m(tex(Fr(y2 + y1, x2 + x1) if x2 + x1 else slope + 2)), "Added the coordinates instead of subtracting."),
                 (m(tex(-1 / slope)), "Gave the slope of a perpendicular line.")]
    elif diff == "medium":
        val, ask = intercept, "y-intercept"
        stem = (f"A line in the xy-plane passes through the points {m(f'({x1}, {y1})')} and {m(f'({x2}, {tex(y2)})')}. "
                f"The line crosses the y-axis at {m('(0, b)')}. What is the value of {m('b')}?")
        steps = [f"Slope: {m(f'\\frac{{{tex(y2 - y1)}}}{{{dx}}} = {tex(slope)}')}.",
                 f"Use {m('y = mx + b')} with {m(f'({x1}, {y1})')}: {m(f'{y1} = {tex(slope)}({x1}) + b')}, so {m(f'b = {tex(intercept)}')}."]
        wrong = [(m(tex(slope)), "Gave the slope instead of the y-intercept."),
                 (m(tex(y1 + slope * x1)), "Sign error when solving for b."),
                 (m(tex(-intercept)), "Sign error when solving for b."),
                 (m(tex(y2 - slope)), "Used the slope as a one-unit step from the wrong point.")]
    else:
        # perpendicular line through a point
        a, b0 = slope, rng.randint(-8, 8)
        perp = -1 / a
        px = rng.choice([k for k in range(-9, 10) if k]) * perp.denominator
        py = rng.randint(-8, 8)
        val, ask = py - perp * px, "y-intercept"
        stem = (f"Line {m('\\ell')} is defined by {m('y = ' + poly([a, b0]))}. Line {m('k')} is perpendicular to line {m('\\ell')} "
                f"and passes through the point {m(f'({px}, {py})')}. What is the y-intercept of line {m('k')}? (Give the y-coordinate.)")
        steps = [f"Perpendicular slopes are negative reciprocals: slope of k is {m(tex(perp))}.",
                 f"Use {m(f'({px}, {py})')}: {m(f'{py} = {tex(perp)}({px}) + b')}, so {m(f'b = {tex(val)}')}."]
        wrong = [(m(tex(py - (1 / a) * px)), "Used the reciprocal without changing the sign."),
                 (m(tex(py + a * px)), "Used the negative of the original slope instead of the negative reciprocal."),
                 (m(tex(py - a * px)), "Used the original slope (that would be a parallel line)."),
                 (m(tex(-val)), "Sign error solving for b.")]
        ensure(perp * a == -1 and perp * px + val == py)
    ensure(Fr(y2 - y1, x2 - x1) == slope and slope * x2 + intercept == y2)
    hint = "Start with the slope formula: change in y over change in x."
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(val)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Systems of two linear equations in two variables", difficulties=("medium", "hard"))
def system_no_solution(rng, diff):
    mult = rng.choice([Fr(2), Fr(3), Fr(-2), Fr(1, 2), Fr(4), Fr(-3)])
    if diff == "hard":
        mult = rng.choice([Fr(3, 2), Fr(2, 3), Fr(-1, 2), Fr(5, 2)])
    q = mult.denominator  # pick coefficients divisible by it so everything stays an integer
    a, b = q * rng.choice([k for k in range(-5, 6) if k]), q * rng.choice([k for k in range(-5, 6) if k])
    c = q * rng.randint(-8, 10)
    k = mult * a
    d = mult * b
    e = mult * c + rng.choice([k_ for k_ in range(-9, 10) if k_])
    ensure(k.denominator == 1 and d.denominator == 1 and e.denominator == 1)
    ensure(k * b - a * d == 0 and e != mult * c, "parallel, distinct lines")
    stem = (f"$$\\begin{{aligned}} {_coef_line(a, b, c)} \\\\ kx {signed(d, 'y')} = {tex(e)} \\end{{aligned}}$$\n\n"
            f"In the given system of equations, {m('k')} is a constant. If the system has no solution, what is the value of {m('k')}?")
    steps = [f"No solution means the lines are parallel and distinct, so the coefficients of x and y are in the same ratio.",
             f"The y-coefficients give the ratio {m(f'{tex(d)} \\div {tex(b) if b > 0 else f"({tex(b)})"} = {tex(mult)}')}.",
             f"So {m(f'k = {tex(mult)} \\cdot {tex(a)} = {tex(k)}')}. Constants: {m(f'{tex(mult)} \\cdot {tex(c)} = {tex(mult * c)} \\ne {tex(e)}')}, so the lines are distinct."]
    wrong = [(m(tex(a)), "Copied the x-coefficient of the first equation."),
             (m(tex(-k)), "Sign error in the ratio."),
             (m(tex(Fr(a, mult))), "Divided by the ratio instead of multiplying."),
             (m(tex(d)), "Used the y-coefficient instead of scaling the x-coefficient.")]
    hint = "Parallel lines: what number do you multiply the first equation's y-coefficient by to get the second's?"
    if pick_format(rng) == "spr":
        return spr_q(k, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(k)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)
