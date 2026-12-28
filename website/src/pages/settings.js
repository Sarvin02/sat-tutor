// Tutor model, appearance, backups and deletion.
import { chooseModel, onTutorChange, removeModel, tutor } from '../ai/tutor.js';
import { modelCard, size } from '../ui/model-card.js';
import { dayKey } from '../lib/dates.js';
import { add, download, h } from '../lib/dom.js';
import { eraseEverything, exportBackup, readBackup, restoreBackup, saveSetting, state } from '../lib/store.js';
import { VERSION } from '../lib/version.js';
import { applyTheme } from '../lib/theme.js';

/** A button that asks once more before doing something that can't be undone. */
function confirmButton(label, sure, action) {
  let armed = false;
  const button = h('button.danger', {
    onclick: async () => {
      if (!armed) {
        armed = true;
        button.textContent = sure;
        setTimeout(() => ((armed = false), (button.textContent = label)), 5000);
        return;
      }
      await action();
    },
  }, label);
  return button;
}

export function settingsPage(main) {
  const card = modelCard();
  const choice = h('fieldset.model-choice');
  const after = h('div.actions');
  const draw = () => {
    const locked = tutor.busy || ['downloading', 'loading'].includes(tutor.phase);
    choice.replaceChildren(h('legend', 'Model'), ...tutor.models.map((m) => h('label',
      h('input', { type: 'radio', name: 'model', checked: m.id === tutor.model?.id, disabled: locked, onchange: () => chooseModel(m) }),
      h('span', h('strong', `${m.name}, ${size(m.bytes)}`), h('span.quiet', m.about)))));
    choice.hidden = tutor.models.length < 2;
    after.replaceChildren(...(['saved', 'ready', 'paused'].includes(tutor.phase) && !locked
      ? [confirmButton('Delete the downloaded model', 'Tap again to delete it', removeModel)] : []));
  };
  draw();
  let key = '';
  const stop = onTutorChange(() => {
    const now = `${tutor.phase}${tutor.busy}${tutor.model?.id}`;
    if (now !== key) draw(); // skip the many progress updates
    key = now;
  });

  const message = h('p', { role: 'status' });
  const file = h('input.sr-only', {
    type: 'file', accept: '.json,application/json', id: 'backup-file',
    onchange: async () => {
      const [chosen] = file.files;
      file.value = '';
      if (!chosen) return;
      try {
        const data = readBackup(await chosen.text());
        restoreSlot.replaceChildren(
          h('p', `This backup was saved with answers: ${data.attempts.length}, missed questions: ${data.reviews.length}, chats: ${data.chats.length}. Restoring it replaces what’s on this device now.`),
          h('div.actions',
            h('button.primary', { onclick: async () => {
              await restoreBackup(data);
              applyTheme();
              restoreSlot.replaceChildren();
              message.textContent = 'Backup restored.';
            } }, 'Replace with backup'),
            h('button', { onclick: () => restoreSlot.replaceChildren() }, 'Cancel')));
        message.textContent = '';
      } catch (error) {
        restoreSlot.replaceChildren();
        message.textContent = error.message;
      }
    },
  });
  const restoreSlot = h('div');

  add(main,
    h('h1', 'Settings'),
    h('section',
      h('h2', 'Tutor'), card.el, choice, after,
      tutor.model?.stock !== false && h('p.quiet', 'These are public Qwen3 models. SAT Coach’s own model is still being trained and will show up here once it beats them.')),
    h('section',
      h('h2', 'Appearance'),
      h('label.select', 'Theme', h('select', { onchange: async (e) => { await saveSetting('theme', e.target.value); applyTheme(); } },
        [['auto', 'Match this device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => h('option', { value: v, selected: state.settings.theme === v }, t))))),
    h('section',
      h('h2', 'Your data'),
      h('p', 'Answers, missed questions and chats are saved only in this browser. Clearing your browsing data deletes them, so save a backup now and then, or use one to move to another computer.'),
      h('div.actions',
        h('button', { onclick: () => download(`sat-coach-backup-${dayKey()}.json`, exportBackup()) }, 'Save a backup'),
        h('label.button', { for: 'backup-file' }, file, 'Restore a backup'),
        confirmButton('Delete all my data', 'Tap again to delete everything', async () => {
          await eraseEverything();
          applyTheme();
          message.textContent = 'Your answers, missed questions and chats are deleted.';
        })),
      restoreSlot, message),
    h('section',
      h('h2', 'About'),
      h('p', 'SAT Coach is a free, open-source student project. ', h('a', { href: 'https://github.com/Sarvin02/sat-tutor' }, 'See the code on GitHub'), '.'),
      h('p.quiet', `Version ${VERSION}`),
      h('p.quiet', 'SAT is a trademark of the College Board, which is not affiliated with and does not endorse this project.')),
  );
  return () => (stop(), card.stop());
}
