"""Turn verified questions into chat-format training examples.

Why this format helps a small model beat its base version:
  * ONE fixed system prompt, identical to what the website will send at runtime.
    The model learns "when I see this, I'm SAT Coach", and nothing in training
    contradicts what it sees in production.
  * Reasoning BEFORE the answer, and the answer always on a final line
    "Answer: X". Small models are much more accurate when they work the
    steps first, and the fixed last line makes answers machine-checkable.
  * Every wrong choice comes with the specific mistake that leads to it, so the
    model learns to diagnose errors, not just to state the right answer.
  * Several tasks from the same verified item (solve, explain my mistake, hint,
    write a new question), with varied user wording, so the model doesn't just
    memorize one phrasing.
"""
from __future__ import annotations

import json
import random

SYSTEM_PROMPT = (
    "You are SAT Coach, a patient and accurate tutor for the digital SAT. "
    "When solving, reason step by step in short, clear sentences, then end with a final line in the form 'Answer: <letter or value>'. "
    "When a student got something wrong, explain the specific mistake kindly before showing the right method. "
    "When asked for a hint, give one helpful nudge without revealing the answer. "
    "When asked to write a new question, reply with a single JSON object in a ```json code block."
)

SOLVE_ASKS = [
    "{q}",
    "Can you solve this SAT question?\n\n{q}",
    "Help me with this one:\n\n{q}",
    "{q}\n\nWalk me through it.",
    "I'm stuck on this practice question.\n\n{q}",
    "Solve and explain:\n\n{q}",
]
MISTAKE_ASKS = [
    "{q}\n\nI picked {pick}. Why is that wrong?",
    "{q}\n\nI chose {pick} but it was marked wrong. What did I do wrong?",
    "I got this wrong. I said {pick}.\n\n{q}",
    "{q}\n\nMy answer was {pick}. Can you walk me through my mistake?",
]
HINT_ASKS = [
    "{q}\n\nCan I get a hint? Don't tell me the answer.",
    "Just a hint please, no answer:\n\n{q}",
    "{q}\n\nGive me a nudge in the right direction.",
]
CREATE_ASKS = [
    "Write a new {difficulty} SAT {section} question on {skill}.",
    "Give me a {difficulty} {format_name} practice question for SAT {section}, skill: {skill}.",
    "Make me an SAT question. Section: {section}. Domain: {domain}. Skill: {skill}. Difficulty: {difficulty}.",
    "Create a {difficulty} question about {skill} for SAT {section} practice.",
]


def render_question(q: dict) -> str:
    parts = []
    if q.get("passage"):
        parts.append(q["passage"])
    parts.append(q["stem"])
    if q["format"] == "mcq":
        parts.append("\n".join(f"{l}) {c}" for l, c in zip("ABCD", q["choices"])))
    else:
        parts.append("(Student-produced response: enter a number.)")
    return "\n\n".join(parts)


def answer_line(q: dict) -> str:
    return f"Answer: {q['answer']}"


def solve_response(q: dict) -> str:
    out = list(q["solution_steps"])
    notes = q.get("distractor_notes") or {}
    if q["format"] == "mcq":
        out.append(f"That matches choice {q['answer']}) {q['choices']['ABCD'.index(q['answer'])]}.")
    if q["format"] == "mcq" and notes:
        out.append("")
        out.append("Why the other choices are wrong:")
        for l in "ABCD":
            if l in notes:
                out.append(f"- {l}) {notes[l]}")
    out.append("")
    out.append(answer_line(q))
    return "\n".join(out)


def mistake_response(q: dict, pick: str) -> str:
    choice = q["choices"]["ABCD".index(pick)]
    lines = [f"You picked {pick}) {choice}. {q['distractor_notes'][pick]}", "", "Here's the right way to approach it:"]
    lines += q["solution_steps"]
    lines.append(f"That matches choice {q['answer']}) {q['choices']['ABCD'.index(q['answer'])]}.")
    lines += ["", answer_line(q)]
    return "\n".join(lines)


def hint_response(q: dict) -> str:
    hint = q.get("hint") or q["solution_steps"][0]
    return f"Hint: {hint}\n\nGive it another try and tell me what you get. I'll check your work."


def create_response(q: dict) -> str:
    obj = {"section": q["section"], "domain": q["domain"], "skill": q["skill"], "difficulty": q["difficulty"],
           "format": q["format"]}
    if q.get("passage"):
        obj["passage"] = q["passage"]
    obj["question"] = q["stem"]
    if q["format"] == "mcq":
        obj["choices"] = dict(zip("ABCD", q["choices"]))
    obj["answer"] = q["answer"]
    if q["format"] == "spr":
        obj["accepted_answers"] = q["accepted_answers"]
    obj["explanation"] = " ".join(q["solution_steps"])
    if q.get("distractor_notes"):
        obj["why_wrong"] = q["distractor_notes"]
    return "```json\n" + json.dumps(obj, ensure_ascii=False, indent=2) + "\n```"


def chat(user: str, assistant: str, task: str, qid: str = "") -> dict:
    return {"messages": [{"role": "system", "content": SYSTEM_PROMPT},
                         {"role": "user", "content": user},
                         {"role": "assistant", "content": assistant}],
            "task": task, "source_id": qid}


