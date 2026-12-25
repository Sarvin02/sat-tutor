# Training guide

How to repeat the v2 fine-tune and score it. It was run on a laptop RTX 3060.

## 1. Get the data

`question-generator/data/` already has it:

- `train.jsonl`: the 10,487 chats the model learns from.
- `val.jsonl`: 556 chats used only to watch for overfitting during training.
- `questions_test.jsonl`: the final exam. Never train on it.

## 2. Train in Unsloth Studio

1. Pick the model `unsloth/Qwen3-1.7B-unsloth-bnb-4bit` with QLoRA (4-bit).
2. Upload `train.jsonl` as the dataset and `val.jsonl` as the eval file.
3. Load [`training/sat-coach-qwen3-1.7b.yaml`](../training/sat-coach-qwen3-1.7b.yaml) **last**, because picking a model resets the settings.
4. Check that it says 1 epoch, then start.

Watch both loss curves. If eval loss rises while training loss keeps falling, the model is memorizing.
The v2 run took 648 steps, with training loss ending at 0.046 and eval loss around 0.04.
Low loss did not mean better answers, which is why step 4 matters.

## 3. Export

Export as a Q8_0 GGUF and register it in Ollama as `sat-coach`. Pull the untrained model to compare:

```bash
ollama pull qwen3:1.7b-q8_0
```

## 4. Score both models

From `question-generator/`:

```bash
python eval.py --endpoint http://localhost:11434/v1@qwen3:1.7b-q8_0 --out results/base.json
python eval.py --endpoint http://localhost:11434/v1@sat-coach --out results/tuned.json
python eval.py --compare results/base.json results/tuned.json
```

Each run took a little over 20 minutes. Close Unsloth first so the model gets the whole GPU.

`eval.py` prints two scores. **Right value** counts a correct answer however it was written, so it measures
solving. **Strict** also needs the answer on the `Answer:` line, so it measures solving and format together.
Compare models on right value first. The last lines of `--compare` say whether a difference could be luck.

**Then read the wrong answers** in the results file. They show what the training data needs next.

## Choosing a base model

Test the untrained models before spending hours on training. Thinking runs are slow, so use a fixed
sample of the same questions:

```bash
ollama pull qwen3.5:2b-q8_0
python eval.py --endpoint http://localhost:11434/v1@qwen3.5:2b-q8_0 --out results/qwen35-off.json
python eval.py --endpoint http://localhost:11434/v1@qwen3.5:2b-q8_0 --think on --sample 100 --out results/qwen35-on.json
```

"Replies cut off" counts answers that hit the length limit, usually because the model went round in circles.

## What v2 taught us

- Training solutions must write out every small arithmetic step.
- Grammar and transition questions need more variety, and more careful explanations.
- The test set needs many more hand-written questions. Twelve is too few to trust.
- Test untrained models first, with thinking off and on. Qwen3-1.7B gained about 5 points from thinking alone, with no training.
