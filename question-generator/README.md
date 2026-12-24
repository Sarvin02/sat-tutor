# SAT question generator (verified training data for SAT Coach)

This builds the fine-tuning dataset for the offline SAT tutor model. An earlier fine-tune scored
worse than the base model because its data was badly formatted and often wrong. This generator is
built so that **every item is correct by construction and checked a second way**. It also writes
the data in a format that teaches a small model a reliable way to answer.

Pure Python 3.12+, no dependencies. Everything here is original. No College Board questions are
used, because their terms forbid training AI on them. The official skill list was used only as a
spec for what to cover.

## Quick start

```bash
python tests/selftest.py            # builds ~16k items from every template and checks each one
python seeds/build_seeds.py         # writes the hand-written Reading & Writing gold items
python generate.py --n 6000         # writes the dataset to data/
```

Then **open `data/sample_for_review.md` and read it.** Do this before every training run. If even
one item is wrong or confusing, fix the generator first.

## What's in `data/`

| File | What it is |
|---|---|
| `train.jsonl`, `val.jsonl` | Chat examples for Unsloth: `{"messages": [system, user, assistant], "task": ...}` |
| `questions_{train,val,test}.jsonl` | The raw verified questions (answer, steps, why each wrong choice is wrong) |
| `questions_test.jsonl` | The **held-out eval set**. Never train on it |
| `stats.json` | Counts by section, domain, skill, difficulty, format, answer letter and task |
| `sample_for_review.md` | 40 random items to hand-check |

With `--n 6000` you get about 5,700 training questions, which turn into about 10,500 chat examples.

## Coverage

**Math (all 4 domains, 27 templates, easy/medium/hard, about 25% grid-in):**
- **Algebra:** linear equations, cost models and interpreting slope, systems, "no solution" systems, inequalities, lines through points, perpendicular lines
- **Advanced Math:** quadratics (roots, sum and product, vertex, discriminant), exponential growth and decay, function composition, expanding products, remainder and factor theorem, exponent rules and radicals
- **Problem-Solving and Data Analysis:** percents (including successive changes and reverse percent), rates and unit conversion, ratios, mean and median and outliers, two-way tables and conditional probability, line-of-best-fit interpretation, margin of error
- **Geometry and Trigonometry:** Pythagorean theorem, SOH-CAH-TOA, special right triangles, circle equations (completing the square), volume and scaling, arcs, sectors and radians, similar triangles, angle relationships

**Reading and Writing (9 templates plus 12 hand-written items):**
- **Standard English Conventions:** joining clauses (semicolons and periods vs. comma splices), matching punctuation around extra information, subject-verb agreement, pronouns, verb tense, possessives
- **Expression of Ideas:** transitions and rhetorical synthesis
- **Information and Ideas:** command of evidence with tables, computed from generated data
- **Passage skills (words in context, purpose and structure, cross-text, central ideas, textual evidence, inferences):** 12 hand-written gold items in `seeds/`, plus the teacher-model pipeline below

### Known gap (important)
Templates can't write good reading passages. Right now the training set is about 80% Math. It has
**no Craft and Structure training data**, and Information and Ideas only covers table questions.
To fix that, run the teacher-model pipeline (`satgen/rw_llm.py`) and pass its output to
`generate.py --llm-items`. The 12 seed items are used only for evaluation. Writing more of them
is also very valuable: aim for 100 or more, so the eval number means something.

## How the generator works

1. **Answer first, then the question.** Each template picks the solution first and then builds the
   problem around it. For example, it picks x = -3 and then constructs `5(x - 9) = x - 49`. Wrong
   answers can't sneak in, because the answer is never computed after the fact.
2. **Independent re-check.** Every template calls `ensure(...)` with a second route to the answer:
   substituting back into the equation, Cramer's rule for systems, plugging in several x values to
   test equivalent expressions, the Pythagorean identity, and so on. If the check fails, the item
   is thrown away and the generator retries.
3. **Distractors come from real mistakes.** Each wrong choice comes from a named error, like "forgot
   to distribute", "used the diameter as the radius" or "comma splice". That note is stored with
   the item. This makes the questions SAT-like, and it lets the model explain a student's
   specific mistake.
