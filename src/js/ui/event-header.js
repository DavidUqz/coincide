import { describeEvent } from './format.js';

/** Shows the first page or the event, with its title and its settings. */
export function mountEventHeader({ homeView, eventView, store }) {
  const pageTitle = document.title;
  const homeTitle = homeView.querySelector('h1');
  const newMeeting = document.querySelector('#new-meeting');
  const title = eventView.querySelector('#event-title');
  const summary = eventView.querySelector('#event-summary');

  store.subscribe((state, previous) => {
    if (state.event === previous.event) return;
    homeView.hidden = state.event !== null;
    eventView.hidden = state.event === null;
    newMeeting.hidden = state.event === null;
    document.title = state.event === null ? pageTitle : `${state.event.title}, en Coincide`;
    if (state.event !== null) {
      title.textContent = state.event.title;
      summary.textContent = describeEvent(state.event);
    }
    // The other view has just disappeared. Without this, the keyboard and the screen reader would
    // be left at the top of the page with no clue about what happened.
    (state.event === null ? homeTitle : title).focus();
  });
}
