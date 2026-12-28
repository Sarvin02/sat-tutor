// Answering questions: one at a time, with the explanation right after each answer.
import { bubble } from '../ui/bubbles.js';
import { chatView } from '../ui/chat.js';
import { coachMistake } from '../ui/coach.js';
import { add, fill, h } from '../lib/dom.js';
import { choiceText, isGradable, letterOf } from '../lib/grade.js';
import { pickQuestions } from '../lib/pick.js';
import { chatAboutQuestion } from '../lib/prompts.js';
import { REASONS } from '../lib/review.js';
import { MATH } from '../lib/domains.js';
import { recordAnswer, saveSetting, setReason, state } from '../lib/store.js';
import { inline, rich } from '../lib/text.js';
import { startPractice } from './start.js';

// Seconds per question on the real test: 70 min for 44 math, 64 min for 54 reading and writing.
const PACE = { math: 95, rw: 71 };
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export function sessionPage(main) {
  const session = state.settings.session;
  if (!session) {
    add(main, h('h1', 'No set in progress'), h('p', 'Pick a skill to start one.'), h('a.button.primary', { href: '#/practice' }, 'Choose practice'));
    return;
  }

  let stopChat;
  let onKey;
  let elapsed = 0; // time on this question, not counting time in other tabs
  let lastTick = performance.now();
  const timer = h('span.timer', { role: 'timer', 'aria-label': 'Time on this question' }, '0:00');
  let timing = true;
  const tick = () => {
    const now = performance.now();
    if (timing && !document.hidden) elapsed += Math.min(now - lastTick, 1000);
    lastTick = now;
    timer.textContent = clock(elapsed);
  };
  const interval = setInterval(tick, 250);

  const save = () => saveSetting('session', session);
  const leave = async () => {
    await saveSetting('session', null);
    location.hash = session.kind === 'review' ? '#/review' : '#/practice';
  };

  const finish = async (page) => {
    await saveSetting('session', null);
    location.hash = page;
  };

  function sheet() {
    return h('ol.sheet', { 'aria-label': 'Answers so far' }, session.questions.map((q, i) => {
      const a = session.answers[i];
      const label = `Question ${i + 1}, ${a ? (a.correct ? 'right' : 'missed') : 'not answered'}`;
      return h('li', { 'aria-current': i === session.index && 'step' },
        h('span.sheet-number', { 'aria-hidden': 'true' }, String(i + 1)),
        bubble(a ? a.correct : null, a && q.format === 'mcq' ? a.response : ''),
        h('span.sr-only', label));
    }));
  }

  // Large monitors show short questions in larger type.
  function lengthOf(q) {
    const letters = (q.passage ?? '').length + q.stem.length;
    return letters < 110 ? 'short' : letters < 260 ? 'medium' : 'long';
  }

  function draw() {
    stopChat?.();
    stopChat = null;
    document.removeEventListener('keydown', onKey);
    if (session.index >= session.questions.length) return drawSummary();

    const q = session.questions[session.index];
    let answer = session.answers[session.index];
    let picked = answer?.response ?? '';
    elapsed = answer?.ms ?? 0;
    timing = !answer;
    tick();

    const status = h('div.feedback-slot');
    const chatSlot = h('div.chat-slot');
    const check = h('button.primary', { type: 'submit', disabled: true }, 'Check answer');
    const hint = q.hint && h('button', { type: 'button', onclick: showHint }, 'Show hint');
    const hintSlot = h('div', { role: 'status' });
    const actions = h('div.actions', check, hint);
    const setPicked = (value) => {
      picked = value;
      check.disabled = !isGradable(q, picked);
    };

    const response = q.format === 'mcq' ? choices() : gridIn();
    const form = h('form.answer', { onsubmit: (e) => (e.preventDefault(), submit()) }, response, hintSlot, actions);

    function choices() {
      return h('fieldset.choices', h('legend.sr-only', 'Choices'), q.choices.map((text, i) => {
        const letter = letterOf(i);
        const row = h('div.choice', { 'data-letter': letter });
        const radio = h('input', {
          type: 'radio', name: 'choice', value: letter, id: `choice-${letter}`,
          onchange: () => (row.classList.remove('struck'), setPicked(letter)),
        });
        if (picked === letter) radio.checked = true;
        const strike = h('button.strike', {
          type: 'button', 'aria-label': `Cross out choice ${letter}`, 'aria-pressed': 'false', title: 'Cross out',
          onclick: () => {
            const struck = row.classList.toggle('struck');
            strike.setAttribute('aria-pressed', String(struck));
            if (struck && radio.checked) {
              radio.checked = false;
              setPicked('');
            }
          },
        }, 'Cross out');
        row.append(h('label', { for: radio.id }, radio, h('span.bubble.letter', letter), h('span.choice-text', inline(text))), strike);
        return row;
      }));
    }

    function gridIn() {
      const field = h('input', {
        type: 'text', id: 'grid', autocomplete: 'off', maxlength: '8', value: picked,
        oninput: () => setPicked(field.value), 'aria-describedby': 'grid-help',
      });
      return h('div.grid-in', h('label', { for: 'grid' }, 'Your answer'), field,
        h('p.quiet', { id: 'grid-help' }, 'Enter a number, such as 12, -3, 5/8 or .75.'));
    }

    function showHint() {
      hint.remove();
      hintSlot.append(h('div.hint', h('strong', 'Hint'), rich(q.hint)));
    }

    async function submit() {
      if (answer || !isGradable(q, picked)) return;
      tick();
      timing = false;
      answer = { response: picked.trim(), ms: Math.round(elapsed), correct: false };
      session.answers[session.index] = answer;
      answer.correct = await recordAnswer({ question: q, response: answer.response, ms: answer.ms, mode: session.kind });
      await save();
      main.querySelector('.sheet').replaceWith(sheet());
      reveal(true);
    }

    function next() {
      session.index++;
      save();
      draw();
      main.focus({ preventScroll: true });
      scrollTo(0, 0);
    }

    function another() {
      const [similar] = pickQuestions(state.bank, {
        filter: { template: q.template }, count: 1, difficulty: q.difficulty,
        attempts: state.attempts, exclude: session.questions.map((x) => x.id),
      });
      if (!similar) return;
      session.questions.splice(session.index + 1, 0, similar);
      session.answers.splice(session.index + 1, 0, null);
      next();
    }

    function openChat() {
      const chat = chatAboutQuestion(q, answer.response, answer.correct);
      const starters = answer.correct
        ? ['Explain that another way', 'What mistake do people usually make here?']
        : ['Explain that more simply', 'Which step did I most likely miss?', 'What rule should I remember?'];
      const view = chatView(chat, { starters, hideStart: true });
      chatSlot.replaceChildren(h('h2', 'Ask the tutor'), view.el);
      stopChat = view.stop;
      main.classList.add('with-chat');
      chatSlot.scrollIntoView({ block: 'nearest' });
    }

    function reveal(fresh) {
      hint?.remove();
      check.remove();
      for (const el of form.querySelectorAll('input, .strike')) el.disabled = true;
      for (const row of form.querySelectorAll('.choice')) {
        const letter = row.dataset.letter;
        if (letter === q.answer) row.classList.add('is-right');
        else if (letter === answer.response) row.classList.add('is-missed');
      }
      const others = q.format === 'mcq' ? 'ABCD'.split('').filter((l) => l !== q.answer && l !== answer.response && q.whyWrong?.[l]) : [];
      const entry = state.reviews.get(q.id);
      const result = h('h2', { tabindex: '-1' }, answer.correct ? 'Right' : q.format === 'mcq' ? `The answer is ${q.answer}` : ['The answer is ', q.answer]);
      const more = h('button', { type: 'button', onclick: () => (openChat(), more.remove()) }, 'Ask the tutor');
      const nextButton = h('button.primary', { type: 'button', onclick: next }, session.index + 1 < session.questions.length ? 'Next question' : 'Finish set');
      fill(status,
        h(`section.feedback.${answer.correct ? 'right' : 'missed'}`,
          result,
          !answer.correct && q.format === 'mcq' && h('div.why', h('strong', `Why ${answer.response} is wrong`), rich(q.whyWrong?.[answer.response] ?? `${choiceText(q, answer.response)} doesn’t match the steps below.`)),
          !answer.correct && coachMistake(q, answer, save),
          h('h3', 'Worked solution'),
          h('ol.steps', q.steps.map((s) => h('li', rich(s)))),
          others.length > 0 && h('details', h('summary', 'Why the other choices are wrong'), h('ul', others.map((l) => h('li', h('strong', `${l}. `), inline(q.whyWrong[l]))))),
          !answer.correct && entry && reasonPicker(q.id),
          h('div.actions', nextButton, h('button', { type: 'button', onclick: another }, 'Try a similar one'), more),
        ),
      );
      if (fresh) {
        result.focus({ preventScroll: true });
        status.scrollIntoView({ block: 'nearest' });
      }
    }

    onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('textarea, input[type=text], button, a, summary')) return;
      const index = q.format === 'mcq' && !answer ? 'abcd'.indexOf(e.key.toLowerCase()) : -1;
      if (index >= 0 && e.key.length === 1) form.querySelectorAll('input[type=radio]')[index].click();
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (answer) next();
        else submit();
      }
    };
    document.addEventListener('keydown', onKey);

    main.classList.remove('with-chat');
    fill(main,
      h('div.session-top', h('h1', session.title), timer, h('button.quiet-button', { type: 'button', onclick: leave }, 'End set')),
      sheet(),
      h('div.session-body',
        h('div.question', { 'data-length': lengthOf(q) },
          h('div.question-side',
            h('p.quiet', `${q.skill}, ${q.difficulty}`),
            q.passage && h('div.passage', rich(q.passage)),
            h('div.stem', rich(q.stem))),
          h('div.question-side', form, status)),
        chatSlot),
    );
    if (answer) reveal(false);
  }

  function drawSummary() {
    timing = false;
    main.classList.remove('with-chat');
    const answered = session.answers.map((a, i) => ({ ...a, q: session.questions[i] })).filter((a) => a.response);
    const right = answered.filter((a) => a.correct).length;
    const missed = answered.filter((a) => !a.correct);
    const pace = [['math', 'Math', (a) => a.q.section === MATH], ['rw', 'Reading and Writing', (a) => a.q.section !== MATH]]
      .map(([key, name, fits]) => {
        const own = answered.filter(fits);
        return own.length && h('li', `${name}: ${clock(own.reduce((t, a) => t + a.ms, 0) / own.length)} per question. The real test gives you about ${clock(PACE[key] * 1000)}.`);
      });
    const skills = [...new Set(missed.map((a) => a.q.skill))];
    fill(main,
      h('h1', `${right} of ${answered.length} right`),
      sheet(),
      h('h2', 'Your pace'), h('ul.plain', pace),
      missed.length
        ? [h('h2', 'Practice these next'),
          h('ul.skill-links', skills.map((skill) => h('li', h('span', skill), h('button', { onclick: () => startPractice({ title: skill, filter: { skill }, count: 5 }) }, 'Practice 5')))),
          h('p', `The ${missed.length === 1 ? 'question you missed comes' : `${missed.length} questions you missed come`} back in Review tomorrow.`)]
        : answered.length > 0 && h('p', 'Nothing missed. The next set on these skills will be harder.'),
      session.checkup && h('p', 'Your coach has turned these answers into a plan.'),
      h('div.actions',
        session.checkup && h('button.primary', { onclick: () => finish('#/plan') }, 'See your plan'),
        h('button', { class: session.checkup ? null : 'primary', onclick: () => finish('#/today') }, 'Done')),
    );
  }

  draw();
  return () => {
    clearInterval(interval);
    document.removeEventListener('keydown', onKey);
    stopChat?.();
    if (session.index >= session.questions.length && state.settings.session === session) saveSetting('session', null);
  };
}

export function reasonPicker(questionId) {
  const group = h('div.reasons', { role: 'group', 'aria-label': 'Why did you miss it?' }, h('span', 'Why did you miss it?'));
  for (const reason of REASONS) {
    const button = h('button.chip', { type: 'button', 'aria-pressed': String(state.reviews.get(questionId)?.reason === reason) }, reason);
    button.addEventListener('click', () => {
      const chosen = button.getAttribute('aria-pressed') !== 'true';
      for (const b of group.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button && chosen));
      setReason(questionId, chosen ? reason : null);
    });
    group.append(button);
  }
  return group;
}
