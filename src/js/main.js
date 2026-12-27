/** Composition root: the only module that knows all the others and connects them. */

import { INITIAL_STATE, createActions } from './state/actions.js';
import { createHistory } from './state/history.js';
import { createStore } from './state/store.js';
import { mountDayNav } from './ui/day-nav.js';
import { mountEventHeader } from './ui/event-header.js';
import { mountGrid } from './ui/grid.js';
import { mountHistoryControls } from './ui/history-controls.js';
import { mountPaintMode } from './ui/paint-mode.js';
import { mountSetupForm } from './ui/setup-form.js';
import { createAnnouncer } from './ui/status.js';

const $ = (selector) => document.querySelector(selector);

const store = createStore(INITIAL_STATE);
const actions = createActions({
  store,
  history: createHistory(),
  newId: () => crypto.randomUUID(),
});
const announce = createAnnouncer($('#status'));

mountEventHeader({ homeView: $('#home-view'), eventView: $('#event-view'), store });
mountDayNav($('#availability'));
mountGrid($('#availability'), { store, actions });
mountPaintMode($('#paint-mode'), { store, actions });
mountHistoryControls($('#availability'), { store, actions, announce });
mountSetupForm($('#setup-form'), {
  today: () => new Date(),
  onCreate: ({ input, ownerName }) => actions.startEvent(input, ownerName),
});
