// The text the model reads. The wording matches the training data
// (question-generator/satgen/formats.py), because a small model is most reliable on
// messages that look like the ones it was trained on.
import { SYSTEM_PROMPT } from '../generated/system-prompt.js';
import { choiceText } from './grade.js';

export { SYSTEM_PROMPT };

export function renderQuestion(q) {
  const parts = [q.passage, q.stem].filter(Boolean);
  if (q.format === 'mcq') parts.push(q.choices.map((c, i) => `${'ABCD'[i]}) ${c}`).join('\n'));
  else parts.push('(Student-produced response: enter a number.)');
  return parts.join('\n\n');
}

/** The checked solution written the way the tutor would say it. */
export function checkedExplanation(q, response, correct) {
  const lines = [];
  const missedChoice = q.format === 'mcq' && !correct;
  if (missedChoice) {
    lines.push(`You picked ${response}) ${choiceText(q, response)}. ${q.whyWrong?.[response] ?? ''}`.trim(), '', "Here's the right way to approach it:");
  }
  lines.push(...q.steps);
  if (q.format === 'mcq') lines.push(`That matches choice ${q.answer}) ${choiceText(q, q.answer)}.`);
  lines.push('', `Answer: ${q.answer}`);
  return lines.join('\n');
}

/**
 * Starts a chat about a question the student just answered. The first two messages hold the
 * question and its checked solution, so the model's follow-ups build on a correct answer
 * instead of working it out again and maybe getting it wrong.
 */
export function chatAboutQuestion(q, response, correct) {
  const text = renderQuestion(q);
  const ask = correct
    ? `${text}\n\nWalk me through it.`
    : q.format === 'mcq'
      ? `${text}\n\nI picked ${response}. Why is that wrong?`
      : `${text}\n\nMy answer was ${response}. Can you walk me through my mistake?`;
  return {
    id: crypto.randomUUID(),
    title: q.skill,
    questionId: q.id,
    updated: Date.now(),
    messages: [
      { role: 'user', content: ask },
      { role: 'assistant', content: checkedExplanation(q, response, correct), checked: true },
    ],
  };
}
