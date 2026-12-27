import { createAvailability } from '../core/availability.js';
import { canMerge, hasSameContent, mergeParticipants, nextUpdatedAt } from '../core/merge.js';
import { comparePeople } from '../core/names.js';
import { MAX_PARTICIPANTS } from '../core/participants.js';
import { createEvent } from '../core/time.js';
import { getDocument } from './selectors.js';

export const INITIAL_STATE = Object.freeze({
  key: null, // identifies the copies of the same meeting
  event: null,
  participants: [], // sorted by name
  selfId: null, // who the person of this device is, if they have said it
  isAskingWho: false, // whoever opens the link of somebody else is asked who they are
  view: 'person', // 'person': the hours of activeId, to edit them. 'group': everybody together
  activeId: null,
  shownBlock: null, // the result framed in the calendar
  holidays: [], // name of the holiday of each day of the event, or null
  skipHolidays: true, // do not propose hours on holidays
  paintMode: false, // on a touch screen, swiping over the calendar marks instead of scrolling
  canUndo: false,
  canRedo: false,
});

/**
 * Every change of the state goes through here. If each part of the interface called setState on
 * its own, sooner or later one of them would forget to leave a step in the history.
 *
 * What can be undone is the document: the participants. Choosing what the calendar shows or how
 * the finger behaves is not a change of the document, so it leaves no step.
 *
 * Each version of a person has a date, so that the last one wins when copies are merged. Undoing
 * is also a change: with its old date, the version that was undone would come back in the next
 * merge.
 *
 * @param {{ store: object, history: object, newId: () => string, now: () => number }} dependencies
 *   now returns seconds since 1970
 */
