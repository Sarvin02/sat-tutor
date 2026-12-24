"""Math domain: Geometry and Trigonometry (about 15% of SAT Math)."""
import math
from fractions import Fraction as Fr

from .core import (MATH, build_mcq, ensure, m, mcq_q, pick_format, plain, poly, register,
                   signed, spr_q, tex)

D = "Geometry and Trigonometry"

_TRIPLES = [(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (20, 21, 29), (9, 40, 41)]


@register(MATH, D, "Right triangles and trigonometry")
def right_triangle_trig(rng, diff):
    a, b, c = rng.choice(_TRIPLES)
    k = rng.choice([1, 2, 3]) if diff != "easy" else 1
    a, b, c = a * k, b * k, c * k
    ensure(a * a + b * b == c * c, "Pythagorean check")
    if diff == "easy":
        legs_known = rng.random() < 0.5
        if legs_known:
            stem = f"A right triangle has legs of length {a} and {b}. What is the length of the hypotenuse?"
            val = c
            steps = [f"Pythagorean theorem: {m(f'c^2 = {a}^2 + {b}^2 = {a * a} + {b * b} = {c * c}')}.", f"{m(f'c = \\sqrt{{{c * c}}} = {c}')}."]
            wrong = [(str(a + b), "Added the legs instead of using the Pythagorean theorem."),
                     (str(c * c), "Forgot to take the square root."),
                     (str(b - a + c if b - a + c != c else c + 1), "Arithmetic slip."),
                     (str(abs(b - a)), "Subtracted the legs.")]
        else:
            stem = f"A right triangle has a hypotenuse of length {c} and one leg of length {a}. What is the length of the other leg?"
            val = b
            steps = [f"{m(f'b^2 = {c}^2 - {a}^2 = {c * c} - {a * a} = {b * b}')}.", f"{m(f'b = {b}')}."]
            wrong = [(str(c - a), "Subtracted lengths instead of squares."),
                     (str(b * b), "Forgot to take the square root."),
                     (f"\\sqrt{{{c * c + a * a}}}".join("$$"), "Added the squares; for a leg, subtract."),
                     (str(c + a), "Added the lengths.")]
        hint = "Use the Pythagorean theorem."
        if pick_format(rng) == "spr":
            return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
        ch, letter, notes = build_mcq(rng, str(val), wrong)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)
    # SOH-CAH-TOA. Right angle at C; side opposite A is BC = a, opposite B is AC = b, hypotenuse AB = c.
    fn, ang = rng.choice([("sin", "A"), ("cos", "A"), ("tan", "A"), ("sin", "B"), ("cos", "B")])
    opp = a if ang == "A" else b
    adj = b if ang == "A" else a
    val = {"sin": Fr(opp, c), "cos": Fr(adj, c), "tan": Fr(opp, adj)}[fn]
    if diff == "medium":
        stem = (f"In right triangle {m('ABC')}, angle {m('C')} is a right angle, {m(f'BC = {a}')}, {m(f'AC = {b}')}, and {m(f'AB = {c}')}. "
                f"What is the value of {m(f'\\{fn} {ang}')}?")
        steps = [f"{fn} = {'opposite/hypotenuse' if fn == 'sin' else 'adjacent/hypotenuse' if fn == 'cos' else 'opposite/adjacent'}.",
                 f"For angle {ang}: opposite = {opp}, adjacent = {adj}, hypotenuse = {c}.",
                 f"{m(f'\\{fn} {ang} = {tex(val)}')}."]
    else:
        # give one ratio, ask for another (uses sin A = cos B, or build the triangle)
        given_fn = "sin" if fn != "sin" else "cos"
        gval = {"sin": Fr(opp, c), "cos": Fr(adj, c)}[given_fn]
        stem = (f"In right triangle {m('ABC')}, angle {m('C')} is a right angle and {m(f'\\{given_fn} {ang} = {tex(gval)}')}. "
                f"What is the value of {m(f'\\{fn} {ang}')}?")
        steps = [f"{m(f'\\{given_fn} {ang} = {tex(gval)}')}, so draw a triangle with those two sides scaled: {opp if given_fn == 'sin' else adj} and hypotenuse {c}.",
                 f"Find the missing side with the Pythagorean theorem: {adj if given_fn == 'sin' else opp}.",
                 f"Then {m(f'\\{fn} {ang} = {tex(val)}')}."]
    wrong = [(m(tex(1 / val)), "Flipped the ratio."),
             (m(tex(Fr(opp, c) if fn != "sin" else Fr(adj, c))), "Used the wrong side relative to the angle."),
             (m(tex(Fr(adj, opp))), "Used adjacent/opposite."),
             (m(tex(Fr(opp, adj) if fn != "tan" else Fr(adj, c))), "Used the wrong trig ratio.")]
    hint = "Label opposite, adjacent and hypotenuse relative to the angle, then use SOH-CAH-TOA."
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, m(tex(val)), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Right triangles and trigonometry")
def special_right_triangles(rng, diff):
    kind = "30-60-90" if diff == "hard" else rng.choice(["30-60-90", "45-45-90"])
    s = rng.randint(2, 12)
    if kind == "45-45-90":
        stem = f"An isosceles right triangle has legs of length {s}. What is the length of the hypotenuse?"
        correct = m(f"{s}\\sqrt{{2}}")
        wrong = [(m(f"{s}\\sqrt{{3}}"), "Used the 30-60-90 ratio."), (m(str(2 * s)), "Doubled the leg."),
                 (m(f"\\frac{{{s}\\sqrt{{2}}}}{{2}}"), "Divided by the square root of 2 instead of multiplying."), (m(str(s * s)), "Squared the leg.")]
        steps = ["In a 45-45-90 triangle the sides are in the ratio 1 : 1 : √2.", f"Hypotenuse = {s}√2."]
        ensure(abs(math.hypot(s, s) - s * math.sqrt(2)) < 1e-9)
    else:
        if diff == "easy":
            stem = f"In a 30°-60°-90° triangle, the shortest side has length {s}. What is the length of the hypotenuse?"
            correct = m(str(2 * s))
            wrong = [(m(f"{s}\\sqrt{{3}}"), "Gave the longer leg."), (m(f"{s}\\sqrt{{2}}"), "Used the 45-45-90 ratio."),
                     (m(str(3 * s)), "Used 3 instead of 2."), (m(tex(Fr(s, 2))), "Halved instead of doubling.")]
            steps = ["30-60-90 sides are in the ratio 1 : √3 : 2.", f"Hypotenuse = 2 × {s} = {2 * s}."]
        else:
            h = 2 * s
            stem = f"In a 30°-60°-90° triangle, the hypotenuse has length {h}. What is the length of the side opposite the 60° angle?"
            correct = m(f"{s}\\sqrt{{3}}")
            wrong = [(m(str(s)), "Gave the side opposite the 30° angle."), (m(f"{h}\\sqrt{{3}}"), "Multiplied the hypotenuse by √3."),
                     (m(f"{s}\\sqrt{{2}}"), "Used the 45-45-90 ratio."), (m(f"\\frac{{{h}\\sqrt{{3}}}}{{3}}"), "Divided by √3 instead of using the short leg.")]
            steps = ["30-60-90 sides are in the ratio 1 : √3 : 2.", f"Short leg = {h} ÷ 2 = {s}.", f"Side opposite 60° = {s}√3."]
        ensure(abs(math.hypot(s, s * math.sqrt(3)) - 2 * s) < 1e-9)
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Recall the side ratios for special right triangles.")


