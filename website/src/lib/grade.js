// Marks an answer right or wrong.
const LETTERS = 'ABCD';

// Reads "3/4", "0.75", ".75" or "-2" as an exact fraction. Decimals would introduce rounding.
export function parseNumber(text) {
  const s = text.trim().replace(/[$,%\s]/g, '').replace('−', '-');
  const fraction = s.match(/^(-?)(\d+)\/(\d+)$/);
  if (fraction) {
    const bottom = Number(fraction[3]);
    if (!bottom) return null;
    return { top: Number(fraction[1] + fraction[2]), bottom };
  }
  const decimal = s.match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (!decimal || !(decimal[2] || decimal[3])) return null;
  const places = decimal[3]?.length ?? 0;
  return { top: Number(`${decimal[1]}${decimal[2]}${decimal[3] ?? ''}`), bottom: 10 ** places };
}

export function isGradable(question, response) {
  return question.format === 'mcq' ? response?.length === 1 && LETTERS.includes(response) : parseNumber(response ?? '') !== null;
}

export function isCorrect(question, response) {
  if (question.format === 'mcq') return response === question.answer;
  // `accepted` holds the exact value plus the rounded decimals the real test allows for it.
  // Anything equal to the exact value also counts, such as 6/8 for 3/4. A rounded entry has to
  // match one on the list as written, so 0.66 is not taken for 2/3.
  const given = parseNumber(response);
  if (!given) return false;
  return question.accepted.some((entry) => {
    const right = parseNumber(entry);
    return given.top * right.bottom === right.top * given.bottom;
  });
}

export const letterOf = (index) => LETTERS[index];
export const choiceText = (question, letter) => question.choices[LETTERS.indexOf(letter)];