4. **Structural validation** (`core.validate`): four distinct choices, a valid key, grid-in answers
   that fit the 5- or 6-character grid (all accepted forms are listed, such as `2/3`, `.6666` and
   `.6667`), and balanced LaTeX.
5. **No test leakage.** About 20% of the content space (by a hash of passage and stem) is reserved
   for the test set, and train never sees it. Shuffling the choices doesn't sneak a test item into
   train.

## Why this format should beat the base model

- **The same system prompt as the website** (`satgen/formats.py: SYSTEM_PROMPT`). Use this exact
  string at runtime, so training matches deployment.
- **Reasoning first, then a fixed final line `Answer: X`.** Small models are more accurate when they
  write the steps before committing, and the fixed line makes grading automatic.
- **Several tasks per verified item:** solve (every item), explain my mistake (about 50%), hint
  without the answer (about 20%), write a new question as JSON (about 20%), plus 150 study plans
  built from simulated diagnostic results. These map onto the tutor's features.
- **Varied user wording**, so the model doesn't latch onto one phrasing.

## Teacher-model pipeline for Reading & Writing passages

```bash
python -m satgen.rw_llm --n 200 \
  --teacher  http://localhost:11434/v1@<strong model> \
  --verifier http://localhost:11434/v1@<model from a different family> \
  --verifier http://localhost:11434/v1@<another family>
python generate.py --n 6000 --llm-items data/rw_llm_items.jsonl
```

The teacher writes an item. Each verifier then solves it **blind** twice, with the choices
reshuffled. Every verifier must pick the keyed answer and must agree in an audit that no other
choice is defensible. Rejected items go to `data/rw_llm_rejects.jsonl`, and reading them is
educational. Expect to keep 40-70% of items. Any OpenAI-compatible endpoint works (Ollama, LM
Studio, llama.cpp, or a hosted API). If you use a hosted API, check that its terms allow training
on its outputs.

## Proving the fine-tune helped

```bash
# serve each model through Ollama / LM Studio / llama-server, then:
python eval.py --endpoint http://localhost:11434/v1@<base model>  --out results/base.json
python eval.py --endpoint http://localhost:11434/v1@<your tuned>  --out results/tuned.json
python eval.py --compare results/base.json results/tuned.json
```

This reports two scores: **right value** (the correct answer in any form) and **strict** (the correct answer
on the `Answer:` line), split by section, domain, difficulty and source. Add `--think on` to test a model
with hidden thinking, and `--sample 100` for a shorter run on a fixed mix of questions.
The **"hand-written/teacher" source row is the honest
number.** Template test items share structure with training data, so high scores there partly
reflect pattern-matching. If the tuned model improves on templates but drops on hand-written
items, it is overfitting: lower the epochs or the template share.

## Plugging into Unsloth

```python
from datasets import load_dataset
ds = load_dataset("json", data_files={"train": "data/train.jsonl", "validation": "data/val.jsonl"})
# tokenizer = get_chat_template(tokenizer, chat_template="qwen-2.5")   # match your base model
ds = ds.map(lambda ex: {"text": tokenizer.apply_chat_template(ex["messages"], tokenize=False)})
# SFTTrainer(... dataset_text_field="text") then unsloth's train_on_responses_only(...)
```

Train only on the assistant turns (`train_on_responses_only`), so the model learns to answer
rather than to imitate questions.

## Adding a template

Write a function in the right `satgen/` module, decorate it with
`@register(section, domain, skill)`, build the answer first, call `ensure(...)` with an
independent check, and give each distractor a "why it's wrong" note. Then run
`python tests/selftest.py`. Growing the sentence banks in `rw_conventions.py` and
`rw_expression.py` is the fastest way to get more Reading & Writing variety.

## A note for the website

For "generate a new question", the website can run these same templates (ported to JavaScript)
to get **guaranteed-correct** questions, and use the model only to explain them. A 1-4B model
writing questions freehand will sometimes get its own answer wrong.
