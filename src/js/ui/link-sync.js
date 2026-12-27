import { fromFragment, toFragment } from '../core/encoding.js';
import { DecodeError } from '../core/errors.js';
import { getDocument } from '../state/selectors.js';
import { describeMerge, linkMessage } from './messages.js';

const DELAY = 500; // ms. Safari allows 100 changes of the address every 30 seconds.

/**
 * Keeps the address bar and the meeting equal, in both directions. That way reloading, going back
 * and copying the address work without any other place where the meeting is stored.
 *
 * @param {{ store: object, actions: object, notify: (message: string) => () => void }} options
 */
export function mountLinkSync({ store, actions, notify }) {
  let timer = null;

  store.subscribe((state, previous) => {
    if (state.event === null || state.participants === previous.participants) return;
    if (previous.event === null && location.hash === '') {
      // A meeting that has just been created gets its own entry, to be able to go back to the form.
      history.pushState(null, '', currentFragment());
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => history.replaceState(null, '', currentFragment()), DELAY);
  });

  // It only happens when the person goes back or forward, or writes another address.
  window.addEventListener('hashchange', () => {
    clearTimeout(timer);
    read();
  });
  read();

  function currentFragment() {
    return toFragment(getDocument(store.getState()));
  }

  function read() {
    const isOpen = store.getState().event !== null;
    if (location.hash === '') {
      if (isOpen) actions.closeMeeting();
      return;
    }

    let meeting;
    try {
      meeting = fromFragment(location.hash);
    } catch (error) {
      if (!(error instanceof DecodeError)) throw error;
      notify(linkMessage(error.code));
      // The meeting that was open is still there, so the address has to say it.
      if (isOpen) history.replaceState(null, '', currentFragment());
      return;
    }
    if (meeting === null) return;

    if (isOpen) {
      const result = actions.mergeMeeting(meeting);
      if (result.status !== 'other-meeting') {
        history.replaceState(null, '', currentFragment());
        notify(describeMerge(result));
        return;
      }
    }
    actions.openMeeting(meeting);
    guideVisitor();
  }

  /** Whoever opens a link sees the calendar of the group. This says how to take part. */
  function guideVisitor() {
    const dismiss = notify(
      'Elige tu nombre para marcar tus horas. Si no estás en la lista, agrégate.',
    );
    const unsubscribe = store.subscribe(({ view }) => {
      if (view === 'group') return;
      dismiss();
      unsubscribe();
    });
  }
}
