# Design choices

What is built, what is planned, and why. The browser and website sections are plans and may change.

## Why a small model

The model has to download once and run on an ordinary student computer. That rules out large models.
The current choice is **Qwen3-1.7B**: about 1 GB when compressed to 4-bit, and small enough to fine-tune
on a laptop GPU. Qwen3.5-2B is the likely challenger, trained on the same data. Whichever scores better
is the one to ship.

## Why code writes the questions

A model this small gets some of its own questions wrong. Templates avoid that by choosing the answer
first and checking it a second way. The model's job is to explain, which it is better suited to.

Templates can't write good reading passages, so those need a different route: a stronger model writes
an item, and other models must each solve it without seeing the answer. That script exists
(`question-generator/satgen/rw_llm.py`), but its output is not in the dataset yet.

## Why thinking mode is off

Qwen3 can write hidden reasoning before it answers. SAT Coach is trained with that turned off, so the
reasoning goes in the visible answer, where the student can learn from it. Replies are also shorter.

**This choice is under review.** Untrained Qwen3-1.7B scored 99 of 100 with thinking on, against 91 with it off
(see the [results](../README.md#which-model-to-train-next)). A full run comes next.

This has to match everywhere. The first evaluation scored 0% because the test ran with thinking on: the
model put its whole reply in the hidden part, and the answer came back empty. Turning it off fixed the
test. The website must do the same, and must use the same system prompt as training
(`SYSTEM_PROMPT` in `question-generator/satgen/formats.py`).

## Running in the browser (planned)

- **Runtime:** Transformers.js on WebGPU, with a 4-bit ONNX export of the model. WebLLM is the fallback.
- **Offline:** the browser keeps the site and model files after the first download.
- **Practice questions:** the templates get ported to JavaScript, so new questions stay checked by code.
- **Student data:** progress and missed questions are stored on the device.

## Open questions

- How well does it run on low-end laptops, and what should a student without WebGPU see?
- How much accuracy does the model lose when compressed from 8-bit (tested) to 4-bit (planned)?
