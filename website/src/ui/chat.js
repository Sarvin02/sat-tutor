// A conversation with the tutor. Used on the Tutor page and beside practice questions.
import { askTutor, onTutorChange, stopReply, tutor } from '../ai/tutor.js';
import { h } from '../lib/dom.js';
import { saveChat } from '../lib/store.js';
import { rich } from '../lib/text.js';
import { modelCard } from './model-card.js';

// Some models write their private reasoning between <think> tags. Students shouldn't see it.
const visible = (text) => text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();

export function messageView(message, name = 'Tutor') {
  const mine = message.role === 'user';
  const el = h(`article.message.${mine ? 'mine' : 'theirs'}`);
  const draw = () => {
    const text = visible(message.content);
    el.replaceChildren(
      h('p.message-from', mine ? 'You' : message.checked ? 'Worked solution, checked by code' : name),
      text ? rich(text) : h('p.thinking', 'Working on it…'),
      message.note ? h('p.message-note', message.note) : '',
    );
  };
  draw();
  return { el, draw };
}

/**
 * @param chat { id, title, messages } to show and add to
 * @param options.starters suggested first messages
 * @param options.hideStart don't repeat the question when it is already on screen
 */
export function chatView(chat, { starters = [], hideStart = false } = {}) {
  const log = h('div.chat-log', { role: 'log', 'aria-label': 'Conversation' });
  const card = modelCard();
  const input = h('textarea', { rows: 2, placeholder: 'Ask about a question or a rule', 'aria-label': 'Message to the tutor' });
  const send = h('button.primary', { type: 'submit' }, 'Send');
  const stop = h('button', { type: 'button', onclick: stopReply }, 'Stop');
  const suggestions = h('div.starters', starters.map((s) => h('button', { type: 'button', onclick: () => submit(s) }, s)));
  const form = h('form.chat-form', { onsubmit: (e) => (e.preventDefault(), submit(input.value)) }, input, send, stop);
  const caution = h('p.caution', 'The tutor is a small AI model and gets some things wrong. Check its math before you rely on it.');
  const el = h('div.chat', log, card.el, suggestions, form, caution);

  for (const m of hideStart ? chat.messages.slice(2) : chat.messages) log.append(messageView(m).el);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      submit(input.value);
    }
  });

  const drawControls = () => {
    const usable = ['saved', 'loading', 'ready'].includes(tutor.phase);
    card.el.hidden = tutor.phase === 'ready' || (tutor.phase === 'saved' && !tutor.error);
    form.hidden = caution.hidden = !usable;
    suggestions.hidden = !usable || tutor.busy || chat.messages.length > (hideStart ? 2 : 0);
    send.hidden = tutor.busy;
    stop.hidden = !tutor.busy;
  };
  const unsubscribe = onTutorChange(drawControls);
  drawControls();

  async function submit(raw) {
    const text = raw.trim();
    if (!text || tutor.busy) return;
    input.value = '';
    const question = { role: 'user', content: text };
    const reply = { role: 'assistant', content: '' };
    if (!chat.messages.length) chat.title = text.replace(/\s+/g, ' ').slice(0, 60);
    chat.messages.push(question);
    const history = [...chat.messages];
    const view = messageView(reply);
    log.append(messageView(question).el, view.el);
    view.el.scrollIntoView({ block: 'nearest' });

    let queued = false;
    const redraw = () => {
      queued = false;
      view.draw();
    };
    try {
      const { cutOff } = await askTutor(history, (bit) => {
        reply.content += bit;
        if (!queued) queued = requestAnimationFrame(redraw);
      });
      if (cutOff) reply.note = 'The tutor hit its length limit. Ask it to continue.';
      else if (!visible(reply.content)) reply.note = 'Stopped before it wrote anything.';
    } catch (error) {
      reply.note = `The tutor stopped: ${error.message}`;
    }
    view.draw();
    // An empty reply would confuse the model next time, so drop the pair and give the words back.
    if (visible(reply.content)) chat.messages.push({ ...reply, content: visible(reply.content) });
    else {
      chat.messages.pop();
      if (!input.value) input.value = text;
    }
    if (chat.messages.length) {
      chat.updated = Date.now();
      await saveChat(chat);
    }
    el.dispatchEvent(new CustomEvent('chat-saved', { bubbles: true }));
  }

  return { el, stop: () => (unsubscribe(), card.stop()), focus: () => input.focus() };
}
