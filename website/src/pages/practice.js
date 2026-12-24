// Every SAT area and skill, with recent answers beside each, and a way to start a set.
import { bubbleRow } from '../ui/bubbles.js';
import { add, h } from '../lib/dom.js';
import { DOMAINS, MATH, RW } from '../lib/domains.js';
import { saveSetting, state } from '../lib/store.js';
import { groupBy } from '../lib/stats.js';
import { startPractice } from './start.js';

const options = { count: 10, difficulty: 'auto' }; // remembered until the page is reloaded

function picker(name, label, key, choices) {
  return h('label.select', label, h('select', {
    name, onchange: (e) => (options[key] = key === 'count' ? Number(e.target.value) : e.target.value),
  }, choices.map(([value, text]) => h('option', { value: String(value), selected: options[key] === value }, text))));
}

export function practicePage(main) {
  const skillsByDomain = groupBy(state.bank, 'domain');
  const attemptsBySkill = groupBy(state.attempts, 'skill');
  const start = (title, filter) => startPractice({ title, filter, ...options });
  const { session } = state.settings;

  add(main,
    h('h1', 'Practice'),
    session && h('div.notice', h('p', `You have a set in progress: ${session.title}, question ${Math.min(session.index + 1, session.questions.length)} of ${session.questions.length}.`),
      h('div.actions', h('a.button.primary', { href: '#/session' }, 'Continue set'),
        h('button', { onclick: async () => { await saveSetting('session', null); dispatchEvent(new Event('sat:refresh')); } }, 'Discard it'))),
    h('div.toolbar',
      picker('count', 'Questions', 'count', [5, 10, 20].map((n) => [n, String(n)])),
      picker('difficulty', 'Difficulty', 'difficulty', [['auto', 'Match my level'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]),
      h('button.primary', { onclick: () => start('Mixed set', {}) }, 'Start a mixed set')),
  );

  for (const section of [MATH, RW]) {
    add(main, h('section.skill-section',
      h('div.section-head', h('h2', section), h('button', { onclick: () => start(section, { section }) }, `Mix all ${section === MATH ? 'math' : 'reading and writing'}`)),
      DOMAINS.filter((d) => d.section === section).map((domain) => {
        const questions = skillsByDomain.get(domain.name);
        if (!questions) {
          return h('div.domain', h('div.domain-head', h('h3', domain.name)),
            h('p.quiet', 'No questions here yet. The free College Board question bank covers this area.'));
        }
        const skills = [...new Set(questions.map((q) => q.skill))].sort();
        return h('div.domain',
          h('div.domain-head', h('h3', domain.name), skills.length > 1 && h('button.quiet-button', { onclick: () => start(domain.name, { domain: domain.name }) }, 'Mix this area')),
          h('ul.skills', skills.map((skill) => h('li',
            h('span.skill-name', skill),
            bubbleRow(attemptsBySkill.get(skill) ?? []),
            h('button', { 'aria-label': `Practice ${skill}`, onclick: () => start(skill, { skill }) }, 'Practice')))));
      }),
    ));
  }
}
