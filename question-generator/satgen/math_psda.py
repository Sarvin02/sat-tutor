"""Math domain: Problem-Solving and Data Analysis (about 15% of SAT Math)."""
import re
from fractions import Fraction as Fr
from statistics import mean, median

from .core import (MATH, build_mcq, ensure, m, mcq_q, pick_format, plain, register, spr_q, tex)

D = "Problem-Solving and Data Analysis"


def _pct(x: Fr) -> str:
    v = float(x)
    return f"{v:g}"


@register(MATH, D, "Percentages")
def percentages(rng, diff):
    if diff == "easy":
        p = rng.choice([5, 10, 12, 15, 20, 25, 30, 35, 40, 45, 60, 75, 80])
        N = rng.choice(range(20, 1000, 20))
        val = Fr(p * N, 100)
        ensure(val.denominator == 1)
        stem = f"What is {p}% of {N}?"
        steps = [f"{p}% means {m(f'\\frac{{{p}}}{{100}}')}.", f"{m(f'\\frac{{{p}}}{{100}} \\times {N} = {plain(val)}')}."]
        wrong = [(plain(Fr(N * 100, p)) if (N * 100) % p == 0 else plain(N + p), "Divided by the percent instead of multiplying."),
                 (plain(N - val), "Found the amount that is left after taking the percent."),
                 (plain(Fr(p * N, 10)), "Moved the decimal point the wrong number of places."),
                 (plain(N + val), "Added the percent to the original amount.")]
        hint = "Turn the percent into a fraction over 100."
    elif diff == "medium":
        up = rng.choice([10, 20, 25, 30, 40, 50])
        down = rng.choice([10, 20, 25, 30, 40, 50])
        net = Fr(100 + up, 100) * Fr(100 - down, 100) * 100
        stem = (f"The price of a jacket was increased by {up}%. Later, the new price was decreased by {down}%. "
                f"The final price is what percent of the original price?")
        val = net
        steps = [f"An increase of {up}% multiplies by {Fr(100 + up, 100).__float__():g}; a decrease of {down}% multiplies by {Fr(100 - down, 100).__float__():g}.",
                 f"{m(f'{float(Fr(100 + up, 100)):g} \\times {float(Fr(100 - down, 100)):g} = {float(net / 100):g}')}, which is {_pct(net)}% of the original."]
        ensure(net.denominator == 1 or (net * 10).denominator == 1)
        wrong = [(_pct(Fr(100 + up - down)), "Added and subtracted the percents; successive percent changes multiply."),
                 (_pct(Fr(100 - up + down)), "Applied the changes in the wrong directions."),
                 (_pct(net - 100) if net != 100 else "1", "Gave the percent change instead of percent of the original."),
                 (_pct(Fr(100 + up, 100) * Fr(100 + down, 100) * 100), "Treated the decrease as another increase.")]
        hint = "Turn each percent change into a multiplier, then multiply."
        if pick_format(rng) == "spr":
            return spr_q(val, stem=stem + " (Ignore the percent symbol when entering your answer.)", solution_steps=steps, hint=hint)
        ch, letter, notes = build_mcq(rng, _pct(val), wrong, sort_numeric=True)
        ch = [c + "%" for c in ch]
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)
    else:
        p = rng.choice([4, 5, 8, 10, 12, 15, 20, 25, 30, 40])
        orig = rng.choice(range(40, 2000, 20))
        new = Fr(orig * (100 + p), 100)
        ensure(new.denominator == 1)
        stem = (f"After a {p}% increase, the number of members in a club is {plain(new)}. "
                f"How many members did the club have before the increase?")
        val = Fr(orig)
        steps = [f"The new amount is {m(f'{1 + p / 100:g}')} times the original: {m(f'{1 + p / 100:g}x = {plain(new)}')}.",
                 f"{m(f'x = {plain(new)} \\div {1 + p / 100:g} = {orig}')}.",
                 f"Check: {orig} increased by {p}% is {plain(new)}."]
        wrong = [(plain(round(new * Fr(100 - p, 100))), f"Decreased the new amount by {p}%, but the {p}% was of the original amount, not the new one."),
                 (plain(new - p), "Subtracted the percent as a number."),
                 (plain(round(new * Fr(100 + p, 100))), "Increased again instead of undoing the increase."),
                 (plain(orig + 1), "Rounding slip.")]
        hint = "Write the new amount as (1 + rate) times the original."
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, plain(val), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "Ratios, rates, proportional relationships, and units")
def rates_units(rng, diff):
    if diff == "easy":
        pages, minutes = rng.choice([(12, 3), (45, 5), (30, 2), (84, 7), (60, 4), (36, 3)])
        N = (pages // minutes) * rng.randint(5, 40)
        val = Fr(N * minutes, pages)
        ensure(val.denominator == 1)
        stem = f"A printer prints {pages} pages in {minutes} minutes. At this rate, how many minutes will it take to print {N} pages?"
        steps = [f"Rate: {m(f'\\frac{{{pages}}}{{{minutes}}} = {pages // minutes}')} pages per minute.",
                 f"Time: {m(f'{N} \\div {pages // minutes} = {plain(val)}')} minutes."]
        wrong = [(plain(N * pages // minutes), "Multiplied by the rate instead of dividing."),
                 (plain(Fr(N, minutes)), "Divided by the minutes instead of the rate."),
                 (plain(N // pages), "Found how many groups of pages, but didn't multiply by the minutes."),
                 (plain(val + minutes), "Added an extra interval.")]
        hint = "Find pages per minute first."
    elif diff == "medium":
        mph = rng.choice(range(15, 91, 15))
        fps = Fr(mph * 5280, 3600)
        ensure(fps.denominator == 1)
        stem = f"A cyclist rides at a constant speed of {mph} miles per hour. What is this speed in feet per second? (1 mile = 5,280 feet)"
        val = fps
        steps = [f"{m(f'{mph} \\frac{{\\text{{mi}}}}{{\\text{{hr}}}} \\times \\frac{{5280 \\text{{ ft}}}}{{1 \\text{{ mi}}}} \\times \\frac{{1 \\text{{ hr}}}}{{3600 \\text{{ s}}}}')}.",
                 f"{m(f'= \\frac{{{mph * 5280}}}{{3600}} = {plain(fps)}')} feet per second."]
        wrong = [(plain(Fr(mph * 5280, 60)), "Converted hours to minutes, not seconds."),
                 (plain(round(Fr(mph * 3600, 5280))), "Flipped the conversion factors."),
                 (plain(mph * 5280), "Converted miles to feet but not hours to seconds."),
                 (plain(Fr(mph * 5280, 3600) * 2), "Arithmetic slip.")]
        hint = "Multiply by conversion factors so the units you don't want cancel."
    else:
        a, b = rng.choice([(2, 3), (3, 5), (4, 7), (5, 8), (3, 4), (2, 5)])
        total = (a + b) * rng.randint(6, 40)
        val = Fr(total * b, a + b)
        stem = (f"In a school club, the ratio of juniors to seniors is {a} to {b}. "
                f"If the club has {total} members, all of whom are juniors or seniors, how many seniors are in the club?")
        steps = [f"Total parts: {a} + {b} = {a + b}.",
                 f"Each part is {m(f'{total} \\div {a + b} = {total // (a + b)}')} members.",
                 f"Seniors: {m(f'{b} \\times {total // (a + b)} = {plain(val)}')}."]
        ensure(val.denominator == 1 and Fr(total * a, a + b) + val == total)
        wrong = [(plain(Fr(total * a, a + b)), "Found the number of juniors instead of seniors."),
                 (plain(Fr(total * b, a)) if (total * b) % a == 0 else plain(val + b), "Used a part-to-part ratio as part-to-whole."),
                 (plain(total - b), "Subtracted the ratio number from the total."),
                 (plain(val - (total // (a + b))), "Counted one part too few.")]
        hint = "Turn the ratio into parts of the whole."
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, plain(val), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


@register(MATH, D, "One-variable data: distributions and measures of center and spread")
def center_spread(rng, diff):
    n = rng.choice([5, 6, 7, 8]) if diff != "hard" else rng.choice([6, 8, 10])
    data = sorted(rng.randint(2, 40) for _ in range(n))
    if diff == "easy":
        ask = rng.choice(["mean", "median"])
        if ask == "mean":
            s = sum(data)
            data[-1] += (-s) % n
            data.sort()
        val = Fr(sum(data), n) if ask == "mean" else Fr(median(data)).limit_denominator()
        ensure(val == (Fr(mean(data)).limit_denominator() if ask == "mean" else Fr(median(data)).limit_denominator()))
        stem = f"The data set below lists {n} values.\n\n{', '.join(map(str, data))}\n\nWhat is the {ask} of the data set?"
        if ask == "mean":
            steps = [f"Add the values: {sum(data)}.", f"Divide by {n}: {m(f'{sum(data)} \\div {n} = {plain(val)}')}."]
        else:
            steps = ["Put the values in order (they already are).",
                     f"With {n} values, the median is {'the middle value' if n % 2 else 'the average of the two middle values'}: {plain(val)}."]
        wrong = [(plain(Fr(median(data)).limit_denominator() if ask == "mean" else Fr(sum(data), n)), f"Computed the {'median' if ask == 'mean' else 'mean'} instead."),
                 (plain(data[-1] - data[0]), "Computed the range."),
                 (plain(data[n // 2]), "Picked a single middle value without averaging." if n % 2 == 0 else "Picked a nearby value."),
                 (plain(sum(data)), "Forgot to divide by the number of values."),
                 (plain(val + 1), "Arithmetic slip.")]
        hint = f"Recall the definition of {ask}."
    elif diff == "medium":
        new = rng.randint(41, 90)
        old_mean = Fr(sum(data), n)
        new_data = sorted(data + [new])
        stem = (f"A data set consists of the {n} values {', '.join(map(str, data))}. The value {new} is added to the data set. "
                f"Which statement best describes how the mean and median change?")
        mean_up = Fr(sum(new_data), n + 1) > old_mean
        med_old, med_new = Fr(median(data)).limit_denominator(), Fr(median(new_data)).limit_denominator()
        ensure(mean_up and med_new >= med_old)
        d_mean = Fr(sum(new_data), n + 1) - old_mean
        d_med = med_new - med_old
        ensure(d_mean > d_med, "mean must move more")
        correct = "The mean increases more than the median does."
        steps = [f"Old mean: {float(old_mean):.2f}; new mean: {float(Fr(sum(new_data), n + 1)):.2f} (up {float(d_mean):.2f}).",
                 f"Old median: {float(med_old):g}; new median: {float(med_new):g} (up {float(d_med):g}).",
                 "A large outlier pulls the mean toward it much more than the median, which only shifts by one position."]
        wrong = [("The median increases more than the mean does.", "The median only moves one position; the mean absorbs the whole outlier."),
                 ("The mean and median both decrease.", "Adding a value above all others cannot decrease the mean."),
                 ("The mean and median do not change.", "Adding a value larger than the mean always raises the mean."),
                 ("The mean decreases and the median increases.", "Adding a large value raises the mean.")]
        ch, letter, notes = build_mcq(rng, correct, wrong)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Which measure is sensitive to extreme values?")
    else:
        M = rng.randint(12, 40)
        removed = rng.randint(M + 5, M + 40)
        total = M * n
        new_mean = Fr(total - removed, n - 1)
        stem = (f"The mean of a list of {n} numbers is {M}. When the number {removed} is removed from the list, "
                f"what is the mean of the remaining {n - 1} numbers?")
        val = new_mean
        steps = [f"Sum of all {n} numbers: {m(f'{n} \\times {M} = {total}')}.",
                 f"Remove {removed}: {total - removed}.",
                 f"New mean: {m(f'\\frac{{{total - removed}}}{{{n - 1}}}' + ('' if val.denominator == n - 1 else f' = {tex(val)}'))}."]
        wrong = [(m(tex(Fr(total - removed, n))), "Divided by the original count instead of the new count."),
                 (m(tex(Fr(M * (n - 1) - removed, n - 1))), "Used the wrong total (count minus one times the mean)."),
                 (m(tex(M - Fr(removed, n))), "Subtracted the removed value divided by n from the mean."),
                 (m(tex(Fr(total + removed, n - 1))), "Added the value instead of removing it.")]
        hint = "Turn the mean back into a total first."
        if pick_format(rng) == "spr":
            return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
        ch, letter, notes = build_mcq(rng, m(tex(val)), wrong, sort_numeric=True)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)
    if pick_format(rng) == "spr":
        return spr_q(val, stem=stem, solution_steps=steps, hint=hint)
    ch, letter, notes = build_mcq(rng, plain(val), wrong, sort_numeric=True)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


_TABLES = [
    ("A survey asked students at a school whether they prefer to study in the morning or at night.",
     ("Morning", "Night"), ("9th grade", "10th grade", "11th grade"), "students"),
    ("A biologist recorded the color and habitat of frogs found during a field study.",
     ("Green", "Brown"), ("Pond", "Forest", "Stream"), "frogs"),
    ("A store tracked whether customers paid with cash or card at each of its locations.",
     ("Cash", "Card"), ("Downtown", "Mall", "Airport"), "customers"),
    ("A library recorded whether borrowed books were fiction or nonfiction for each age group.",
     ("Fiction", "Nonfiction"), ("Children", "Teens", "Adults"), "books"),
]


@register(MATH, D, "Probability and conditional probability")
def two_way_table(rng, diff):
    intro, cols, rows, noun = rng.choice(_TABLES)
    grid = [[rng.randint(8, 60) for _ in cols] for _ in rows]
    row_tot = [sum(r) for r in grid]
    col_tot = [sum(grid[i][j] for i in range(len(rows))) for j in range(len(cols))]
    total = sum(row_tot)
    table = "| | " + " | ".join(cols) + " | Total |\n|---|" + "---|" * (len(cols) + 1) + "\n"
    for name, r, t in zip(rows, grid, row_tot):
        table += f"| {name} | " + " | ".join(map(str, r)) + f" | {t} |\n"
    table += "| Total | " + " | ".join(map(str, col_tot)) + f" | {total} |"
    i, j = rng.randrange(len(rows)), rng.randrange(len(cols))
    if diff == "easy":
        val = Fr(row_tot[i], total)
        q = f"If one of these {noun} is selected at random, what is the probability that it belongs to the {rows[i]} group?"
        steps = [f"{rows[i]} total: {row_tot[i]}. Grand total: {total}.", f"Probability: {m(f'\\frac{{{row_tot[i]}}}{{{total}}}')}."]
        wrong = [(m(f"\\frac{{{grid[i][j]}}}{{{total}}}"), "Used only one cell instead of the whole row total."),
                 (m(f"\\frac{{{row_tot[i]}}}{{{col_tot[j]}}}"), "Divided by a column total instead of the grand total."),
                 (m(f"\\frac{{{total - row_tot[i]}}}{{{total}}}"), "Found the probability of NOT being in that group."),
                 (m(f"\\frac{{{row_tot[i]}}}{{{total - row_tot[i]}}}"), "Computed odds (part to rest) instead of probability.")]
    else:
        cond_row = diff == "hard" and rng.random() < 0.5
        if cond_row:
            val = Fr(grid[i][j], col_tot[j])
            q = (f"If one of the {cols[j].lower()} {noun} is selected at random, what is the probability that it belongs to the {rows[i]} group?")
            den, wrong_den = col_tot[j], row_tot[i]
        else:
            val = Fr(grid[i][j], row_tot[i])
            q = (f"If one of the {noun} in the {rows[i]} group is selected at random, what is the probability that it belongs to the {cols[j]} category?")
            den, wrong_den = row_tot[i], col_tot[j]
        steps = [f"Given condition restricts us to {den} {noun}.",
                 f"Of those, {grid[i][j]} meet the other condition.",
                 f"Probability: {m(f'\\frac{{{grid[i][j]}}}{{{den}}}')}."]
        wrong = [(m(f"\\frac{{{grid[i][j]}}}{{{wrong_den}}}"), "Divided by the wrong total (reversed the condition)."),
                 (m(f"\\frac{{{grid[i][j]}}}{{{total}}}"), "Divided by the grand total; the question gives a condition."),
                 (m(f"\\frac{{{den}}}{{{total}}}"), "Found the probability of the condition itself."),
                 (m(f"\\frac{{{den - grid[i][j]}}}{{{den}}}"), "Found the complement.")]
        ensure(grid[i][j] != den)
    stem = f"{intro}\n\n{table}\n\n{q}"
    hint = "Identify the group you are choosing from: that total is the denominator."
    num, den_ = (row_tot[i], total) if diff == "easy" else (grid[i][j], den)
    ensure(Fr(num, den_) == val)
    for text, _ in wrong:  # no distractor may equal the answer in value
        nums = [int(t) for t in re.findall(r"\d+", text)]
        ensure(Fr(nums[0], nums[1]) != val, "distractor equals answer")
    # Choices stay unreduced, the way table questions usually show them.
    ch, letter, notes = build_mcq(rng, m(f"\\frac{{{num}}}{{{den_}}}"), wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint=hint)


_MODELS = [
    ("the number of hours a student studied", "the student's score on a quiz, in points", "points per hour of study"),
    ("the age of a tree, in years", "the height of the tree, in feet", "feet per year"),
    ("the number of ads a business ran in a month", "the number of website visits that month", "visits per ad"),
    ("the temperature outside, in degrees Fahrenheit", "the number of iced drinks a café sold", "drinks per degree"),
]


@register(MATH, D, "Two-variable data: models and scatterplots")
def best_fit_interpret(rng, diff):
    xdesc, ydesc, rate_unit = rng.choice(_MODELS)
    slope = Fr(rng.choice([12, 15, 18, 22, 25, 32, 45]), 10)
    icpt = Fr(rng.choice([8, 12, 20, 35, 50, 64]))
    eq = f"y = {float(slope):g}x + {plain(icpt)}"
    if diff == "easy":
        xv = rng.randint(3, 20)
        val = slope * xv + icpt
        stem = (f"A scatterplot shows the relationship between {xdesc}, {m('x')}, and {ydesc}, {m('y')}. "
                f"The line of best fit is {m(eq)}. Based on the line of best fit, what is the predicted value of {m('y')} when {m(f'x = {xv}')}?")
        steps = [f"Substitute {xv}: {m(f'{float(slope):g}({xv}) + {plain(icpt)} = {float(val):g}')}."]
        wrong = [(f"{float(slope * xv):g}", "Forgot to add the y-intercept."),
                 (f"{float(slope + icpt) * xv:g}", "Added the slope and intercept before multiplying."),
                 (f"{float(icpt * xv + slope):g}", "Swapped the slope and the intercept."),
                 (f"{float(val + slope):g}", "Used x one unit too large.")]
        ch, letter, notes = build_mcq(rng, f"{float(val):g}", wrong, sort_numeric=True)
        return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="Plug the x-value into the line.")
    stem = (f"A scatterplot shows the relationship between {xdesc}, {m('x')}, and {ydesc}, {m('y')}. "
            f"The line of best fit is {m(eq)}. Which of the following is the best interpretation of {float(slope):g} in this context?")
    correct = f"For each increase of 1 in {xdesc}, the predicted value of {ydesc} increases by {float(slope):g}."
    wrong = [(f"The predicted value of {ydesc} when {xdesc} is 0 is {float(slope):g}.", "That describes the y-intercept."),
             (f"For each increase of 1 in {xdesc}, the actual value of {ydesc} increases by exactly {float(slope):g}.", "A best-fit line gives predictions, not exact actual values."),
             (f"For each increase of {float(slope):g} in {xdesc}, the predicted value of {ydesc} increases by 1.", "Reversed the roles of x and y in the slope."),
             (f"The maximum value of {ydesc} is {float(slope):g}.", "The slope is a rate of change, not a maximum.")]
    steps = [f"The slope of a best-fit line is the predicted change in y for each 1-unit increase in x.",
             f"Here that is {float(slope):g} {rate_unit}, and it is a prediction, not an exact value."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps, hint="What does the slope of a line measure?")


_SAMPLES = [
    ("residents of a city", "support building a new park", "the city"),
    ("students at a university", "use the campus library at least once a week", "the university"),
    ("customers of an online store", "are satisfied with delivery times", "the store"),
    ("registered voters in a county", "plan to vote in the next local election", "the county"),
]


@register(MATH, D, "Inference from sample statistics and margin of error", difficulties=("medium", "hard"))
def margin_of_error(rng, diff):
    pop, claim, place = rng.choice(_SAMPLES)
    n = rng.choice([200, 300, 400, 500, 800, 1000])
    p = rng.randint(30, 75)
    e = rng.choice([2, 3, 4, 5])
    stem = (f"A researcher selected {n} {pop} at random and found that {p}% of them {claim}. "
            f"The margin of error for this estimate is {e}%. Which conclusion is most appropriate?")
    correct = f"It is plausible that between {p - e}% and {p + e}% of all {pop} {claim}."
    wrong = [(f"Exactly {p}% of all {pop} {claim}.", "A sample estimate isn't exact; that's why there is a margin of error."),
             (f"It is plausible that between {p - e}% and {p + e}% of all people in the country {claim}.", f"The sample was drawn only from {pop}, so it can't be generalized beyond them."),
             (f"Between {p - 2 * e}% and {p + 2 * e}% of the {n} people surveyed {claim}.", f"We know exactly {p}% of those surveyed; the margin of error is about the whole population."),
             (f"It is plausible that between {p - e}% and {p + e}% of the {n} people surveyed {claim}.", f"We know exactly {p}% of those surveyed; the margin of error is about the whole population.")]
    if diff == "hard":
        stem += " (Assume the sample was selected at random from the population described.)"
    steps = [f"The interval is the estimate plus or minus the margin of error: {p} - {e} = {p - e} and {p} + {e} = {p + e}.",
             f"Because the sample is random from {pop}, the conclusion applies to all {pop}, and only to them.",
             "It is a plausible range, not an exact value."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, stem=stem, solution_steps=steps,
                 hint="Who was sampled, and what does a margin of error give you?")
