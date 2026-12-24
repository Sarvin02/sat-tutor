"""Reading and Writing domain: Expression of Ideas (about 20% of SAT R&W):
transitions and rhetorical synthesis. All texts are original."""
from .core import RW, build_mcq, mcq_q, register

D = "Expression of Ideas"

TRANSITIONS = {
    "contrast": ["However,", "Nevertheless,", "In contrast,", "Even so,"],
    "result": ["Therefore,", "As a result,", "Consequently,", "Thus,"],
    "addition": ["Moreover,", "Additionally,", "Furthermore,", "In addition,"],
    "example": ["For example,", "For instance,"],
}
WHY = {
    "contrast": "signals a contrast, but the second sentence doesn't go against the first",
    "result": "signals a cause and effect, but the second sentence isn't a consequence of the first",
    "addition": "signals another similar point, but the second sentence {rel_text}",
    "example": "signals an example, but the second sentence isn't a specific instance of the first",
}
REL_TEXT = {
    "contrast": "contrasts with the first",
    "result": "is a consequence of the first",
    "example": "gives a specific example of the first",
}
# Which relations are close enough that one could arguably fit for the other. They are never
# used as each other's distractors, so each item has exactly one defensible answer.
CONFUSABLE = {
    "contrast": set(),
    "result": set(),
    "addition": {"example"},
    "example": {"addition"},
}

# (text before the blank, text after the blank, relation)
TRANSITION_ITEMS = [
    ("For centuries, sailors believed that the giant squid was only a legend.", "in 2004, Japanese researchers photographed a living giant squid in the deep ocean.", "contrast"),
    ("The new bus line cut the average commute from downtown to the university by twenty minutes.", "ridership on the route doubled within a year.", "result"),
    ("Sloths conserve energy by moving very slowly.", "they digest their food over the course of several days, which allows them to survive on a low-calorie diet of leaves.", "addition"),
    ("Early critics dismissed the novel as too experimental to find readers.", "it went on to sell millions of copies and is now considered a classic.", "contrast"),
    ("The bridge's original steel cables had corroded badly after decades of exposure to salt air.", "engineers replaced all of them during the renovation.", "result"),
    ("Urban gardens provide fresh produce in neighborhoods that lack grocery stores.", "they give residents a shared space to meet and work together.", "addition"),
    ("Many common medicines were first derived from plants.", "aspirin is based on a compound originally extracted from willow bark.", "example"),
    ("Wind farms can generate electricity without burning fuel.", "their output drops sharply on calm days, so they are often paired with other power sources.", "contrast"),
    ("The region received less than half its usual rainfall for three years in a row.", "several reservoirs fell to their lowest levels on record.", "result"),
    ("The museum's new wing includes larger galleries for sculpture.", "it adds a classroom where local students can take free art lessons.", "addition"),
    ("Most frogs lay their eggs in water.", "the coqui frog of Puerto Rico lays its eggs on land, and the young hatch as tiny frogs rather than tadpoles.", "contrast"),
    ("Studies show that students who sleep at least eight hours remember new material better.", "some schools have moved their start times later in the morning.", "result"),
    ("The architect used local stone to reduce the building's transportation costs.", "she designed the roof to collect rainwater for the building's gardens.", "addition"),
    ("Many inventions have come about by accident.", "the microwave oven was developed after an engineer noticed that radar equipment had melted a candy bar in his pocket.", "example"),
    ("The town's population had been shrinking for decades.", "after a large technology company opened an office there, the number of residents began to grow again.", "contrast"),
    ("Some birds use tools to find food.", "New Caledonian crows shape twigs into hooks to pull insects out of tree bark.", "example"),
    ("Several ancient cultures tracked the movements of the planets.", "Babylonian astronomers kept detailed records of Venus's appearances for more than twenty years.", "example"),
    ("The painter's eyesight weakened in her later years.", "her brushstrokes became broader and her colors bolder.", "result"),
    ("Most metals expand when they are heated.", "a few unusual alloys barely change size at all across a wide range of temperatures.", "contrast"),
    ("Researchers expected the new drug to lower blood pressure.", "it had no measurable effect on blood pressure in the trial.", "contrast"),
    ("The festival's organizers predicted a small crowd because of the rain.", "more than ten thousand people attended.", "contrast"),
    ("The old factory had been empty for decades and was unsafe to enter.", "the city decided to tear it down and build a park in its place.", "result"),
    ("The bakery switched to locally grown flour.", "its bread now costs slightly more but stays fresh longer.", "result"),
    ("The island has no natural predators of the birds that nest there.", "many of the species have lost the ability to fly.", "result"),
    ("The new library offers free internet access.", "it lends out laptops and tablets to anyone with a library card.", "addition"),
    ("Regular exercise strengthens the heart.", "it can improve sleep and reduce stress.", "addition"),
    ("Some plants defend themselves with chemicals.", "milkweed produces a bitter sap that makes it toxic to many insects.", "example"),
    ("Many cities have turned old rail lines into public spaces.", "New York's High Line is an elevated park built on a former freight railway.", "example"),
]


