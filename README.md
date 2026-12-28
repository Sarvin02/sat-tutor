# SAT Coach

**A free SAT tutor that runs on the student's own computer.**

SAT Coach is a study website built around a small language model fine-tuned to teach the digital SAT.
The student opens the site, downloads the model once (about 1.4 GB), and from then on studies with
no internet, no account and no fees. The model runs inside the browser on the student's own
graphics hardware.

> **Status: early.** The dataset generator, the evaluation script and one measured fine-tune are done.
> The current fine-tune is **not good enough to ship yet** (see [Results](#results-so-far)). A **first version of
> [the website](website/)** is online, with the original, untrained Qwen3-1.7B as its tutor.
> **In progress: version 3**, with a better question generator, a new fine-tune and an AI study coach
> (see [the plan](#in-progress-version-3)). None of it is finished yet.
> The [project log](docs/LOG.md) tells the story so far, in order.
> **Try it: https://sarvin02.github.io/sat-tutor/**

## Why build it

- **Cost.** Tutoring and many prep tools cost money. Here each student's computer does the work, so there is no per-question server bill to pass on.
- **Access.** Once downloaded, it is meant to work on a bus, in a library with bad Wi-Fi, or in a home without reliable internet.
- **Privacy.** Questions, mistakes and progress are meant to stay on the student's device.
- **Trust.** Small models make math mistakes and sound confident doing it. A tutor that teaches a wrong method is worse than none, so accuracy is measured before anything ships.

## What the tutor does

| Feature | What the student gets | Status |
|---|---|---|
| Step-by-step solutions | A worked explanation in short, clear steps, ending in a clear answer | Checked by code for practice questions. For pasted questions, by the stock model |
| "Why was I wrong?" | An explanation of the specific mistake behind the choice they picked, then the right method | On the website, checked by code |
| Hints | One nudge forward without giving away the answer | On the website |
| Practice questions | 5,700 questions by skill and difficulty, with answers checked by code | On the website |
| Study plans | A plan built from the student's weak areas | On the website |
| Study coach | Explains the plan, finds the pattern in missed questions, and turns "I'm busy Tuesdays" into a change the student confirms | On the website, untrained model |
| Missed-question review | Missed questions come back after 1, 3, 7 and 14 days | On the website |
| Progress tracking | Strengths and gaps by SAT skill, stored on the device | On the website |

The fine-tuned model has also been trained on solving, explaining mistakes, hints and study plans. So far only solving has been scored.

### A typical session

1. Pick a skill, such as linear equations, or let the study plan choose one.
2. Answer a practice question that was built and checked by code.
3. If it's wrong, see the specific mistake that leads to that choice, then the right method.
4. Try a similar question. Missed ones come back later for review.

### How it stays accurate

- **Code writes the template questions, not the model.** Each template picks the answer first, builds the question around it, then checks the answer a second way.
- **Each wrong choice has a reason.** Template choices come from named errors, such as using the diameter as the radius, so feedback can be specific.
- **No College Board questions.** Its guidelines forbid training AI on its content, so everything here is original.
- **Measured before release.** A fine-tune ships only if it beats the untrained model on held-out questions.

## How it fits together

```mermaid
flowchart LR
  A[Question generator] --> B[Training chats]
  A --> C[Held-out test set]
  B --> D[Fine-tune with Unsloth]
  D --> E{Beats the base model?}
  C --> E
  E -- no --> A
  E -- yes --> F[Export for the browser]
  F --> G[Website, runs offline]
```

Everything up to the "Beats the base model?" check exists, and so does the website. The export step is planned.
[docs/DESIGN.md](docs/DESIGN.md) explains the choices behind it.

## What's here

| Folder | Contents |
|---|---|
| [`question-generator/`](question-generator/) | Python generator (36 templates, no dependencies), the dataset, and `eval.py` |
| [`website/`](website/) | The study site, with a guide to what each file does |
| [`training/`](training/) | Unsloth Studio settings for the QLoRA fine-tune, with a comment on each one |
| [`results/`](results/) | Every reply from the base and fine-tuned models on the test set |
| [`docs/`](docs/) | [Project log](docs/LOG.md), [design choices](docs/DESIGN.md) and a [training guide](docs/TRAINING.md) |

The dataset has 5,700 verified training questions, which become 10,487 training chats, plus 412 held-out test questions.

## Results so far

**Trial:** Qwen3-1.7B, 4-bit QLoRA (rank 16), one epoch, trained on a laptop RTX 3060. Both models were
tested on the same 412 questions as 8-bit GGUF files in Ollama, with thinking turned off.

| Scoring | Base | Fine-tuned (v2) |
|---|---|---|
| Strict: right answer on the `Answer:` line | 82.5% (340) | **85.7% (353)** |
| Right value: right answer in any form | **91.0% (375)** | 85.7% (353) |

The strict score makes the fine-tune look better, but that is misleading. On 35 questions the base model
reached the right answer and then wrote it in the wrong form, such as "Answer: C" on a question with no
choices. `eval.py` now reports both scores. Its right-value rule is tested against 34 base replies that were
checked by reading them ([`base-value-credit.csv`](results/base-value-credit.csv)). The 35th answered 16.714,
which is right but one digit too long for the SAT's answer box.

**So v2 learned the answer format but got worse at solving.** The clearest case is systems of
two linear equations, where the base model gets 19 of 20 right and v2 gets 8. The likely cause is that
the training solutions skip small arithmetic steps, so the model learned to skip them too.

Strict scores by section:

| Section | Questions | Base | Fine-tuned (v2) |
|---|---|---|---|
| Math | 305 | 82.0% | 86.9% |
| Reading and Writing | 107 | 84.1% | 82.2% |

### Which model to train next

The untrained models were then tested against each other, with hidden thinking off and on. These are
right-value scores.

| Untrained model | Thinking | All 412 | Shared 100 | Grammar (24) | Seconds per question |
|---|---|---|---|---|---|
| Qwen3-1.7B | off | 91.0% | 91% | 11 | not recorded |
| Qwen3-1.7B | on | **95.9%** | **99%** | **13** | 7.4 |
| Qwen3.5-2B | off | 94.7% | 96% | 11 | 4.7 |
| Qwen3.5-2B | on | not run | 28% | not run | 27.3 |

- **Thinking helps Qwen3-1.7B.** It gained 27 questions and lost 7, which is unlikely to be luck.
- **The top two are too close to call.** Qwen3-1.7B with thinking got 12 right that Qwen3.5-2B without it missed, and missed 7 that it got. That could easily be luck. Qwen3.5-2B is faster.
- **Thinking doesn't work for Qwen3.5-2B with these settings.** It ran out of room on 72 of 100 questions, often repeating itself.
- **Grammar is the weak spot.** "Grammar" is the Standard English Conventions questions, where no model does much better than half. Math is already at 98.7% for the best run, so there is little left for training to add there.

**Decision:** the next fine-tune (v3) will start from the original Qwen3-1.7B, not from v2, and keep thinking on.
Its data hasn't been built yet. The website still runs the model with thinking off for now, and these scores come
from 8-bit copies in Ollama, not the smaller 4-bit copy the website uses.

**Limits of this test:** 400 of the 412 questions come from the same templates as the training data
(with different content), and only 12 are hand-written. The training set is also about 80% math.

## In progress: version 3

This is a plan, and parts of it may change. Version 2 taught us what to fix, and v3 has three parts.

| Part | What it is | Status |
|---|---|---|
| Question generator | New questions that match the real test's skills, difficulty and length more closely | Planned, not built |
| Fine-tuned model (v3) | A new fine-tune of the original Qwen3-1.7B, with thinking on | Waiting on the new data. Training hasn't started |
| AI study coach | Explains the student's plan, points out patterns in their misses and checks in with them | On the website, with the untrained model |

**Why a new generator.** The v2 questions are correct, but they aren't enough like the real test:

- Many "hard" math questions take only two or three steps.
- Reading and Writing training has no Craft and Structure questions, such as words in context, though they are a large part of the real test.
- About a third of the Reading and Writing passages are under 25 words, shorter than the real test uses.

The new generator will use College Board's published test specifications as a guide to skills and difficulty.
The questions will still be original and checked before use.

**How the coach works.** A small model shouldn't do the planning math. Code scores each skill and builds the
schedule, then gives the model a short summary, and the model explains it. Code checks the reply before a student sees it.

**How we'll judge v3.** The untrained model gets tested first, and that is the "before" score. A fine-tune ships only if
it beats that. If it does, the plan is to publish it on Hugging Face.

## Roadmap

- [x] Verified question generator and first dataset
- [x] Evaluation script, with base and fine-tuned scores
- [x] First measured fine-tune (v2) and error analysis
- [ ] New question generator, closer to the real test (planned)
- [ ] Better data: full arithmetic steps, more varied grammar and transition questions. So far there is only a checker (`satgen/checks.py`) that finds wrong or skipped steps; the data itself is still v2
- [x] Fairer scoring: right value and format reported separately
- [ ] More hand-written test questions
- [x] Compare untrained Qwen3-1.7B and Qwen3.5-2B, with thinking off and on
- [x] Test Qwen3-1.7B with thinking on for all 412 questions
- [x] Choose the model for v3: the original Qwen3-1.7B, with thinking on
- [ ] Turn thinking on in the website's tutor
- [x] AI study coach, first version, with the untrained model
- [x] Score the untrained model on coaching, as the "before" score ([how it works](website/README.md#how-the-coach-works))
- [ ] Decide what v3 training should focus on. Ideas, not decided: coaching, grammar and teaching quality, since math is already strong
- [ ] Retrain until it beats the base model on both scores
- [ ] If it wins, publish it on Hugging Face
- [ ] Export the model for the browser
- [x] Website, first version: tutor chat, practice, missed-question review and study plans
- [x] Put the website online
- [ ] Swap in the fine-tuned model

## Try it

Needs Python 3.12 or newer.

```bash
cd question-generator
python tests/selftest.py      # build and check questions from every template
python -m unittest discover tests   # check the scoring rules
python eval.py --compare ../results/base.json ../results/finetuned-v2.json
```

To run the website (needs Node.js 22 or newer):

```bash
cd website
npm install
npm run dev
```

The [generator README](question-generator/README.md) covers making the dataset, and the
[training guide](docs/TRAINING.md) covers fine-tuning and scoring a model. To help out, see
[CONTRIBUTING.md](CONTRIBUTING.md).

## How this was built

This is a student project built with a lot of help from AI (Anthropic's Claude), and the commits list it as co-author.

- **Sarvin02:** the idea and goals, running the fine-tune on their own GPU, exporting the model, running the evaluations, and deciding what to do next.
- **Claude:** most of the code, including the question generator, `eval.py` and the website, plus the training settings, most of the error analysis, and the first drafts of these docs.

## License

[MIT](LICENSE)

SAT is a trademark of the College Board, which is not affiliated with and does not endorse this project.
