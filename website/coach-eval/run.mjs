// Tests a model on the coach's jobs, with the site's own cards, prompts and checks.
//
//   node coach-eval/run.mjs --folder ~/models/Qwen3-1.7B-ONNX --out ../results/coach.json
//   node coach-eval/run.mjs --url http://localhost:11434/v1 --model qwen3:1.7b --out ../results/coach.json
//
// --folder runs the browser's own ONNX files on the processor (see README.md for the setup), and
// --url asks any server that speaks the OpenAI format, such as Ollama. --think turns thinking on.
// --only runs some of the parts: notes, mistakes, changes (used while writing the prompts) or fresh (kept aside).
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { askFor, askForChange, CHANGE_PROMPT, COACH_PROMPT, isOneOff, mayBeChange, mistakeNote, NOTES, problemsWith, problemsWithAnswer, readChange } from '../src/lib/coach.js';
import { base, freshMessages, messages, mistakes, questions, skills, students, TODAY } from './students.mjs';

const { values: options } = parseArgs({ options: { folder: { type: 'string' }, dtype: { type: 'string', default: 'q4f16' }, url: { type: 'string' }, model: { type: 'string' }, think: { type: 'boolean', default: false }, only: { type: 'string', default: 'notes,mistakes,changes,fresh' }, out: { type: 'string' } } });
if (!options.out || !(options.folder || (options.url && options.model))) throw new Error('Give --out, and either --folder or both --url and --model.');
const LIMITS = { note: 300, change: 120, thinking: 2048 }; // the same limits as src/ai/coach.js

async function fromFolder() {
  const { AutoModelForCausalLM, AutoTokenizer, env } = await import('@huggingface/transformers');
  const folder = resolve(options.folder);
  env.allowRemoteModels = false;
  env.localModelPath = `${dirname(folder)}/`;
  const tokenizer = await AutoTokenizer.from_pretrained(basename(folder));
  tokenizer.chat_template ??= readFileSync(`${folder}/chat_template.jinja`, 'utf8');
  const model = await AutoModelForCausalLM.from_pretrained(basename(folder), { dtype: options.dtype, device: 'cpu' });
  return async (chat, limit) => {
    const inputs = tokenizer.apply_chat_template(chat, { add_generation_prompt: true, enable_thinking: options.think, return_dict: true });
    const output = await model.generate({ ...inputs, max_new_tokens: limit, do_sample: false });
    const tokens = output.tolist()[0].slice(inputs.input_ids.dims.at(-1));
    return { text: tokenizer.decode(tokens, { skip_special_tokens: true }), cutOff: tokens.length >= limit };
  };
}
const fromServer = () => async (chat, limit) => {
  const response = await fetch(`${options.url}/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: options.model, messages: chat, max_tokens: limit, temperature: 0, reasoning_effort: options.think ? 'medium' : 'none' }),
  });
  if (!response.ok) throw new Error(`The server answered ${response.status}: ${await response.text()}`);
  const [choice] = (await response.json()).choices;
  return { text: choice.message.content ?? '', cutOff: choice.finish_reason === 'length' };
};

const generate = options.folder ? await fromFolder() : fromServer();
async function ask(system, chat, limit) {
  const started = Date.now();
  const { text, cutOff } = await generate([{ role: 'system', content: system }, ...chat], options.think ? LIMITS.thinking : limit);
  return { text: text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim(), cutOff, seconds: (Date.now() - started) / 1000 };
}

const parts = options.only.split(',');
const notes = [];
const followUps = [];
for (const student of parts.includes('notes') ? students : []) {
  for (const [job, write] of Object.entries(NOTES)) {
    const note = write(student);
    if (!note) continue;
    const reply = await ask(COACH_PROMPT, askFor(note), LIMITS.note);
    const problems = problemsWith(reply.text, note, { skills, cutOff: reply.cutOff });
    notes.push({ student: student.name, job, card: note.card, plain: note.plain, reply: reply.text, problems, seconds: reply.seconds });
    if (job !== 'plan') continue;
    const question = questions[followUps.length % questions.length];
    const answer = await ask(COACH_PROMPT, [...askFor(note), { role: 'assistant', content: problems.length ? note.plain : reply.text }, { role: 'user', content: question }], LIMITS.note);
    followUps.push({ student: student.name, question, reply: answer.text, problems: problemsWithAnswer(answer.text, note) });
  }
}

const missed = [];
for (const mistake of parts.includes('mistakes') ? mistakes : []) {
  const note = mistakeNote(mistake);
  const reply = await ask(COACH_PROMPT, askFor(note), LIMITS.note);
  missed.push({ question: mistake.question.id, card: note.card, reply: reply.text, problems: problemsWith(reply.text, note, { cutOff: reply.cutOff }), seconds: reply.seconds });
}

const same = (a, b) => JSON.stringify(Object.entries(a ?? {}).sort()) === JSON.stringify(Object.entries(b ?? {}).sort());
async function tryMessages(tests) {
  const changes = [];
  for (const [message, wanted] of tests) {
    const asked = mayBeChange(message) && !isOneOff(message);
    const reply = asked ? (await ask(CHANGE_PROMPT, askForChange(message), LIMITS.change)).text : '';
    const got = asked ? readChange(reply, message, base, TODAY)?.settings ?? null : null;
    changes.push({ message, wanted, got, reply, right: same(got, wanted) });
  }
  return changes;
}
const changes = parts.includes('changes') ? await tryMessages(messages) : [];
const fresh = parts.includes('fresh') ? await tryMessages(freshMessages) : [];

const count = (rows, test) => `${rows.filter(test).length} of ${rows.length}`;
const summary = {
  model: options.model ?? basename(options.folder), dtype: options.folder ? options.dtype : undefined, thinking: options.think,
  passedChecks: {
    ...Object.fromEntries(Object.keys(NOTES).map((job) => [job, count(notes.filter((n) => n.job === job), (n) => !n.problems.length)])),
    mistake: count(missed, (n) => !n.problems.length),
  },
  changesRight: count(changes, (c) => c.right),
  freshChangesRight: count(fresh, (c) => c.right),
  changesWrong: [...changes, ...fresh].filter((c) => !c.right).map((c) => c.message),
  secondsPerNote: Number((notes.reduce((t, n) => t + n.seconds, 0) / (notes.length || 1)).toFixed(1)),
};
writeFileSync(options.out, `${JSON.stringify({ summary, notes, mistakes: missed, followUps, changes, fresh }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