@register(MATH, D, "Circles")
def circle_equation(rng, diff):
    h, k = rng.choice([v for v in range(-9, 10) if v]), rng.choice([v for v in range(-9, 10) if v])
    r = rng.randint(2, 11)
    D_, E_, F_ = -2 * h, -2 * k, h * h + k * k - r * r
    ensure(all((x - h) ** 2 + (y - k) ** 2 == r * r for x, y in [(h + r, k), (h, k - r)]))
    if diff == "easy":
        stem = f"In the xy-plane, a circle has equation {m(f'(x {signed(-h)})^2 + (y {signed(-k)})^2 = {r * r}')}. What is the radius of the circle?"
        steps = [f"Standard form is {m('(x - h)^2 + (y - k)^2 = r^2')}.", f"{m(f'r^2 = {r * r}')}, so {m(f'r = {r}')}."]
        val = r
        wrong = [(str(r * r), "Gave r squared."), (str(2 * r), "Gave the diameter."),
                 (str(r * r // 2) if r % 2 == 0 else str(r + 1), "Halved r squared." if r % 2 == 0 else "Arithmetic slip."), (str(abs(h) + abs(k) or r + 2), "Used the center coordinates.")]
        hint = "The right side of the standard form is r squared."
        if pick_format(rng) == "spr":
            return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
        ch, letter, notes = build_mcq(rng, str(val), wrong, sort_numeric=True)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)
    eq = f"x^2 {signed(D_, 'x') if D_ else ''} + y^2 {signed(E_, 'y') if E_ else ''} {signed(F_) if F_ else ''} = 0".replace("  ", " ")
    if diff == "medium":
        stem = f"The equation {m(eq)} defines a circle in the xy-plane. What is the radius of the circle?"
        val, ask = r, "radius"
    else:
        stem = f"The equation {m(eq)} defines a circle in the xy-plane. What are the coordinates of the center of the circle?"
        val, ask = None, "center"
    steps = [f"Complete the square for x: {m(f'x^2 {signed(D_, 'x')} = (x {signed(-h)})^2 - {h * h}')}." if D_ else "There is no x-term, so the x-part is already x^2.",
             f"Complete the square for y: {m(f'y^2 {signed(E_, 'y')} = (y {signed(-k)})^2 - {k * k}')}." if E_ else "There is no y-term, so the y-part is already y^2.",
             f"So {m(f'(x {signed(-h)})^2 + (y {signed(-k)})^2 = {r * r}')}: center {m(f'({h}, {k})')}, radius {r}."]
    if ask == "radius":
        wrong = [(str(r * r), "Gave r squared."), (f"\\sqrt{{{abs(F_)}}}".join("$$") if abs(F_) not in (r * r, 0) else str(r + 1), "Took the square root of the constant without completing the square."),
                 (str(2 * r), "Gave the diameter."), (str(r + 1) if abs(F_) not in (r * r, 0) else str(r + 2), "Arithmetic slip while completing the square.")]
        hint = "Complete the square in x and in y."
        if pick_format(rng) == "spr":
            return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
        ch, letter, notes = build_mcq(rng, str(val), wrong, sort_numeric=True)
    else:
        correct = m(f"({h}, {k})")
        wrong = [(m(f"({-h}, {-k})"), "Took the signs straight from the equation; the center's signs are opposite."),
                 (m(f"({D_}, {E_})"), "Used the coefficients of x and y as the center."),
                 (m(f"({k}, {h})"), "Swapped x and y."),
                 (m(f"({-h}, {k})"), "Sign error on x only.")]
        ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Complete the square in x and in y.")


@register(MATH, D, "Area and volume")
def volume(rng, diff):
    if diff == "hard":
        rs = rng.choice([Fr(2), Fr(3), Fr(1, 2)])
        hs = rng.choice([Fr(2), Fr(3), Fr(1, 2), Fr(1, 3)])
        factor = rs * rs * hs
        ensure(factor != 1)
        def say(f):
            return {Fr(2): "doubled", Fr(3): "tripled", Fr(1, 2): "halved", Fr(1, 3): "divided by 3"}[f]
        stem = (f"A cylinder's radius is {say(rs)} and its height is {say(hs)}. "
                f"The volume of the new cylinder is how many times the volume of the original cylinder?")
        steps = [f"{m('V = \\pi r^2 h')}. Radius scales by {m(tex(rs))}, so {m('r^2')} scales by {m(tex(rs * rs))}.",
                 f"Height scales by {m(tex(hs))}.", f"Volume scales by {m(f'{tex(rs * rs)} \\times {tex(hs)} = {tex(factor)}')}."]
        wrong = [(m(tex(rs * hs)), "Forgot to square the radius factor."),
                 (m(tex(rs * rs)), "Ignored the change in height."),
                 (m(tex(rs + hs)), "Added the scale factors."),
                 (m(tex(rs ** 3 * hs)), "Cubed the radius factor.")]
        if pick_format(rng) == "spr":
            return spr_q(factor, stem=stem, solution_steps=steps, hint="Volume depends on r squared times h.")
        ch, letter, notes = build_mcq(rng, m(tex(factor)), wrong, sort_numeric=True)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Volume depends on r squared times h.")
    shape = rng.choice(["cylinder", "cone", "sphere"]) if diff == "medium" else rng.choice(["cylinder", "rectangular prism"])
    r = rng.randint(2, 9)
    h = rng.randint(2, 15) * (3 if shape == "cone" else 1)
    if shape == "rectangular prism":
        l, w, hh = rng.randint(2, 12), rng.randint(2, 12), rng.randint(2, 12)
        val = l * w * hh
        stem = f"A rectangular prism has length {l} centimeters, width {w} centimeters, and height {hh} centimeters. What is its volume, in cubic centimeters?"
        steps = [f"{m(f'V = lwh = {l} \\times {w} \\times {hh} = {val}')}."]
        wrong = [(str(2 * (l * w + l * hh + w * hh)), "Computed surface area."), (str(l + w + hh), "Added the dimensions."),
                 (str(l * w), "Found the area of the base only."), (str(val * 2), "Doubled the volume.")]
        if pick_format(rng) == "spr":
            return spr_q(val, stem=stem, solution_steps=steps, hint="Multiply length, width and height.")
        ch, letter, notes = build_mcq(rng, str(val), wrong, sort_numeric=True)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Multiply length, width and height.")
    if shape == "cylinder":
        coef = Fr(r * r * h)
        stem = f"A right circular cylinder has radius {r} and height {h}. What is the volume of the cylinder?"
        steps = [f"{m(f'V = \\pi r^2 h = \\pi ({r})^2 ({h}) = {plain(coef)}\\pi')}."]
        alts = [(Fr(2 * r * h), "Used 2rh (part of surface area) instead of r^2 h."), (Fr(r * h), "Forgot to square the radius."),
                (Fr(4 * r * r * h), "Used the diameter in place of the radius."), (Fr(r * r * h, 3), "Used the cone formula.")]
    elif shape == "cone":
        coef = Fr(r * r * h, 3)
        stem = f"A right circular cone has radius {r} and height {h}. What is the volume of the cone?"
        steps = [f"{m(f'V = \\frac{{1}}{{3}}\\pi r^2 h = \\frac{{1}}{{3}}\\pi ({r})^2 ({h}) = {plain(coef)}\\pi')}."]
        alts = [(Fr(r * r * h), "Forgot the 1/3."), (Fr(r * h, 3), "Forgot to square the radius."),
                (Fr(2 * r * r * h, 3), "Doubled by mistake."), (Fr(4 * r * r * h, 3), "Used the diameter in place of the radius.")]
    else:
        coef = Fr(4 * r ** 3, 3)
        stem = f"A sphere has radius {r}. What is the volume of the sphere?"
        steps = [f"{m(f'V = \\frac{{4}}{{3}}\\pi r^3 = \\frac{{4}}{{3}}\\pi ({r})^3 = {tex(coef)}\\pi')}."]
        alts = [(Fr(4 * r * r), "Used the surface area formula."), (Fr(r ** 3), "Forgot the 4/3."),
                (Fr(4 * r ** 2, 3), "Squared the radius instead of cubing it."), (Fr(8 * 4 * r ** 3, 3), "Used the diameter in place of the radius.")]
    ensure(coef > 0)
    def pi(x):
        return m(f"{tex(x)}\\pi")
    wrong = [(pi(x), why) for x, why in alts]
    ch, letter, notes = build_mcq(rng, pi(coef), wrong, sort_numeric=False)
    ch_sorted = sorted(ch, key=lambda c: float(Fr(c.strip("$").replace("\\pi", "").replace("\\frac{", "").replace("}{", "/").replace("}", ""))))
    letter = "ABCD"[ch_sorted.index(pi(coef))]
    notes = {"ABCD"[i]: dict(wrong)[c] for i, c in enumerate(ch_sorted) if c != pi(coef)}
    return mcq_q(ch_sorted, letter, notes, stem=stem, solution_steps=steps, hint="Write down the volume formula for this solid.")


@register(MATH, D, "Circles")
def arcs_sectors_radians(rng, diff):
    r = rng.randint(2, 12)
    theta = rng.choice([30, 40, 45, 60, 72, 90, 120, 135, 150, 210, 240, 270, 300])
    if diff == "easy":
        rad = Fr(theta, 180)
        stem = f"What is the measure, in radians, of an angle of {theta}°?"
        correct = m(f"{tex(rad) if rad != 1 else ''}\\pi")
        wrong = [(m(f"{tex(Fr(180, theta))}\\pi"), "Flipped the conversion fraction."),
                 (m(f"{tex(Fr(theta, 360))}\\pi"), "Used 360 instead of 180."),
                 (m(f"{tex(Fr(theta, 90))}\\pi"), "Used 90 instead of 180."),
                 (m(f"{tex(2 * rad)}\\pi"), "Multiplied by 2π/180.")]
        steps = [f"Multiply by {m('\\frac{\\pi}{180}')}: {m(f'{theta} \\times \\frac{{\\pi}}{{180}} = {tex(rad)}\\pi')}."]
        ch, letter, notes = build_mcq(rng, correct, wrong)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="180° is π radians.")
    arc = diff == "medium"
    coef = Fr(theta, 360) * (2 * r if arc else r * r)
    what = "length of arc" if arc else "area of sector"
    stem = (f"A circle has center {m('O')} and radius {r}. Points {m('A')} and {m('B')} lie on the circle, and the measure of "
            f"central angle {m('AOB')} is {theta}°. What is the {what} {m('AB' if arc else 'AOB')}?")
    steps = [f"The {'arc' if arc else 'sector'} is {m(f'\\frac{{{theta}}}{{360}} = {tex(Fr(theta, 360))}')} of the {'circumference' if arc else 'area'}.",
             f"{'Circumference' if arc else 'Area'} = {m(f'{2 * r}\\pi' if arc else f'{r * r}\\pi')}.",
             f"{m(f'{tex(Fr(theta, 360))} \\times {(2 * r) if arc else r * r}\\pi = {tex(coef)}\\pi')}."]
    alts = [(Fr(theta, 360) * (r * r if arc else 2 * r), "Mixed up circumference and area."),
            (Fr(theta, 180) * (2 * r if arc else r * r), "Used 180 instead of 360."),
            (Fr(theta, 360) * (r if arc else 2 * r * r), "Dropped a factor of 2."),
            (Fr(360 - theta, 360) * (2 * r if arc else r * r), "Found the other (major/minor) part of the circle.")]
    def pi(x):
        return m(f"{tex(x) if x != 1 else ''}\\pi")
    wrong = [(pi(x), why) for x, why in alts]
    if pick_format(rng, 0.0) == "spr":
        pass
    ch, letter, notes = build_mcq(rng, pi(coef), wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="What fraction of the whole circle is the central angle?")


@register(MATH, D, "Lines, angles, and triangles")
def similar_triangles(rng, diff):
    k = rng.choice([Fr(2), Fr(3), Fr(3, 2), Fr(5, 2), Fr(4, 3), Fr(1, 2)])
    ab, bc = rng.randint(3, 15), rng.randint(3, 15)
    de, ef = k * ab, k * bc
    ensure(de.denominator == 1 and ef.denominator == 1 and ab != bc)
    stem = (f"Triangle {m('ABC')} is similar to triangle {m('DEF')}, where {m('A')}, {m('B')}, and {m('C')} correspond to "
            f"{m('D')}, {m('E')}, and {m('F')}, respectively. If {m(f'AB = {ab}')}, {m(f'BC = {bc}')}, and {m(f'DE = {plain(de)}')}, what is the length of {m('EF')}?")
    steps = [f"Corresponding sides are proportional: {m(f'\\frac{{DE}}{{AB}} = \\frac{{{plain(de)}}}{{{ab}}} = {tex(k)}')}.",
             f"{m(f'EF = {tex(k)} \\times {bc} = {plain(ef)}')}."]
    wrong = [(plain(Fr(bc, k)) if Fr(bc, k).denominator == 1 else plain(bc + de - ab), "Divided by the scale factor instead of multiplying."),
             (plain(bc + de - ab), "Added the difference instead of using a ratio."),
             (plain(Fr(de * ab, bc)) if Fr(de * ab, bc).denominator == 1 else plain(ef + 1), "Set up the proportion with non-corresponding sides."),
             (plain(bc), "Assumed the triangles are congruent.")]
    if diff == "hard":
        ca = rng.randint(abs(ab - bc) + 1, ab + bc - 1)
        per = k * (ab + bc + ca)
        ensure(per.denominator == 1)
        stem = (f"Triangle {m('ABC')} is similar to triangle {m('DEF')}, where {m('A')}, {m('B')}, and {m('C')} correspond to "
                f"{m('D')}, {m('E')}, and {m('F')}, respectively. The side lengths of triangle {m('ABC')} are {m(f'AB = {ab}')}, "
                f"{m(f'BC = {bc}')}, and {m(f'CA = {ca}')}. If {m(f'DE = {plain(de)}')}, what is the perimeter of triangle {m('DEF')}?")
        steps = [f"Scale factor: {m(f'\\frac{{DE}}{{AB}} = \\frac{{{plain(de)}}}{{{ab}}} = {tex(k)}')}.",
                 f"Perimeter of ABC: {ab} + {bc} + {ca} = {ab + bc + ca}.",
                 f"Perimeters scale by the same factor: {m(f'{tex(k)} \\times {ab + bc + ca} = {plain(per)}')}."]
        wrong = [(plain(ab + bc + ca), "Gave the perimeter of the original triangle."),
                 (plain(k * k * (ab + bc + ca)) if (k * k * (ab + bc + ca)).denominator == 1 else plain(per + 2), "Squared the scale factor (that is for area, not length)."),
                 (plain(ab + bc + ca + de - ab), "Added the difference in one side instead of scaling."),
                 (plain(de + bc + ca), "Scaled only one side.")]
        ef = per
    hint = "Find the scale factor from a pair of corresponding sides."
    if pick_format(rng) == "spr":
        return spr_q(ef, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, plain(ef), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Lines, angles, and triangles")
def angle_relationships(rng, diff):
    x = rng.randint(5, 30)
    a = rng.randint(2, 5)
    b = rng.randint(-10, 20)
    first = a * x + b
    ensure(20 < first < 160)
    if diff == "easy":
        rel = "supplementary"
        other = 180 - first
        stem = (f"Two angles form a linear pair. One angle measures {m(f'({poly([a, b])})^\\circ')} and the other measures {other}°. "
                f"What is the value of {m('x')}?")
        steps = [f"A linear pair adds to 180°: {m(f'{poly([a, b])} + {other} = 180')}.", f"{m(f'{a}x = {180 - other - b}')}, so {m(f'x = {x}')}."]
        ensure(a * x + b + other == 180)
    else:
        c = rng.choice([k for k in range(1, 6) if k != a])
        if diff == "medium":
            d = first - c * x
            stem = (f"Two parallel lines are cut by a transversal. Two alternate interior angles measure {m(f'({poly([a, b])})^\\circ')} "
                    f"and {m(f'({poly([c, d])})^\\circ')}. What is the value of {m('x')}?")
            steps = ["Alternate interior angles are congruent.", f"{m(f'{poly([a, b])} = {poly([c, d])}')}, so {m(f'{a - c}x = {d - b}')} and {m(f'x = {x}')}."]
            ensure(a * x + b == c * x + d)
        else:
            d = 180 - first - c * x
            stem = (f"Two parallel lines are cut by a transversal. Two same-side interior angles measure {m(f'({poly([a, b])})^\\circ')} "
                    f"and {m(f'({poly([c, d])})^\\circ')}. What is the value of {m('x')}?")
            steps = ["Same-side (consecutive) interior angles are supplementary.", f"{m(f'{poly([a, b])} + {poly([c, d])} = 180')}, so {m(f'{a + c}x = {180 - b - d}')} and {m(f'x = {x}')}."]
            ensure(a * x + b + c * x + d == 180 and c * x + d > 0)
    wrong = [(str(first), "Gave the angle measure instead of x."),
             (str(x + 2), "Arithmetic slip."),
             (str(180 - first), "Gave the supplement of the angle."),
             (str(round((180 - b) / a)) if round((180 - b) / a) != x else str(x + 5), "Set the single expression equal to 180.")]
    hint = "Decide whether the angles are equal or add to 180°."
    if pick_format(rng) == "spr":
        return spr_q(x, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, str(x), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)