def examples_for(q: dict, rng: random.Random, p_mistake=0.5, p_hint=0.2, p_create=0.2) -> list[dict]:
    text = render_question(q)
    ex = [chat(rng.choice(SOLVE_ASKS).format(q=text), solve_response(q), "solve", q.get("id", ""))]
    notes = q.get("distractor_notes") or {}
    if q["format"] == "mcq" and notes and rng.random() < p_mistake:
        pick = rng.choice(sorted(notes))
        ex.append(chat(rng.choice(MISTAKE_ASKS).format(q=text, pick=pick), mistake_response(q, pick), "explain_mistake", q.get("id", "")))
    if rng.random() < p_hint:
        ex.append(chat(rng.choice(HINT_ASKS).format(q=text), hint_response(q), "hint", q.get("id", "")))
    if rng.random() < p_create:
        ask = rng.choice(CREATE_ASKS).format(difficulty=q["difficulty"], section=q["section"], domain=q["domain"],
                                             skill=q["skill"], format_name="multiple-choice" if q["format"] == "mcq" else "grid-in")
        ex.append(chat(ask, create_response(q), "create_question", q.get("id", "")))
    return ex


# ---------------------------------------------------------------------------
# Study plans. The plan is computed by rules from a diagnostic profile, so the
# model learns a sensible, consistent planning procedure instead of vague advice.
# ---------------------------------------------------------------------------

DOMAINS = {
    "Math": ["Algebra", "Advanced Math", "Problem-Solving and Data Analysis", "Geometry and Trigonometry"],
    "Reading and Writing": ["Information and Ideas", "Craft and Structure", "Expression of Ideas", "Standard English Conventions"],
}
WEIGHT = {"Algebra": 35, "Advanced Math": 35, "Problem-Solving and Data Analysis": 15, "Geometry and Trigonometry": 15,
          "Information and Ideas": 26, "Craft and Structure": 28, "Expression of Ideas": 20, "Standard English Conventions": 26}
TIPS = {
    "Algebra": "drill linear equations, systems, and turning word problems into equations",
    "Advanced Math": "practice quadratics (factoring, vertex form, discriminant), exponential models, and function notation",
    "Problem-Solving and Data Analysis": "work on percentages, rates and unit conversions, and reading tables and scatterplots",
    "Geometry and Trigonometry": "review area and volume formulas, right-triangle trig, and circle equations",
    "Information and Ideas": "practice finding the main idea and matching evidence (including tables) to a claim",
    "Craft and Structure": "build vocabulary-in-context skills and practice identifying a text's purpose and structure",
    "Expression of Ideas": "practice transitions by naming the relationship between sentences, and rhetorical-synthesis goals",
    "Standard English Conventions": "learn the punctuation rules for joining clauses, subject-verb agreement, and possessives",
}


def study_plan_example(rng: random.Random) -> dict:
    acc = {d: rng.choice(range(30, 96, 5)) for ds in DOMAINS.values() for d in ds}
    weeks = rng.choice([2, 3, 4, 6, 8, 10, 12])
    minutes = rng.choice([20, 30, 45, 60, 90])
    days = rng.choice([4, 5, 6, 7])
    target = rng.choice([1200, 1300, 1350, 1400, 1450, 1500])
    profile = "\n".join(f"- {d}: {a}% correct" for d, a in acc.items())
    user = (f"Here are my diagnostic results:\n{profile}\n\nMy test is in {weeks} weeks. I can study about {minutes} minutes a day, "
            f"{days} days a week. My target score is {target}. Can you make me a study plan?")
    # Priority = how much each domain is costing you: (100 - accuracy) x its share of the test.
    prio = sorted(acc, key=lambda d: (100 - acc[d]) * WEIGHT[d], reverse=True)
    focus, maintain = prio[:3], prio[3:]
    total_hours = round(weeks * days * minutes / 60)
    lines = [f"Here's a {weeks}-week plan built around your results. That's about {total_hours} hours of study in total.", "",
             "**Where your points are**",
             "I ranked each area by how many points it's likely costing you: how often you miss it, times how much of the test it covers."]
    for i, d in enumerate(focus, 1):
        lines.append(f"{i}. {d} ({acc[d]}% correct): {TIPS[d]}.")
    lines += ["", "**Weekly routine**"]
    focus_min = round(minutes * 0.7)
    lines.append(f"- On {days - 1} days: {focus_min} minutes on your focus areas (rotate through them in order), then "
                 f"{minutes - focus_min} minutes reviewing every question you missed that day.")
    lines.append(f"- On 1 day: a mixed timed set across all areas, so {', '.join(maintain[:-1])} and {maintain[-1]} stay in practice too.")
    lines += ["", "**Schedule**"]
    if weeks <= 3:
        lines.append(f"- Week 1{'-' + str(weeks - 1) if weeks > 2 else ''}: focus areas, starting with {focus[0]}.")
        lines.append(f"- Final week: one full-length timed practice test early in the week, review it, and keep the last day light.")
    else:
        half = weeks // 2
        lines.append(f"- Weeks 1-{half}: learn and drill the rules for {focus[0]} and {focus[1]}.")
        lines.append(f"- Weeks {half + 1}-{weeks - 1}: add {focus[2]}, and take a full-length timed practice test every other week.")
        lines.append(f"- Week {weeks}: one last practice test, review your error log, and rest the day before the test.")
    lines += ["", "**How to review mistakes**",
              "For every miss, write down which choice you picked and why it was tempting. Most points come back from fixing "
              "the same few mistakes, not from doing more questions.",
              "", f"Halfway through, take a short diagnostic again and send me the results. I'll adjust the plan so your time keeps going where the points toward {target} are."]
    return chat(user, "\n".join(lines), "study_plan", "")
