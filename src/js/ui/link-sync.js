import { toFragment } from '../core/encoding.js';
import { draftKeyOf } from '../services/drafts.js';
import { getDocument } from '../state/selectors.js';
import { resolveAddress } from './address.js';
import { describeMerge, linkMessage } from './messages.js';

const DELAY = 500; // ms. Safari allows 100 changes of the address every 30 seconds.

/**
 * Keeps the meeting equal in the page, in the address bar and in the device.
 *
 * @param {{
 *   store: object,
 *   actions: object,
 *   drafts: ReturnType<typeof import('../services/drafts.js').createDraftStore>,
 *   notify: (message: string) => void,
 * }} options
 */
export function mountLinkSync({ store, actions, drafts, notify }) {
  let timer = null; // there are changes that have not been written yet
  let hasWarned = false;

  store.subscribe((state, previous) => {
    if (state.event === null) return;
    if (state.participants === previous.participants && state.selfId === previous.selfId) return;
    clearTimeout(timer);
    // A meeting that has just been created is safe from the first moment.
    if (previous.event === null && location.hash === '') write();
    else timer = setTimeout(write, DELAY);
  });

  // The page may never come back from the background, above all on a phone. This is the last
  // moment when the browser guarantees that the code runs.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && timer !== null) write();
  });

  // It only happens when the person goes back or forward, or writes another address. The address
  // is already the new one, so what was pending can only go to the device.
  window.addEventListener('hashchange', () => {
    if (timer !== null) saveDraft();
    read();
  });

  // Another tab of this browser has changed the same meeting, maybe with the link of somebody else.
  window.addEventListener('storage', ({ key }) => {
    const meetingKey = draftKeyOf(key);
    if (meetingKey === null || meetingKey !== store.getState().key) return;
    const draft = drafts.load(meetingKey);
    if (draft !== null) actions.mergeMeeting(draft.meeting);
  });

  read();

  function write() {
    const fragment = toFragment(getDocument(store.getState()));
    // A new meeting gets its own entry in the history, to be able to go back to the form.
    if (location.hash === '') history.pushState(null, '', fragment);
    else history.replaceState(null, '', fragment);
    saveDraft();
  }

  function saveDraft() {
    clearTimeout(timer);
    timer = null;
    const state = store.getState();
    if (drafts.save(getDocument(state), state.selfId) || hasWarned) return;
    hasWarned = true;
    notify('Este dispositivo no deja guardar la reunión. Copia el enlace para no perderla.');
  }

  function read() {
    const target = resolveAddress(location.hash, drafts.load);
    const current = store.getState();
    const isOpen = current.event !== null;

    if (target.type === 'home') {
      if (isOpen) actions.closeMeeting();
      return;
    }
    if (target.type === 'broken') {
      notify(linkMessage(target.code));
      if (isOpen) write(); // the meeting is still there, so the address has to say it
      return;
    }

    const { type, link, draft } = target;
    if (type === 'open') {
      actions.openMeeting(link, null);
      return;
    }
    // If it is the meeting on the screen, it goes on with its history.
    if (current.key !== link.key) actions.openMeeting(draft.meeting, draft.selfId);
    if (type === 'conflict') {
      notify(
        'El enlace es de una reunión que ya tienes, pero con otros datos. Se muestra la tuya.',
      );
    } else {
      const result = actions.mergeMeeting(link);
      if (hasNews(result)) notify(describeMerge(result));
    }
    write();
  }
}

function hasNews({ status, added, updated }) {
  return status !== 'merged' || added.length + updated.length > 0;
}
