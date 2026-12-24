"""Reading and Writing domain: Information and Ideas (about 26% of SAT R&W).

Only the QUANTITATIVE Command of Evidence skill is generated here, because a
program can check it: the claim and every choice are computed from the same
table, so we know exactly which choice is accurate AND relevant. Passage-based
skills (central ideas, inferences, textual evidence) need real prose; they come
from seeds/rw_seed_items.jsonl and the optional teacher-model pipeline (rw_llm.py).
"""
from .core import RW, build_mcq, ensure, mcq_q, register

D = "Information and Ideas"

CONTEXTS = [
    ("A botanist measured the average height, in centimeters, of four plant species grown in a greenhouse in two different years.",
     "average height (cm)", ["sunflower", "tomato", "basil", "marigold"], ("2021", "2023"), (20, 180), "botanist"),
    ("A city planner recorded the number of riders per day on four bus routes before and after a fare change.",
     "riders per day", ["Route 4", "Route 9", "Route 12", "Route 15"], ("Before", "After"), (300, 2400), "planner"),
    ("An ecologist counted the number of nesting pairs of four seabird species on an island in two survey years.",
     "nesting pairs", ["puffin", "gannet", "kittiwake", "razorbill"], ("2010", "2020"), (40, 900), "ecologist"),
    ("A researcher recorded the percentage of households in four regions that reported owning an electric vehicle in two years.",
     "percentage of households", ["Region A", "Region B", "Region C", "Region D"], ("2018", "2024"), (2, 40), "researcher"),
    ("A librarian tracked the number of books checked out each month in four genres in two different years.",
     "books checked out per month", ["mystery", "science fiction", "biography", "poetry"], ("2019", "2023"), (50, 700), "librarian"),
    ("A sports scientist measured the average sprint time, in seconds, of athletes in four training programs at the start and end of a season.",
     "average sprint time (s)", ["Program 1", "Program 2", "Program 3", "Program 4"], ("Start", "End"), (11, 16), "sports scientist"),
]


def _table(metric, items, cols, data):
    t = f"| | {cols[0]} | {cols[1]} |\n|---|---|---|\n"
    for it, (a, b) in zip(items, data):
        t += f"| {it[0].upper() + it[1:]} | {a} | {b} |\n"
    return f"{metric[0].upper() + metric[1:]}\n\n" + t.rstrip()


@register(RW, D, "Command of Evidence (Quantitative)")
def quantitative_evidence(rng, diff):
    intro, metric, items, cols, (lo, hi), who = rng.choice(CONTEXTS)
    while True:
        data = []
        for _ in items:
            a = rng.randint(lo, hi)
            b = a + rng.randint(-max(1, (a - lo) // 3), max(2, a // 2))
            data.append((a, max(lo // 2, b)))
        changes = [b - a for a, b in data]
        if len(set(changes)) == len(changes) and all(a != b for a, b in data):
            break
    # claim: X changed more (increased more) than Y
    order = sorted(range(len(items)), key=lambda i: changes[i])
    x, y = order[-1], order[0]
    ensure(changes[x] > 0 and changes[x] > changes[y])
    X, Y = items[x], items[y]
    a1, b1 = data[x]
    a2, b2 = data[y]
    claim = f"from {cols[0]} to {cols[1]}, {X} showed a larger increase in {metric.split(' (')[0]} than {Y} did"
    def change_phrase(a, b):
        return f"rose from {a} to {b}" if b > a else f"fell from {a} to {b}"
    correct = f"For {X}, the value {change_phrase(a1, b1)}, while for {Y} it {change_phrase(a2, b2)}."
    others = [i for i in range(len(items)) if i not in (x, y)]
    o1, o2 = others
    wrong = [
        (f"For {items[o1]}, the value {change_phrase(*data[o1])}, while for {items[o2]} it {change_phrase(*data[o2])}.",
         f"Accurate, but it is about {items[o1]} and {items[o2]}, not the two groups in the claim."),
        (f"For {X}, the value {change_phrase(b1, a1)}, while for {Y} it {change_phrase(b2, a2)}.",
         "This misreads the table: it swaps the two columns, so the numbers describe the opposite change."),
        (f"In {cols[0]}, the value was {a1} for {X} and {a2} for {Y}.",
         f"Accurate, but it only gives one column, so it can't show how either value changed."),
        (f"In {cols[1]}, the value was {b1} for {X} and {b2} for {Y}.",
         f"Accurate, but it only gives one column, so it can't show how either value changed."),
    ]
    passage = (f"{intro} The {who} claims that {claim}.\n\n" + _table(metric, items, cols, data))
    stem = f"Which choice most effectively uses data from the table to support the {who}'s claim?"
    steps = [f"The claim compares how much {X} and {Y} changed between {cols[0]} and {cols[1]}.",
             f"From the table: {X} went from {a1} to {b1} (change {b1 - a1:+}), and {Y} went from {a2} to {b2} (change {b2 - a2:+}).",
             "The correct choice must use both columns for both groups, with the numbers read correctly."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, passage=passage, stem=stem, solution_steps=steps,
                 hint="What exactly does the claim compare? Find a choice that gives those numbers, accurately.")
