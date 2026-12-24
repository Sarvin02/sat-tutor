// Free-form chat with the tutor, plus saved conversations.
import { chatView } from '../ui/chat.js';
import { add, h } from '../lib/dom.js';
import { deleteChat, state } from '../lib/store.js';
import { tutor } from '../ai/tutor.js';

const STARTERS = [
  'If 3x + 7 = 25, what is the value of x?',
  'When do I use a semicolon instead of a comma?',
  'How do I find the vertex of a parabola?',
];

export function tutorPage(main, [id]) {
  const chat = state.chats.get(id) ?? { id: crypto.randomUUID(), title: 'New chat', messages: [], updated: Date.now() };
  const view = chatView(chat, { starters: STARTERS });
  const list = h('ul.chat-list');
  const drawList = () => {
    const chats = [...state.chats.values()].sort((a, b) => b.updated - a.updated);
    list.replaceChildren(...chats.map((c) => h('li',
      h('a', { href: `#/tutor/${c.id}`, 'aria-current': c.id === chat.id && 'page' }, c.title),
      h('button.quiet-button', {
        'aria-label': `Delete chat: ${c.title}`,
        onclick: async () => {
          if (tutor.busy) return;
          await deleteChat(c.id);
          if (c.id === chat.id) newChat();
          else drawList();
        },
      }, 'Delete'))));
    side.hidden = !chats.length;
  };
  const newChat = () => {
    if (location.hash === '#/tutor') dispatchEvent(new Event('sat:refresh'));
    else location.hash = '#/tutor';
  };
  const side = h('aside.chats', { 'aria-label': 'Saved chats' }, h('button', { onclick: newChat }, 'New chat'), list);
  drawList();
  main.addEventListener('chat-saved', drawList);
  add(main, h('h1', 'Tutor'), !chat.messages.length && h('p.lead', 'Paste a question you’re stuck on, or ask how a rule works.'), h('div.tutor-body', view.el, side));
  return () => {
    main.removeEventListener('chat-saved', drawList);
    view.stop();
  };
}
