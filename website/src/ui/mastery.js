// Mastery of each area and skill, as bars that fill up with practice.
import { h } from '../lib/dom.js';
import { DOMAINS, MATH, RW } from '../lib/domains.js';
import { averageTime, groupBy, mastery, plural } from '../lib/stats.js';
import { state } from '../lib/store.js';
import { availableDomains, startPractice } from '../pages/start.js';

const SEGMENTS = 10;
const SKILL_WINDOW = 10;

export const masteryBars = () => h('div.mastery', [RW, MATH].map(section));

function segments({ right, size }) {
  const filled = Math.round((right / size) * SEGMENTS);
  return h('span.segments', { 'aria-hidden': 'true' }, Array.from({ length: SEGMENTS }, (_, i) => h('span', { class: i < filled ? 'on' : null })));
}

function section(name) {
  const byDomain = groupBy(state.attempts, 'domain');
  const available = availableDomains();
  return h('section', h('h3', name), DOMAINS.filter((d) => d.section === name).map((d) => {
    if (!available.has(d.name)) return h('div.area.empty', h('h4', d.name), h('p.quiet', 'No questions here yet.'));
    const own = byDomain.get(d.name) ?? [];
    const score = mastery(own);
    const skills = [...new Set(state.bank.filter((q) => q.domain === d.name).map((q) => q.skill))].sort();
    const bySkill = groupBy(own, 'skill');
    return h('div.area',
      h('div.area-head', h('h4', d.name), h('strong.area-percent', `${score.percent}%`, h('span.sr-only', ' mastery'))),
      segments(score),
      h('div.area-foot',
        h('p.quiet', own.length ? `${plural(own.length, 'question')}, ${averageTime(own)}s each` : 'Not started'),
        h('button.quiet-button', { 'aria-label': `Practice ${d.name}`, onclick: () => startPractice({ title: d.name, filter: { domain: d.name } }) }, 'Practice')),
      h('details', h('summary', plural(skills.length, 'skill')), h('ul.area-skills', skills.map((skill) => {
        const s = mastery(bySkill.get(skill) ?? [], SKILL_WINDOW);
        return h('li', h('span', skill), segments(s), h('span.quiet', `${s.right} of last ${s.size}`));
      }))));
  }));
}
