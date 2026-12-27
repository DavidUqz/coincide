# Changelog

All notable changes to this project are documented in this file.

The format is based on Keep a Changelog, and this project adheres to Semantic Versioning.

## [Unreleased]

## [1.0.0] - 2026-12-27

### Added

- Save any of the options as an `.ics` file, which calendar apps can import.
- Title, description and image for the chats where the link is shared.
- Deployment to GitHub Pages after every change in `main` that passes the checks, with a smoke test of the published site.
- The browser tests also run in Firefox and in WebKit. One of them uses the app at random, and compares the page with its link after each step.

### Changed

- The summary of a meeting no longer repeats the month, so it takes one line less on a phone.
- The modules load with `modulepreload` and low priority. On a phone network, the app can be used 19% earlier (`docs/performance.md`).

### Fixed

- A slow click near the edge of the window marked several hours, because the calendar scrolled under the pointer.
- On some phones the calendar jumped while marking, when the hours of a person needed more space.
- A drag that started on the text of a block did not end if the button was released outside the calendar. Now any drag also ends when the button is released out of the window and the browser does not say it.
- From another time zone, a result after midnight had the date of the day before. The calendar and the summary also say now which hours belong to the next day.
- The focus is no longer lost when undoing, closing a message, deleting the last stored meeting or going back to the first page.
- On a touch screen, the names of who is missing no longer disappear when the finger is lifted.
- The view of the group no longer explains how to mark hours with the keyboard, because nothing can be marked there.
- With the letters at twice their size, the page is no longer wider than a phone.
- The first slot of a block also says the hours of the whole block to screen readers.
- A title with a very long word no longer makes the page wider than the screen.

## [0.4.0] - 2026-12-27

### Added

- Meetings are kept in the device, up to 20. They appear in the first page and can be deleted from there.
- The app asks who you are when you open the link of somebody else, remembers it, and shows your own hours first.
- Several tabs with the same meeting stay equal.
- Opening a link adds what it brings to what the device already has, instead of replacing it.
- Public holidays of Mexico, marked in the calendar and left out of the options unless the person says otherwise. They are kept in the device for a week, and the app works the same without them.
- Weekly check of the holiday API against the dates that the law gives.

## [0.3.0] - 2026-12-27

### Added

- Share the meeting with a link that carries it whole. The address of the page is always up to date, so reloading or going back loses nothing.
- Merge the links that other people send back, in any order. For each person the last change wins, and a merge can be undone.
- Clear explanations for links that are incomplete, damaged or from a newer version.
- Limit of 30 people, and a warning when a link is too long for some apps.
- Compact and versioned format to carry a whole meeting inside a link, with a strict reader that rejects anything damaged or manipulated.
- `npm run decode-link` shows what is inside a link, and `npm run link-size` compares its length with other formats.

## [0.2.0] - 2026-12-27

### Added

- Form to create a meeting. It shows all the errors together, in Spanish, and removes each one as soon as it is fixed.
- Calendar with one column per day. Consecutive free slots are drawn as one block with its hours, and on a phone each day takes the whole width.
- Drag to mark or clear several slots with a mouse, a pen or a finger. On touch screens, swiping scrolls until «Pintar» is on.
- The whole calendar works with the keyboard: arrows, Space to mark, Shift with the arrows for several slots.
- People of the meeting: add, rename and remove them, and see the hours of each one.
- View of the group, with how many people can at each hour and who is missing.
- The five best options, always up to date. Choosing one frames it in the calendar.
- Undo and redo, with buttons and with the usual keyboard shortcuts.
- Light and dark themes based on a school notebook, with contrast checked by a test.

## [0.1.0] - 2026-12-27

### Added

- Event time model: 30-minute slots over 1–14 days, with an explicit UTC start for each day.
- Availability of each participant, with range and rectangle selection.
- Search of the best meeting blocks with prefix sums, in O(P·S) whatever the length of the meeting.
- Brute-force version of the same search, used as a reference for tests and benchmarks.
- Benchmark of both searches (`npm run bench`), with the method and the results in `docs/benchmarks.md`.

[Unreleased]: https://github.com/DavidUqz/coincide/compare/v1.0.0...main
[1.0.0]: https://github.com/DavidUqz/coincide/compare/v0.4.0...v1.0.0
[0.4.0]: https://github.com/DavidUqz/coincide/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/DavidUqz/coincide/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/DavidUqz/coincide/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/DavidUqz/coincide/releases/tag/v0.1.0