@register(RW, D, "Transitions")
def transitions(rng, diff):
    before, after, rel = rng.choice(TRANSITION_ITEMS)
    correct = rng.choice(TRANSITIONS[rel])
    wrong = []
    for other, words in TRANSITIONS.items():
        if other == rel or other in CONFUSABLE[rel]:
            continue
        for w in words:
            wrong.append((w, f"\"{w[:-1]}\" " + WHY[other].format(rel_text=REL_TEXT.get(rel, "adds a point")) + "."))
    rng.shuffle(wrong)
    # keep at most one distractor from each relation so the choices span different logics
    picked, used = [], set()
    for w, why in wrong:
        rel_of = next(k for k, v in TRANSITIONS.items() if w in v)
        if rel_of in used:
            continue
        used.add(rel_of)
        picked.append((w, why))
    if len(picked) < 3:
        picked += [p for p in wrong if p not in picked][: 3 - len(picked)]
    passage = f"{before} ______ {after}"
    rel_desc = {"contrast": "contrasts with", "result": "is a result of", "addition": "adds another, similar point to",
                "example": "gives a specific example of"}[rel]
    steps = ["Read the sentence before the blank and the sentence after it, then ask how they relate.",
             f"The second sentence {rel_desc} the first.",
             f"\"{correct[:-1]}\" signals that relationship."]
    ch, letter, notes = build_mcq(rng, correct, picked)
    return mcq_q(ch, letter, notes, passage=passage,
                 stem="Which choice completes the text with the most logical transition?",
                 solution_steps=steps, hint="Does the second sentence agree with, contradict, follow from, or illustrate the first?")


