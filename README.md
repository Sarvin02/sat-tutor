# SAT Coach

A free SAT tutor built on a small fine-tuned language model. The goal is for the model to run on the
student's own computer, inside the browser, so they can study without internet, accounts or fees.

**Status: early.** The dataset generator, the evaluation script and one measured fine-tune are done.
The current fine-tune is **not good enough to ship yet** (see [Results](#results-so-far)).
The website has not been started.

## Objectives

- **Free and offline.** Download the model once, then study with no connection (WebGPU in the browser).
- **Accurate.** Every training question is original, and its answer is checked by code. No College Board questions are used.
- **A tutor, not an answer key.** Solve step by step, explain a student's specific mistake, give hints, write new practice questions and build study plans.
- **Measured.** A fine-tune ships only if it beats the untrained model on held-out questions.

## What's here

| Folder | Contents |
|---|---|
| [`question-generator/`](question-generator/) | Python generator (36 templates, no dependencies), the dataset, and `eval.py` |
| [`training/`](training/) | Unsloth Studio settings for the QLoRA fine-tune, with a comment on each one |
| [`results/`](results/) | Every reply from the base and fine-tuned models on the test set |

The dataset has 5,700 verified training questions, which become 10,487 training chats, plus 412 held-out test questions.

## Results so far

**Trial:** Qwen3-1.7B, 4-bit QLoRA (rank 16), one epoch, trained on a laptop RTX 3060. Both models were
tested on the same 412 questions as 8-bit GGUF files in Ollama, with thinking turned off.

| Scoring | Base | Fine-tuned (v2) |
|---|---|---|
| Strict: right answer on the `Answer:` line | 82.5% (340) | **85.7% (353)** |
| Lenient: right answer in any form | **90.8% (374)** | 85.9% (354) |

The strict score makes the fine-tune look better, but that is misleading. On 34 questions the base model
reached the right answer and then wrote it in the wrong form, such as "Answer: C" on a question with no
choices. Those 34 were found by reading its replies and are listed in
[`base-value-credit.csv`](results/base-value-credit.csv). The same check on the fine-tuned model's replies added one.

**So v2 learned the answer format but got worse at solving.** The clearest case is systems of
two linear equations, where the base model gets 19 of 20 right and v2 gets 8. The likely cause is that
the training solutions skip small arithmetic steps, so the model learned to skip them too.

Strict scores by section:

| Section | Questions | Base | Fine-tuned (v2) |
|---|---|---|---|
| Math | 305 | 82.0% | 86.9% |
| Reading and Writing | 107 | 84.1% | 82.2% |

**Limits of this test:** 400 of the 412 questions come from the same templates as the training data
(with different content), and only 12 are hand-written. The training set is also about 80% math.

## Roadmap

- [x] Verified question generator and first dataset
- [x] Evaluation script, with base and fine-tuned scores
- [x] First measured fine-tune (v2) and error analysis
- [ ] Better data: full arithmetic steps, more varied grammar and transition questions
- [ ] Fairer evaluation: score the value and the format separately, with more hand-written questions
- [ ] Retrain until it beats the base model on both scores
- [ ] Export the model for the browser
- [ ] Website: tutor chat, practice, missed-question review and study plans

## Try it

Needs Python 3.12 or newer.

```bash
cd question-generator
python tests/selftest.py      # build and check questions from every template
python eval.py --compare ../results/base.json ../results/finetuned-v2.json
```

The [generator README](question-generator/README.md) covers making the dataset and scoring a model.

SAT is a trademark of the College Board, which is not affiliated with and does not endorse this project.
