// Turns the Python generator's output into the files the website needs:
//   public/bank.json                 every practice question, trimmed
//   src/generated/system-prompt.js   the exact prompt the model is trained with
// Runs before every dev, build and test, so the site can't drift from the generator.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const generator = new URL('../../question-generator/', import.meta.url);
const site = new URL('../', import.meta.url);

// Only the training questions. The test set stays out, so scores measured on it stay honest.
const lines = readFileSync(new URL('data/questions_train.jsonl', generator), 'utf8').trim().split('\n');
const bank = lines.map((line) => {
  const q = JSON.parse(line);
  return {
    id: q.id,
    template: q.template_id,
    section: q.section,
    domain: q.domain,
    skill: q.skill,
    difficulty: q.difficulty,
    format: q.format,
    passage: q.passage,
    stem: q.stem,
    choices: q.choices,
    answer: q.answer,
    accepted: q.accepted_answers,
    steps: q.solution_steps,
    whyWrong: q.distractor_notes,
    hint: q.hint,
  };
});

const seen = new Set();
for (const q of bank) {
  const ok =
    q.id && !seen.has(q.id) && q.stem && q.steps?.length &&
    (q.format === 'mcq' ? q.choices?.length === 4 && 'ABCD'.includes(q.answer) : q.accepted?.length > 0);
  if (!ok) throw new Error(`Bad or duplicate question in the bank: ${q.id}`);
  seen.add(q.id);
}

const python = readFileSync(new URL('satgen/formats.py', generator), 'utf8');
const block = python.match(/SYSTEM_PROMPT = \(\n([\s\S]*?)\n\)/)?.[1];
if (!block) throw new Error('SYSTEM_PROMPT not found in satgen/formats.py');
const prompt = block.split('\n').map((l) => JSON.parse(l.trim())).join('');

mkdirSync(new URL('public/', site), { recursive: true });
mkdirSync(new URL('src/generated/', site), { recursive: true });
writeFileSync(new URL('public/bank.json', site), JSON.stringify(bank));
writeFileSync(
  new URL('src/generated/system-prompt.js', site),
  `// Generated from question-generator/satgen/formats.py. Do not edit.\nexport const SYSTEM_PROMPT = ${JSON.stringify(prompt)};\n`,
);
console.log(`${bank.length} questions -> ${fileURLToPath(new URL('public/bank.json', site))}`);
