// The coach on screen. There is always a note: the rules-only one first, then the model's own once
// it has been written and checked.
import { answer, findChange, noteFor, savedNote, writeMistake, writeNote } from '../ai/coach.js';
import { loadModel, onTutorChange, tutor } from '../ai/tutor.js';
import { asksForScore, isOneOff, mayBeChange, mistakeNote, NO_SCORES } from '../lib/coach.js';
import { fill, h } from '../lib/dom.js';
import { saveSetting } from '../lib/store.js';
import { rich } from '../lib/text.js';
import { messageView } from './chat.js';

const TITLES = { plan: 'Your coach on this plan', misses: 'The pattern in your misses', today: 'Your coach' };
const STARTERS = ['Why is that first?', 'What should I do if I miss a day?', 'I’m busy on Tuesdays'];
const ONE_DAY = 'That sounds like one day, so your weekly plan stays as it is. Missing a day doesn’t undo your progress. Just pick up with the next one.';

const broken = new Set(); // cards that led to an error, so they aren't tried again until a reload
let writing = null; // the card, or the missed answer, being written about
const talk = []; // the conversation on the Plan page, kept until a reload

/** Shows the note for a job, and asks the model for its version when it is running. */
function noteView(job) {
  const note = noteFor(job);
  if (!note) return null;
  const saved = savedNote(note);
  if (!saved && tutor.phase === 'ready' && !tutor.busy && !writing && !broken.has(note.card)) {
    writing = note.card;
    // Wait a moment, because this runs while the page is still being drawn.
    setTimeout(() => writeNote(note).catch(() => broken.add(note.card)).finally(() => {
      writing = null;
      dispatchEvent(new Event('sat:coach'));
    }));
  }
  const by = writing === note.card ? 'The AI coach is writing its own version…'
    : saved?.text ? 'Written by the AI coach from your results. Numbers and order checked by code.'
      : 'Worked out from your results by code.';
  return { note, shown: saved?.text ?? note.plain, body: [h('div.coach-note', rich(saved?.text ?? note.plain)), h('p.coach-by', { role: 'status' }, by)] };
}

/** What stands between the student and the AI coach, if anything. */
function starter() {
  if (tutor.phase === 'saved') return h('button.quiet-button', { onclick: () => loadModel().catch(() => {}) }, 'Start the AI coach');
  if (tutor.phase === 'loading') return h('p.quiet', { role: 'status' }, 'Starting the AI coach. This can take a minute the first time.');
  if (tutor.phase === 'none' || tutor.phase === 'paused') return h('p.quiet', h('a', { href: '#/settings' }, 'Download the AI coach'), ' to ask it questions. It’s the same model as the tutor.');
  return null;
}

/** Redraws `el` whenever the model or a note changes, until it leaves the page. */
function keepFresh(el, draw) {
  const update = () => {
    if (el.isConnected) return draw();
    off();
    removeEventListener('sat:coach', update);
  };
  const off = onTutorChange(update);
  addEventListener('sat:coach', update);
}

/** The small version for the Today page. */
export function coachBrief() {
  const el = h('div.coach');
  const draw = () => {
    const view = noteView('today');
    fill(el, h('h2', TITLES.today), view.body, starter() ?? h('p', h('a', { href: '#/plan' }, 'Ask about your plan')));
  };
  draw();
  keepFresh(el, draw);
  return el;
}

/**
 * The coach's note under a missed question. It adds to the checked solution and never replaces it,
 * so when there is no model, or its note fails a check, nothing is shown. `record` is the saved
 * answer, which keeps the note.
 */
