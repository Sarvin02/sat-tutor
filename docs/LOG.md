# Project log

What we tried, what happened, and what we decided, oldest first. Dates are in 2026 and use UTC, like the
commit history. The code only went on GitHub on December 24, so earlier entries come from project notes.

## Before December 19: a first attempt

An earlier fine-tune used public SAT datasets. Many of their questions were badly formatted or wrong, and the
result scored worse than the model it started from. We have no saved scores from it.

**Lesson:** the data matters more than the training settings.

## December 19: build our own questions

- College Board's guidelines forbid training AI on its content, so every question had to be original.
- We wrote a [generator](../question-generator/) that picks the answer first, builds the question around it, then checks the answer a second way.
- We picked Qwen3-1.7B because it can be trained on a laptop graphics card and is small enough to run in a browser.

## December 20: train v2

- One pass over 10,487 example chats with QLoRA in Unsloth Studio, on an RTX 3060 laptop. Thinking was off.
- The loss, which measures how surprised the model is by each next word, ended low (0.046).

## December 21: test it, and doubt the first score

- The first test scored 0%. The model was putting its whole reply in the hidden "thinking" part, so the visible answer was empty. Turning thinking off in the test fixed it.
- On 412 held-out questions, v2 then looked better than the original model: 85.7% against 82.5%.
- Reading every reply showed why that was misleading. The original often found the right number and then wrote it in the wrong form. Counting right values, it was ahead: 91.0% against 85.7%.
- The likely cause is that our training solutions skipped small arithmetic steps, so v2 learned to skip them too.

**Decision:** don't ship v2.

**Lesson:** low loss doesn't mean better answers, and one score can hide what is going on.

## December 24: open the code, fix the scoring, build the website

- The code, data and results went public.
- `eval.py` started reporting two scores: right value, and right value in the right format.
- The first [website](../website/) was built, with an untrained model as the tutor. Practice answers come from checked questions, so they don't depend on the model.

## December 25: compare models before training again

