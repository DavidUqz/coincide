/** Composition root: the only module that knows all the others and connects them. */

import { createAvailability } from './core/availability.js';
import { createEvent } from './core/time.js';
import { createStore } from './state/store.js';
import { mountEventHeader } from './ui/event-header.js';
import { mountSetupForm } from './ui/setup-form.js';

const $ = (selector) => document.querySelector(selector);
const store = createStore({ event: null, participants: [], activeId: null });

mountEventHeader({ homeView: $('#home-view'), eventView: $('#event-view'), store });

mountSetupForm($('#setup-form'), {
  today: () => new Date(),
  onCreate({ input, ownerName }) {
    // createEvent validates again: the core is the last line of defence.
    const event = createEvent(input);
    const owner = { id: crypto.randomUUID(), name: ownerName, slots: createAvailability(event) };
    store.setState(() => ({ event, participants: [owner], activeId: owner.id }));
  },
});