export function coachMistake(question, record, save) {
  if (!mistakeNote({ question, response: record.response })) return null;
  const el = h('div.coach-mistake', { role: 'status' });
  const draw = () => {
    if (record.coach === undefined && !writing && tutor.phase === 'ready' && !tutor.busy) {
      writing = record;
      setTimeout(() => writeMistake(question, record.response).catch(() => null).then((text) => {
        record.coach = text;
        writing = null;
        save();
        dispatchEvent(new Event('sat:coach'));
      }));
    }
    const start = record.coach === undefined && starter();
    el.hidden = !record.coach && writing !== record && !start;
    fill(el, record.coach
      ? [h('strong', 'Your coach'), rich(record.coach), h('p.coach-by', 'Written by the AI coach. The solution below was checked by code, so trust that if they differ.')]
      : writing === record ? h('p.coach-by', 'Your coach is looking at your answer…') : start);
  };
  draw();
  keepFresh(el, draw);
  return el;
}

/** The full version. Returns { el, draw }. With `chat`, students can ask questions and change the plan. */
export function coachPanel(job, { chat = false } = {}) {
  const top = h('div.coach');
  const log = h('div.chat-log', { role: 'log', 'aria-label': 'Conversation with your coach' });
  const input = h('input', { type: 'text', maxlength: '300', placeholder: 'Ask why, or say what changed in your week', 'aria-label': 'Message to your coach' });
  const send = h('button.primary', { type: 'submit' }, 'Send');
  const starters = h('div.starters', STARTERS.map((s) => h('button.chip', { type: 'button', onclick: () => submit(s) }, s)));
  const form = h('form.coach-form', { onsubmit: (e) => (e.preventDefault(), submit(input.value)) }, input, send);
  const el = h('section.coach-panel', { 'aria-label': TITLES[job] }, top, chat && [log, starters, form]);
  let view;

  const draw = () => {
    view = noteView(job);
    el.hidden = !view;
    if (!view) return;
    fill(top, h('h2', TITLES[job]), view.body, starter());
    if (!chat) return;
    form.hidden = tutor.phase !== 'ready';
    starters.hidden = form.hidden || talk.length > 0;
    send.disabled = tutor.busy;
  };
  const drawLog = () => fill(log, talk.map((m) => {
    const { el: message } = messageView(m, 'Coach');
    if (m.change && !m.settled) {
      message.append(h('div.actions',
        h('button.primary', { type: 'button', onclick: () => settle(m, true) }, 'Change my plan'),
        h('button', { type: 'button', onclick: () => settle(m, false) }, 'Leave it')));
    }
    return message;
  }));
  const toLatest = () => { log.scrollTop = log.scrollHeight; };

  async function settle(message, yes) {
    if (message.settled) return;
    message.settled = true;
    if (yes) {
      for (const [key, value] of Object.entries({ ...message.change.settings, planReady: true })) await saveSetting(key, value);
    }
    talk.push({ role: 'assistant', content: yes ? 'Done. Your plan below is up to date.' : 'OK, your plan stays the same.' });
    // The whole page shows the plan, so all of it is drawn again.
    if (yes) dispatchEvent(new Event('sat:refresh'));
    else {
      drawLog();
      toLatest();
    }
  }

  async function submit(raw) {
    const text = raw.trim();
    if (!text || tutor.busy) return;
    input.value = '';
    const reply = { role: 'assistant', content: '' };
    talk.push({ role: 'user', content: text }, reply);
    drawLog();
    toLatest();
    starters.hidden = true;
    try {
      if (asksForScore(text)) reply.content = NO_SCORES;
      else if (mayBeChange(text) && isOneOff(text)) reply.content = ONE_DAY;
      else {
        reply.change = mayBeChange(text) ? await findChange(text) : null;
        reply.content = reply.change
          ? `I read that as: ${reply.change.says}. Should I change your plan?`
          : await answer(view.note, view.shown, talk.slice(0, -1).map(({ role, content }) => ({ role, content })));
      }
    } catch (error) {
      reply.content = `The coach stopped: ${error.message}`;
    }
    // The student may have left the page and come back, so tell whichever panel is showing.
    dispatchEvent(new Event('sat:coach'));
  }

  draw();
  if (chat) {
    drawLog();
    setTimeout(toLatest); // once it is on the page and has a height
  }
  keepFresh(el, () => {
    draw();
    if (!chat) return;
    drawLog();
    toLatest();
  });
  return { el, draw };
}
