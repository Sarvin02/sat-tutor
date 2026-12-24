# Contributing

The project is early, so the most useful help is better questions and catching mistakes.

## Report a wrong question

Open an issue with the question's `id` or text, what is wrong, and the correct answer.

## Add or fix a template

1. Follow "Adding a template" in the [generator README](question-generator/README.md).
2. Write out every arithmetic step in the solution. Skipped steps hurt the last fine-tune.
3. Run `python tests/selftest.py` from `question-generator/`. It must end with "All good."

## Rules for content

- **Original questions only.** Don't copy from College Board material or prep books.
- **Never train on the test set** (`questions_test.jsonl`).
- **Report results honestly.** Include the base model's score and say how answers were counted.