export function createActions({ store, history, newId, now }) {
  let beforePreview = null; // participants when the change that is being previewed started

  const set = (changes) => store.setState((state) => ({ ...state, ...changes }));
  const historyFlags = () => ({ canUndo: history.canUndo, canRedo: history.canRedo });

  /** A new version of somebody, written now. */
  const revise = (person, changes = {}) => ({
    ...person,
    ...changes,
    updatedAt: nextUpdatedAt(now(), person.updatedAt),
  });

  /**
   * Replaces the whole document, so it also forgets the history of the previous one. If the
   * person is in the meeting, they see their own hours. If not, the ones of the group.
   */
  function open({ key, event, participants }, selfId) {
    history.clear();
    beforePreview = null;
    const sorted = participants.toSorted(comparePeople);
    const isHere = sorted.some(({ id }) => id === selfId);
    store.setState(() => ({
      ...INITIAL_STATE,
      key,
      event,
      participants: sorted,
      selfId: isHere ? selfId : null,
      isAskingWho: !isHere,
      view: isHere ? 'person' : 'group',
      activeId: isHere ? selfId : sorted[0].id,
    }));
  }

  /** Discards everything previewed. */
  function discardPreview() {
    if (beforePreview === null) return;
    const participants = beforePreview;
    beforePreview = null;
    set({ participants });
  }

  /** Turns everything previewed into a single step of the history. */
  function checkpoint() {
    if (beforePreview === null) return;
    const { participants } = store.getState();
    const before = beforePreview;
    if (participants.every((person, i) => hasSameContent(person, before[i]))) {
      discardPreview(); // dragged and went back: there is nothing to undo
      return;
    }
    beforePreview = null;
    history.record(before);
    set({
      participants: participants.map((person, i) =>
        person === before[i] ? person : revise(person),
      ),
      ...historyFlags(),
    });
  }

  /** Changes the participants and leaves one step in the history. */
  function commit(change, changes) {
    checkpoint(); // if a change arrives in the middle of a preview, they are two steps
    const { participants } = store.getState();
    history.record(participants);
    set({
      participants: change(participants).toSorted(comparePeople),
      shownBlock: null,
      ...changes,
      ...historyFlags(),
    });
  }

  function travel(step) {
    discardPreview(); // undoing in the middle of a drag must not lose the steps before it
    const { participants, activeId } = store.getState();
    const snapshot = step(participants);
    if (snapshot === null) return false;

    const changed = [];
    const restored = snapshot.map((person) => {
      const current = participants.find(({ id }) => id === person.id);
      if (current && hasSameContent(current, person)) return current;
      changed.push(person.id);
      return { ...person, updatedAt: nextUpdatedAt(now(), current?.updatedAt ?? person.updatedAt) };
    });

    // Show whoever changed. Otherwise the change could happen in a calendar that nobody sees.
    const isStillHere = restored.some(({ id }) => id === activeId);
    const next = changed.length === 0 || changed.includes(activeId) ? activeId : changed[0];
    set({
      participants: restored,
      activeId: next === activeId && !isStillHere ? restored[0].id : next,
      shownBlock: null,
      ...historyFlags(),
    });
    return true;
  }

  return {
    startMeeting(input, ownerName) {
      const event = createEvent(input);
      const key = newId();
      const owner = revise({ id: newId(), name: ownerName, slots: createAvailability(event) });
      open({ key, event, participants: [owner] }, owner.id);
    },

    /** Goes back to the form. */
    closeMeeting() {
      history.clear();
      beforePreview = null;
      store.setState(() => ({ ...INITIAL_STATE }));
    },

    /**
     * Opens a meeting that arrived in a link or was stored in the device.
     *
     * @param {import('../core/encoding.js').MeetingDocument} document
     * @param {string | null} selfId who the person is, if it is known
     */
    openMeeting: open,

    /** The person says who they are, and starts with their own hours. */
    chooseSelf(id) {
      checkpoint();
      set({ selfId: id, isAskingWho: false, view: 'person', activeId: id, shownBlock: null });
    },

    /** Corrects who the person is, without changing what is on the screen. */
    setSelf(selfId) {
      set({ selfId, isAskingWho: false });
    },

    /**
     * Adds what another copy of the meeting has, in a single step that can be undone.
     *
     * @param {import('../core/encoding.js').MeetingDocument} document
     * @returns {{ status: 'merged', added: string[], updated: string[] }
     *   | { status: 'other-meeting' | 'too-many-people' }} the names of whoever changed
     */
    mergeMeeting(document) {
      checkpoint();
      const { participants } = store.getState();
      if (!canMerge(getDocument(store.getState()), document)) return { status: 'other-meeting' };

      let merged;
      try {
        merged = mergeParticipants(participants, document.participants);
      } catch (error) {
        if (error instanceof RangeError) return { status: 'too-many-people' };
        throw error;
      }
      const [added, updated] = [[], []];
      for (const person of merged) {
        const known = participants.find(({ id }) => id === person.id);
        if (known === undefined) added.push(person.name);
        else if (!hasSameContent(known, person)) updated.push(person.name);
      }
      if (added.length + updated.length > 0) commit(() => merged);
      return { status: 'merged', added, updated };
    },

    /**
     * Adds somebody and shows their calendar, still empty.
     *
     * @param {string} name
     * @param {{ isSelf?: boolean }} [options] whether it is the person of this device
     * @returns {boolean} false if there is no room for more people
     */
    addParticipant(name, { isSelf = false } = {}) {
      const { event, participants } = store.getState();
      if (participants.length >= MAX_PARTICIPANTS) return false;
      const person = revise({ id: newId(), name, slots: createAvailability(event) });
      commit((people) => [...people, person], {
        view: 'person',
        activeId: person.id,
        ...(isSelf && { selfId: person.id, isAskingWho: false }),
      });
      return true;
    },

    renameParticipant(id, name) {
      const { participants } = store.getState();
      if (participants.some((p) => p.id === id && p.name === name)) return;
      commit((people) => people.map((p) => (p.id === id ? revise(p, { name }) : p)));
    },

    /** @returns {boolean} false for the last person: a meeting always has somebody */
    removeParticipant(id) {
      const { participants, activeId } = store.getState();
      const index = participants.findIndex((p) => p.id === id);
      if (index === -1 || participants.length === 1) return false;
      const rest = participants.toSpliced(index, 1);
      const neighbor = rest[Math.min(index, rest.length - 1)];
      commit((people) => people.filter((p) => p.id !== id), {
        activeId: id === activeId ? neighbor.id : activeId,
      });
      return true;
    },

    showPerson(id) {
      checkpoint();
      set({ view: 'person', activeId: id, shownBlock: null });
    },

    showGroup() {
      checkpoint();
      set({ view: 'group', shownBlock: null });
    },

    /** Frames a block in the calendar of the group. null removes the frame. */
    showBlock(shownBlock) {
      checkpoint();
      set({ view: 'group', shownBlock });
    },

    setPaintMode(paintMode) {
      set({ paintMode });
    },

    /** @param {(string | null)[]} holidays one name per day of the event */
    setHolidays(holidays) {
      set({ holidays });
    },

    setSkipHolidays(skipHolidays) {
      set({ skipHolidays, shownBlock: null });
    },

    /** Shows an availability that is still changing, for example during a drag. */
    preview(slots) {
      const { participants, activeId } = store.getState();
      beforePreview ??= participants;
      set({ participants: participants.map((p) => (p.id === activeId ? { ...p, slots } : p)) });
    },

    checkpoint,
    discardPreview,

    /** @returns {boolean} false if there was nothing to undo */
    undo: () => travel(history.undo),

    /** @returns {boolean} false if there was nothing to redo */
    redo: () => travel(history.redo),
  };
}
