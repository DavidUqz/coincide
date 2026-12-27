/**
 * Buttons to move the calendar one day. Swiping is not obvious for everybody, and it is impossible
 * with a keyboard.
 */
export function mountDayNav(section) {
  const nav = section.querySelector('#day-nav');
  const previous = section.querySelector('#previous-day');
  const next = section.querySelector('#next-day');
  const scroller = section.querySelector('.cal-scroller');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const move = (days) => {
    const dayWidth = section.querySelector('.cal-day').getBoundingClientRect().width;
    scroller.scrollBy({
      left: days * dayWidth,
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
  };
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));

  const update = () => {
    const hiddenWidth = scroller.scrollWidth - scroller.clientWidth;
    nav.hidden = hiddenWidth <= 1;
    previous.ariaDisabled = String(scroller.scrollLeft <= 1);
    next.ariaDisabled = String(scroller.scrollLeft >= hiddenWidth - 1);
  };
  scroller.addEventListener('scroll', update, { passive: true });
  const observer = new ResizeObserver(update);
  observer.observe(scroller);
  observer.observe(section.querySelector('.cal'));
}
