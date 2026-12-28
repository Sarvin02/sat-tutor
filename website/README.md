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
| `src/lib/prompts.js` | Writes the messages the model reads, in the same wording it was trained on. |
| `src/lib/levels.js`, `stats.js` | Work out levels, streaks and mastery from the saved answers. |
| `src/lib/scores.js` | Checks the test scores a student types in. The site never estimates one. |
| `src/ui/rose.js`, `scripts/build-icon.mjs` | Draw the logo and tab icon, a rose that opens one petal for each day in a row. |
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
