import { describeEvent } from './format.js';

/** Shows the title and the settings of the event, and moves the focus there when it opens. */
export function mountEventHeader({ homeView, eventView, store }) {
  const homeTitle = document.title;
  const newMeeting = document.querySelector('#new-meeting');
  const title = eventView.querySelector('#event-title');
  const summary = eventView.querySelector('#event-summary');

  store.subscribe((state, previous) => {
    if (state.event === previous.event) return;
    homeView.hidden = state.event !== null;
    eventView.hidden = state.event === null;
    newMeeting.hidden = state.event === null;
    document.title = state.event === null ? homeTitle : `${state.event.title}, en Coincide`;
    if (state.event === null) return;

    title.textContent = state.event.title;
    summary.textContent = describeEvent(state.event);
    // The form has just disappeared. Without this, the keyboard and the screen reader would be
    // left at the top of the page with no clue about what happened.
    title.focus();
  });
}