# Rhetorical synthesis. Each note set has several goals; each goal's correct sentence is an
# accurate sentence that does NOT meet the other goals, so it doubles as their distractor.
SYNTHESIS_SETS = [
    {
        "notes": ["The Arecibo Telescope was a radio telescope in Puerto Rico.",
                  "Its dish was 305 meters wide.",
                  "It was completed in 1963.",
                  "The FAST telescope in China was completed in 2016.",
                  "FAST's dish is 500 meters wide.",
                  "Both telescopes were built inside natural depressions in the land."],
        "goals": [
            ("emphasize a difference in size between the two telescopes",
             "With a 500-meter dish, the FAST telescope is considerably larger than the Arecibo Telescope, whose dish was 305 meters wide."),
            ("emphasize a similarity between the two telescopes",
             "Both the Arecibo Telescope and the FAST telescope were built inside natural depressions in the land."),
            ("introduce the Arecibo Telescope to an audience unfamiliar with it",
             "The Arecibo Telescope, a radio telescope completed in Puerto Rico in 1963, had a dish 305 meters wide."),
            ("indicate how many years apart the two telescopes were completed",
             "The FAST telescope was completed in 2016, fifty-three years after the Arecibo Telescope was completed in 1963."),
        ],
    },
    {
        "notes": ["Wangari Maathai was a Kenyan environmental activist.",
                  "In 1977, she founded the Green Belt Movement.",
                  "The movement has planted more than fifty million trees.",
                  "It trained women to grow seedlings and paid them for each tree that survived.",
                  "In 2004, Maathai became the first African woman to win the Nobel Peace Prize."],
        "goals": [
            ("emphasize the scale of the Green Belt Movement's work",
             "The Green Belt Movement, founded by Wangari Maathai, has planted more than fifty million trees."),
            ("explain how the Green Belt Movement involved women",
             "The Green Belt Movement trained women to grow seedlings and paid them for each tree that survived."),
            ("emphasize a historic achievement of Maathai's",
             "In 2004, Wangari Maathai became the first African woman to win the Nobel Peace Prize."),
            ("indicate when the Green Belt Movement was founded and by whom",
             "Kenyan activist Wangari Maathai founded the Green Belt Movement in 1977."),
        ],
    },
    {
        "notes": ["Leafcutter ants cut pieces of leaves and carry them back to their nests.",
                  "The ants do not eat the leaves.",
                  "Instead, they use the leaves to grow a fungus, which they eat.",
                  "A single colony can contain several million ants.",
                  "Leafcutter ants live in Central and South America."],
        "goals": [
            ("explain why leafcutter ants collect leaves",
             "Leafcutter ants collect pieces of leaves not to eat them but to grow the fungus that they feed on."),
            ("emphasize the size of leafcutter ant colonies",
             "A single leafcutter ant colony can contain several million ants."),
            ("indicate where leafcutter ants live",
             "Leafcutter ants are found in Central and South America."),
            ("describe what leafcutter ants do with leaves without explaining why",
             "Leafcutter ants cut pieces of leaves and carry them back to their nests."),
        ],
    },
    {
        "notes": ["Kente is a type of woven cloth from Ghana.",
                  "It is made by weaving narrow strips of fabric and then sewing the strips together.",
                  "Each pattern and color has a name and a meaning.",
                  "Gold often represents wealth, and green often represents growth.",
                  "Kente was originally worn by royalty on special occasions."],
        "goals": [
            ("explain how kente cloth is made",
             "Kente is made by weaving narrow strips of fabric and then sewing the strips together."),
            ("give an example of the meaning of a color in kente cloth",
             "In kente cloth, the color green often represents growth."),
            ("describe who originally wore kente cloth",
             "Kente cloth was originally worn by royalty on special occasions."),
            ("introduce kente cloth to an audience unfamiliar with it",
             "Kente, a woven cloth from Ghana, features patterns and colors that each have a name and a meaning."),
        ],
    },
    {
        "notes": ["Researchers studied two groups of students preparing for an exam.",
                  "Group A reread their notes for one hour.",
                  "Group B spent one hour quizzing themselves on the material.",
                  "One week later, Group A answered 52% of test questions correctly.",
                  "Group B answered 71% correctly."],
        "goals": [
            ("present the study's results",
             "One week after studying, students who quizzed themselves answered 71% of questions correctly, compared with 52% for students who reread their notes."),
            ("describe the study's method",
             "Researchers had one group of students reread their notes for an hour while another group spent an hour quizzing themselves."),
            ("emphasize how much time each group spent studying",
             "Each group of students in the study spent one hour preparing for the exam."),
            ("state the score of the group that reread their notes, without comparing groups",
             "Students who reread their notes answered 52% of the test questions correctly one week later."),
        ],
    },
    {
        "notes": ["Hedy Lamarr was a film actress in the 1930s and 1940s.",
                  "During World War II, she co-invented a method called frequency hopping.",
                  "Frequency hopping was designed to keep enemies from jamming radio signals that guided torpedoes.",
                  "Ideas based on frequency hopping are now used in Wi-Fi and Bluetooth.",
                  "Lamarr was inducted into the National Inventors Hall of Fame in 2014."],
        "goals": [
            ("emphasize the lasting influence of Lamarr's invention",
             "Ideas based on frequency hopping, which Hedy Lamarr co-invented, are now used in Wi-Fi and Bluetooth."),
            ("explain the original purpose of frequency hopping",
             "Frequency hopping was designed to keep enemies from jamming the radio signals that guided torpedoes."),
            ("emphasize that Lamarr had two very different careers",
             "Hedy Lamarr was not only a film actress but also an inventor who co-created frequency hopping."),
            ("indicate when Lamarr received formal recognition as an inventor",
             "In 2014, Hedy Lamarr was inducted into the National Inventors Hall of Fame."),
        ],
    },
]


@register(RW, D, "Rhetorical Synthesis")
def rhetorical_synthesis(rng, diff):
    s = rng.choice(SYNTHESIS_SETS)
    gi = rng.randrange(len(s["goals"]))
    goal, correct = s["goals"][gi]
    wrong = [(sent, f"This sentence is accurate, but it would {g} instead.") for j, (g, sent) in enumerate(s["goals"]) if j != gi]
    passage = "While researching a topic, a student has taken the following notes:\n\n" + "\n".join(f"- {n}" for n in s["notes"])
    stem = f"The student wants to {goal}. Which choice most effectively uses relevant information from the notes to accomplish this goal?"
    steps = [f"The goal is to {goal}.",
             "Every choice is accurate, so judge each one only by whether it accomplishes that specific goal.",
             f"\"{correct}\" does exactly that; the other choices accomplish different goals."]
    ch, letter, notes = build_mcq(rng, correct, wrong)
    return mcq_q(ch, letter, notes, passage=passage, stem=stem, solution_steps=steps,
                 hint="Ignore whether a choice is true (they all are). Which one does exactly what the goal asks?")
