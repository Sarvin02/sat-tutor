// Chooses which questions to ask.
const RANKS = ['easy', 'medium', 'hard'];

function shuffle(items, random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Harder after recent success in a skill, easier after misses, medium with nothing to go on.
export function suitedDifficulty(attempts, skill) {
  const recent = attempts.filter((a) => a.skill === skill).slice(-6);
  if (recent.length < 3) return 'medium';
  const accuracy = recent.filter((a) => a.correct).length / recent.length;
  return accuracy >= 0.8 ? 'hard' : accuracy < 0.5 ? 'easy' : 'medium';
}

/**
 * @param filter any of { section, domain, skill, template }
 * @param difficulty 'auto', 'easy', 'medium' or 'hard'
 */
export function pickQuestions(bank, { filter = {}, count, difficulty = 'auto', attempts = [], exclude = [], random = Math.random }) {
  const answered = new Set(attempts.map((a) => a.questionId));
  const skipped = new Set(exclude);
  const suited = new Map();

  // The bank holds many questions of each type, so group by type and take one from each in
  // turn. A set of ten then mixes types instead of repeating one.
  const groups = new Map();
  for (const q of bank) {
    if (skipped.has(q.id) || Object.entries(filter).some(([key, value]) => value && q[key] !== value)) continue;
    if (!groups.has(q.template)) groups.set(q.template, []);
    groups.get(q.template).push(q);
  }

  const queues = shuffle([...groups.values()], random).map((questions) => {
    const cost = (q) => {
      if (!suited.has(q.skill)) suited.set(q.skill, suitedDifficulty(attempts, q.skill));
      const wanted = difficulty === 'auto' ? suited.get(q.skill) : difficulty;
      return (answered.has(q.id) ? 10 : 0) + Math.abs(RANKS.indexOf(q.difficulty) - RANKS.indexOf(wanted));
    };
    const usable = difficulty === 'auto' ? questions : questions.filter((q) => q.difficulty === difficulty);
    return shuffle(usable, random).map((q) => [cost(q), q]).sort((a, b) => a[0] - b[0]).map(([, q]) => q);
  });

  const picked = [];
  while (picked.length < count && queues.some((q) => q.length)) {
    for (const queue of queues) if (queue.length && picked.length < count) picked.push(queue.shift());
  }
  return picked;
}

// A first check-up: two questions from each area, one medium and one from either side.
export function pickCheckup(bank, domains, random = Math.random) {
  const picked = domains.flatMap((domain) => {
    const [first] = pickQuestions(bank, { filter: { domain }, count: 1, difficulty: 'medium', random });
    const [second] = pickQuestions(bank, { filter: { domain }, count: 1, difficulty: random() < 0.5 ? 'easy' : 'hard', random });
    return [first, second].filter(Boolean);
  });
  return shuffle(picked, random);
}
