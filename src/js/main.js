/** Composition root: the only module that knows all the others and connects them. */

import { numberToId } from './core/encoding.js';
import { createDraftStore } from './services/drafts.js';
import { createHolidayService } from './services/holidays.js';
import { INITIAL_STATE, createActions } from './state/actions.js';
import { createHistory } from './state/history.js';
import { createStore } from './state/store.js';
import { mountDayNav } from './ui/day-nav.js';
import { mountEventHeader } from './ui/event-header.js';
import { mountGrid } from './ui/grid.js';
import { mountHint } from './ui/hint.js';
import { mountHistoryControls } from './ui/history-controls.js';
import { mountHolidays } from './ui/holidays.js';
import { mountLinkSync } from './ui/link-sync.js';
import { createNotifier } from './ui/notice.js';
import { mountPaintMode } from './ui/paint-mode.js';
import { mountPeople } from './ui/people.js';
import { mountPersonDialog } from './ui/person-dialog.js';
import { mountRecentMeetings } from './ui/recent-meetings.js';
import { mountResults } from './ui/results.js';
import { mountSetupForm } from './ui/setup-form.js';
import { mountShareDialog } from './ui/share-dialog.js';
import { createAnnouncer } from './ui/status.js';
import { mountWhoPanel } from './ui/who-panel.js';

const $ = (selector) => document.querySelector(selector);

const store = createStore(INITIAL_STATE);
const actions = createActions({
  store,
  history: createHistory(),
  // 32 random bits: enough to tell apart the people of a meeting. They are not a secret.
  newId: () => numberToId(crypto.getRandomValues(new Uint32Array(1))[0]),
  now: () => Math.floor(Date.now() / 1000),
});
// If the person blocks the storage, even reading `localStorage` throws. Behind functions, it only
// throws when somebody uses it, and whoever uses it is prepared.
const storage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
  keys: () => Object.keys(localStorage),
};
const drafts = createDraftStore({ storage, now: Date.now });
const { getHolidays } = createHolidayService({
  fetch: (...args) => fetch(...args), // detached from window, fetch() throws "Illegal invocation"
  storage,
  now: Date.now,
});
const announce = createAnnouncer($('#status'));
const notify = createNotifier($('#notices'));

const availability = $('#availability');

mountEventHeader({ homeView: $('#home-view'), eventView: $('#event-view'), store });
const people = mountPeople(availability, { store, actions });
const personDialog = mountPersonDialog(availability, {
  store,
  actions,
  announce,
  onClose: people.focusCurrent,
});
mountWhoPanel($('#who'), {
  store,
  actions,
  addSelf: personDialog.addSelf,
  onChosen: people.focusCurrent,
});
mountHint(availability, { store });
mountDayNav(availability);
mountGrid(availability, { store, actions });
mountPaintMode($('#paint-mode'), { store, actions });
mountHistoryControls(availability, { store, actions, announce });
mountResults($('#results'), { store, actions });
mountHolidays($('#results'), { store, actions, getHolidays });
mountSetupForm($('#setup-form'), {
  today: () => new Date(),
  onCreate: ({ input, ownerName }) => actions.startMeeting(input, ownerName),
});
mountShareDialog($('#event-view'), { store, actions, notify });
mountRecentMeetings($('#recent'), { store, drafts, notify });
// The last one: it opens the meeting of the link, and everybody has to be ready to show it.
mountLinkSync({ store, actions, drafts, notify });

// The fragment of the address belongs to the meeting, so this link cannot use it.
$('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  $('#main').focus();
});
