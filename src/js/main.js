/** Composition root: the only module that knows all the others and connects them. */

import { createAvailability, setRange } from './core/availability.js';
import { createEvent } from './core/time.js';
import { getActiveParticipant } from './state/selectors.js';
import { createStore } from './state/store.js';
import { mountDayNav } from './ui/day-nav.js';
import { mountEventHeader } from './ui/event-header.js';
import { mountGrid } from './ui/grid.js';
import { mountSetupForm } from './ui/setup-form.js';

const $ = (selector) => document.querySelector(selector);
const store = createStore({ event: null, participants: [], activeId: null });

mountEventHeader({ homeView: $('#home-view'), eventView: $('#event-view'), store });

mountDayNav($('#availability'));
mountGrid($('#availability'), {
  store,
  onToggle(slot) {
    store.setState((state) => {
      const { id, slots } = getActiveParticipant(state);
      const toggled = setRange(state.event, slots, slot, slot + 1, 1 - slots[slot]);
      return {
        ...state,
        participants: state.participants.map((p) => (p.id === id ? { ...p, slots: toggled } : p)),
      };
    });
  },
});

mountSetupForm($('#setup-form'), {
  today: () => new Date(),
  onCreate({ input, ownerName }) {
    // createEvent validates again: the core is the last line of defence.
    const event = createEvent(input);
    const owner = { id: crypto.randomUUID(), name: ownerName, slots: createAvailability(event) };
    store.setState(() => ({ event, participants: [owner], activeId: owner.id }));
  },
});