- We tested two untrained models with thinking on and off. Qwen3-1.7B with thinking on got 95.9%, better than anything else we tested, with no training. The [full table](../README.md#which-model-to-train-next) is in the README.
- Its lead over the runner-up, Qwen3.5-2B at 94.7%, is small enough to be luck.
- Grammar is the weak spot: 13 of 24.

**Decision:** v3 will start from the original Qwen3-1.7B, not from v2, and will keep thinking on.

**Lesson:** test the untrained models first.

## December 26: the website goes online

- The site went live at https://sarvin02.github.io/sat-tutor/.
- On its first try on a real PC, the 1.4 GB tutor model failed to start with `std::bad_alloc`, which means it ran out of memory. The PC had 32 GB. The real limit was 4 GB, the most a browser gives this kind of program, and the engine was making extra copies of the model inside it.
- The site now hands over the model's weights separately, so those copies are never made. The model itself didn't change.

- The first retry still failed. The browser keeps a saved copy of the site for offline use, and it went on running the old copy, even after a reload, until every tab was closed. After a hard reload, the tutor answered on a real graphics card (RTX 3060) for the first time.
- The site now switches to a new version by itself, and shows its version number in Settings and in tutor errors.
- The first real reply showed a display bug: the model writes `$ x $` with spaces inside the dollar signs, and the site expected `$x$`. It now reads both, and still leaves prices alone.

**Lesson:** the pre-launch tests covered only the smaller model, so they missed this. Test the one people will use.

## December 27: a new look, and more reason to come back

- The first design was plain, and nothing in it rewarded steady work.
- The new one is black and red, with a rose that opens one petal for each day in a row. It adds levels, an activity chart, mastery by skill, a seven-day plan, and filters for missed questions. All of it is worked out from answers saved on the student's device.
- The first rose looked generic, so it was redrawn in a bold inked style with shading and leaves.
- Satya didn't want the layout to look borrowed from another study site. So the home and progress pages became modules that students can drag, hide and add, and the streak became a row of seven roses.
- On a real screen, arranging cut off the bottom of tall modules, because each one had a height limit to make dragging easier. Modules now show in full, and only the title bar moves while dragging.
- With every module free to go anywhere, some layouts broke: the rose's text ran over its picture in the narrow column, and the wide column was left mostly empty. Wide modules now stay in the wide column, smaller ones can still go in either, and layouts that were already broken fix themselves.
- Satya still found the page too long. The modules are now more compact, the two columns even themselves out so neither runs far past the other, and Today fits on a laptop screen without scrolling.
- Because red is the brand color, it never means "wrong". Right answers are green and misses are amber.
- Students can add their own test scores. The site won't estimate one, because its questions haven't been measured against real test-takers.
- Challenges are planned for later.

## December 28: the plan for version 3

- Checking the v2 questions against College Board's published specifications showed three gaps. Many "hard" math questions take only two or three steps, the Reading and Writing training data has no Craft and Structure questions, and about a third of its passages are under 25 words.
- So v3 needs a new question generator, not just more questions from the old one. It is planned and not built.
- We started designing an AI study coach. Code will do the scoring and scheduling, because a small model is unreliable at that. The model will explain the plan and coach.
- The untrained model will be tested on coaching first, so a later fine-tune has a "before" score to beat.

**Decision:** still fine-tune, rather than settle for the untrained model. If v3 beats it, the plan is to publish v3 on Hugging Face.

**Still open:** whether coaching becomes the main thing v3 is trained on.

## December 28: room to use on a big monitor

- On Satya's 3440 by 1440 monitor, the pages stopped less than halfway across and the rest was empty, because every page had a fixed maximum width.
- Large monitors now get slightly bigger text and more side by side: a third column of modules, practice areas next to each other, and the question on the left with the answers on the right. A question fills the whole window in large type, and after answering, the solution and the tutor open beside it.
- Three columns are arranged and saved separately from two, so changing one screen's layout doesn't disturb the other. Nothing changed at laptop size.

## December 28: the study coach

- A friend of Satya's who works in AI infrastructure suggested making the model part of planning and review, not only the tutor chat. A 1.7B model can't be trusted to rank skills and fit a calendar, so code does that and writes a short report card. The model explains the card, and code checks what it wrote.
- The first prompt sounded fine and passed our checks, but the reasons were vague. With stricter checks, 7 of 8 plan notes failed. Some reasons were made up, such as Algebra being important for reading.
- Telling the model to use the real reasons didn't work. Showing it one finished example did.
- Final test of the untrained Qwen3-1.7B, on the same 4-bit copy the browser uses, thinking off: 20 of 23 notes passed. The other 3 had a wrong number, a copied example or a skipped area, and code caught them. It read 17 of 20 schedule messages correctly that were kept aside from the prompt work. Its three errors were news it took for requests, which is why the student confirms every change.
- The 0.6B model passed 17 of 23 and got 15 of 20 messages. Some of its passing notes still mix up details.
- In Practice, the coach adds a note after a missed question. All 14 test notes passed the checks, but reading them showed one that was wrong about a median and one that misnamed the mistake. The checks can't catch that kind of error, so the checked solution stays on the page.
- Asked about typed answers, where the question bank doesn't know the mistake, the model made one up all 4 times. The coach skips those.

**Lesson:** a small model copies an example better than it follows an instruction.

## December 30: from the rose to black and gold

- Satya's friends didn't like the rose, so Satya asked for a red, gold and dark look inspired by armored superheroes. The picture is our own: a seven-sided power core that lights one cell for each day in a row, drawn by code like the rose was. The site uses no film names, logos or art.
- After seeing it, Satya dropped the red for black and gold with hints of blue. Gold marks what can be pressed and what has been earned. Blue is the core's light, used for small marks such as the current page and today's date, and for the coach.
- Misses used to be amber, which would blend in with the gold, so they are now violet. Right answers are still green.
- Dark is now the starting theme for everyone. Light is still there, in Settings and the side menu.
- The layout and the saved arrangements didn't change.

## December 31: more black and blue, less yellow

- On the live site, there was too much bright yellow. The gold is now a deeper metal color, the big gold plate behind the power core is black with a thin gold edge, and the buttons in lists are black with a gold outline. Full gold is kept for the main button on a page and the power core.
- Satya then asked for more blue. Progress bars, the activity chart, the score chart and links are now blue, like the light in the core, and the core casts a blue glow on its panel.

## Where things stand

- The site's tutor is the original Qwen3-1.7B with thinking **off**. Turning it on is planned but not done.
- The 95.9% was measured with an 8-bit copy in Ollama. The browser uses a smaller 4-bit copy that hasn't been scored.
- The training data is still v2. The new generator and the v3 data haven't been built, and v3 training hasn't started.
- The AI study coach is on the site, run by the untrained model. Its speed on a real graphics card hasn't been measured.
