# Design choices

What is built, what is planned, and why. The [project log](LOG.md) has the same story in date order.

## Why a small model

The model has to download once and run on an ordinary student computer. That rules out large models.
The current choice is **Qwen3-1.7B**: about 1 GB when compressed to 4-bit, and small enough to fine-tune
on a laptop GPU. It was tested against Qwen3.5-2B, and with thinking on it scored highest, so v3 will start from it.

## Why code writes the questions

A model this small gets some of its own questions wrong. Templates avoid that by choosing the answer
first and checking it a second way. The model's job is to explain, which it is better suited to.

Templates can't write good reading passages, so those need a different route: a stronger model writes
an item, and other models must each solve it without seeing the answer. That script exists
(`question-generator/satgen/rw_llm.py`), but its output is not in the dataset yet.

## Thinking mode: off in v2, on for v3

Qwen3 can write hidden reasoning before it answers. SAT Coach v2 was trained with that turned off, so the
reasoning goes in the visible answer, where the student can learn from it. Replies are also shorter.

**v3 will keep thinking on.** Untrained Qwen3-1.7B scored 95.9% with thinking on, against 91.0% with it
off (see the [results](../README.md#which-model-to-train-next)).

The setting has to match everywhere. The first evaluation scored 0% because the test ran with thinking on: the
model put its whole reply in the hidden part, and the answer came back empty. Turning it off fixed the
test. The website currently runs with thinking off, and it uses the same system prompt as training
(`SYSTEM_PROMPT` in `question-generator/satgen/formats.py`).

## Running in the browser

- **Runtime:** Transformers.js on WebGPU, with a 4-bit ONNX copy of the model.
- **Offline:** the browser keeps the site and model files after the first download.
- **Memory:** WebAssembly stops at 4 GB, so the model's weights are handed over separately from its outline (`website/src/ai/split-weights.js`).
- **Practice questions:** the site ships with the generator's 5,700 checked training questions.
- **Student data:** progress and missed questions are stored on the device.

## Open questions

- How well does it run on low-end laptops? Without WebGPU, a student gets everything except the tutor chat.
- How much accuracy does the model lose when compressed from 8-bit (tested) to 4-bit (used on the website)?
