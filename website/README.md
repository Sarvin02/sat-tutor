# SAT Coach website

The study site. It opens in a browser, saves itself for offline use, and runs the tutor model on the
student's own graphics chip. There is no server: nothing a student types leaves their computer.

## Run it

Needs [Node.js](https://nodejs.org) 22 or newer.

```bash
cd website
npm install
npm run dev        # then open the link it prints
```

`npm test` checks the logic. `npm run build` makes the finished site in `dist/`, and `npm run preview`
serves it. Offline mode is only on in the built site, so test that with `preview`, not `dev`.

The tutor chat needs WebGPU (current Chrome or Edge on a laptop or desktop). Everything else works without it.

## What each part does

**Two kinds of help.** Questions, answers, hints and worked solutions come from the
[question generator](../question-generator/) and were checked by code. The model only handles
follow-up questions and free chat. The site labels which is which, because a small model makes mistakes.

| File | Job |
|---|---|
| `scripts/build-bank.mjs` | Copies the generator's training questions and the model's system prompt into the site before every build. Held-out test questions are left out. |
| `src/main.js` | Starts the app and shows the page that matches the address. |
| `src/lib/store.js`, `db.js` | Saves answers, missed questions, chats and settings in IndexedDB, the browser's built-in database. |
| `src/lib/pick.js` | Chooses questions: unseen first, mixed types, harder after success and easier after misses. |
| `src/lib/grade.js` | Marks answers. Compares grid-ins as exact fractions, so 6/8 counts for 3/4. |
| `src/lib/review.js` | Brings missed questions back after 1, 3, 7 and 14 days. |
| `src/lib/plan.js` | Ranks areas by how often they're missed times how much of the test they cover, then builds the schedule. |
| `src/lib/coach.js` | The coach's words and rules: writes the report card the model reads, its instructions, the rules-only version of each note, and the checks a reply must pass. |
| `src/ai/coach.js`, `src/ui/coach.js` | Ask the model for a note, keep the ones that pass, and show the coach on Today, Plan and Review. |
| `coach-eval/` | Scores a model on the coach's jobs (see below). |
| `src/lib/prompts.js` | Writes the messages the model reads, in the same wording it was trained on. |
| `src/lib/levels.js`, `stats.js` | Work out levels, streaks and mastery from the saved answers. |
| `src/lib/scores.js` | Checks the test scores a student types in. The site never estimates one. |
| `src/ui/core.js`, `scripts/build-icon.mjs` | Draw the logo and tab icon, a power core that lights one of its seven cells for each day in a row. |
| `src/ui/modules.js` | Every module on the Today and Progress pages. Add one here and students can place it. |
| `src/ui/board.js`, `src/lib/layout.js` | Let students drag, hide and add modules, and remember the arrangement. `layout.js` also lists the wide modules, which stay in the wide columns, and very wide windows get a third column with its own saved arrangement. |
| `src/ui/activity.js`, `mastery.js`, `scores.js`, `score-chart.js` | The larger modules: activity chart, mastery bars and test scores. |
| `src/lib/updates.js`, `version.js` | Moves open pages to a new version of the site, and says which version is running. |
| `src/lib/text.js` | Draws math, tables and lists. Builds page elements itself, so model output can't run as code. |
| `src/ai/models.js` | The list of models students can download. |
| `src/ai/model-store.js` | Downloads the model in 32 MB pieces, so a dropped connection picks up where it stopped. |
| `src/ai/split-weights.js` | Lets the engine read the weights straight from the page's memory. Without it, the 1.4 GB model hits WebAssembly's 4 GB limit and won't start. |
| `src/ai/worker.js` | Loads and runs the model on a second thread, so the page stays smooth. |
| `src/ai/tutor.js` | The page's end of that: sends requests and tracks whether the model is ready. |
| `public/sw.js` | The service worker: keeps a copy of the site so it opens with no internet. |

**What happens when a student asks a follow-up:** the page sends the chat to the worker. The chat starts
with the question and its checked solution, so the model builds on a right answer instead of solving it
again. The worker turns the text into tokens (numbers for word pieces), the model predicts one token at a
time on the graphics chip, and each piece appears as it is written.

## How the coach works

The model never makes the plan. A 1.7B model is too small to rank skills and fit a calendar reliably, so each
side does what it is good at:

1. **Code plans.** `plan.js` scores each area, ranks them and fills the calendar.
2. **Code writes a report card:** a few lines of facts, with the reason each area is on the list.
3. **The model explains it.** It sees the card, plus one finished example so it knows what a good note looks like.
4. **Code checks the reply.** Every number has to be on the card, areas have to come up in the right order, and
   the reason has to be given. If anything fails, the student sees the rules-only note instead.

The checks catch wrong numbers and wrong order. They can't catch every odd sentence, so the label under each
note says exactly what was checked. Follow-up answers get a lighter check, because they have no set answer.

"I have soccer on Tuesdays" works the same way: the model turns it into a small piece of data, code keeps only
what the student's own words back up, and nothing changes until the student agrees.

After a missed question in Practice, the coach adds a short note about the mistake. It only does this when the
question bank has a checked reason why that choice is wrong. The checked solution always stays on the page.

### Score a model on the coach's jobs

`coach-eval/` holds eight made-up students, 14 missed questions and 44 schedule messages that never change, so two models can be
compared fairly. Twenty of the messages were kept aside while the prompts were written.

```bash
npm run build                        # makes the question bank the students are built from
node coach-eval/run.mjs --url http://localhost:11434/v1 --model qwen3:1.7b --out ../results/coach-mine.json
```

That asks a model in Ollama. To test the exact files the browser uses, run `npm install` (without
`--ignore-scripts`), download the model's folder from Hugging Face, and pass `--folder` instead of `--url` and
`--model`. The scores count replies that pass the checks, so read the replies in the file too. The untrained models' results are in
[`results/`](../results/), as `coach-base-*.json`.

## Swap in a different model

1. Export the model to ONNX, the format browsers can run, in the `q4f16` size, and upload it to Hugging Face.
   If the export makes a separate `.onnx_data` file, add `"transformers.js_config": {"use_external_data_format": true}`
   to the model's `config.json`, or the site won't know to download it.
2. Add it to the top of the list in `src/ai/models.js`, with `stock: false`.

Any text model that [Transformers.js](https://huggingface.co/docs/transformers.js) supports will do; the
rest of the site doesn't change. If the training prompt changes, the next build picks it up from
`question-generator/satgen/formats.py`.

## Limits

- The models listed now are untrained public Qwen3 models, not SAT Coach's own.
- There are no Craft and Structure questions yet, and Information and Ideas only covers data tables.
- The questions haven't been measured against real test-takers, so the site doesn't predict a score.
