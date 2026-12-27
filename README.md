# Coincide

[![Deploy](https://github.com/DavidUqz/coincide/actions/workflows/deploy.yml/badge.svg)](https://github.com/DavidUqz/coincide/actions/workflows/deploy.yml)

Find the hour when everybody can meet. There are no accounts and no server: the whole meeting travels inside the link that people share.

**[Open the app](https://daviduqz.github.io/coincide/)** (in Spanish)

![Two people mark their hours by dragging over a calendar, and the app shows when both can](docs/img/demo.gif)

## Highlights

- **Search with prefix sums**, in O(people × slots) whatever the length of the meeting. A brute-force version checks it in 5,000 random scenarios on every run, and the [benchmark](docs/benchmarks.md) says when it is worth it and when it is not.
- **A whole meeting in a link.** A typical week with 20 people takes 1,152 characters, 2.7 times less than in JSON. The reader treats every link as hostile: fuzzing checks that it either rejects the data or can write back exactly the same.
- **Copies that merge without a server.** Each person edits on their own, and the links can come back in any order. The merge is commutative, associative and idempotent, and tests check the three properties.
- **Mouse, finger and keyboard** drive the same state machine, so a drag means the same with all of them and is one step to undo.
- **No dependencies at runtime and no build step**: 55 native modules, under a strict Content Security Policy. Lighthouse gives 100 in its four categories ([how it was measured](docs/performance.md)).

## The problem

Agreeing on an hour in a group chat means dozens of messages, and somebody always reads them late. The tools that solve it ask everybody for an account, or keep the schedules of the group in the server of a company.

## How it works

```mermaid
sequenceDiagram
    actor Ana
    actor Beto
    actor Cami
    Ana->>Ana: creates the meeting and marks her hours
    Ana->>Beto: link with the whole meeting
    Ana->>Cami: the same link
    Beto->>Beto: marks his hours
    Cami->>Cami: marks her hours
    Cami-->>Ana: her link
    Beto-->>Ana: his link
    Ana->>Ana: opens both, in any order, and sees the best options
```

The options are ranked by how many people can attend, then by how long they last. Each person sees the hours in their own time zone. Public holidays of Mexico are left out unless the person says otherwise, and any option can be saved as an `.ics` file for a calendar app.

<img src="docs/img/phone.png" width="260" alt="On a phone, the calendar shows one day at a time and each block says its hours">

## Architecture

The core is a set of pure functions: no page, no network, no clock. ESLint fails if a file of `core/` mentions `document` or `fetch`, or if a layer imports one that is not below it. Everything that can fail or that depends on the browser lives outside and arrives as a parameter, so almost everything is tested in Node.

```mermaid
flowchart TB
    main["main.js<br/>connects everything"]
    ui["ui/<br/>page, gestures, texts in Spanish"]
    state["state/<br/>store, actions, undo and redo"]
    services["services/<br/>holidays and stored meetings"]
    core["core/<br/>time, search, link format, merge, iCalendar"]
    main --> ui & services & state
    ui --> state
    ui --> core
    state --> core
    services --> core
```

| Where to start                                        | What it does                                              |
| ----------------------------------------------------- | --------------------------------------------------------- |
| [`core/scheduler.js`](src/js/core/scheduler.js)       | Finds the best hours with prefix sums                     |
| [`core/encoding.js`](src/js/core/encoding.js)         | The format of the link, described byte by byte            |
| [`core/merge.js`](src/js/core/merge.js)               | Joins the copies of a meeting                             |
| [`ui/drag-machine.js`](src/js/ui/drag-machine.js)     | The gesture as a pure state machine, with its table       |
| [`services/holidays.js`](src/js/services/holidays.js) | A network service that never fails, only says how it went |

## Engineering decisions

Each one has the options that were considered and what it costs.

| ADR                                                            | Decision                                          |
| -------------------------------------------------------------- | ------------------------------------------------- |
| [0001](docs/adr/0001-static-site-without-backend.md)           | A static site, without a backend                  |
| [0002](docs/adr/0002-functional-core-imperative-shell.md)      | Functional core, imperative shell                 |
| [0003](docs/adr/0003-native-es-modules-without-bundler.md)     | Native modules, without a bundler                 |
| [0004](docs/adr/0004-strict-content-security-policy.md)        | Strict Content Security Policy                    |
| [0005](docs/adr/0005-touch-interaction.md)                     | Swiping scrolls, and a button switches to marking |
| [0006](docs/adr/0006-binary-format-in-the-url-fragment.md)     | Own binary format in the fragment of the URL      |
| [0007](docs/adr/0007-merge-copies-person-by-person.md)         | Merge the copies person by person                 |
| [0008](docs/adr/0008-limit-of-30-people.md)                    | Up to 30 people per meeting                       |
| [0009](docs/adr/0009-holidays-from-an-external-api.md)         | Holidays from an external API that can fail       |
| [0010](docs/adr/0010-meetings-in-local-storage.md)             | Meetings in localStorage                          |
| [0011](docs/adr/0011-preload-the-modules-with-low-priority.md) | Preload the modules, with low priority            |

## Testing

| Kind of test             | What it protects                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| Unit                     | Rules, limits and errors of each module                                                             |
| Differential             | The fast search gives the same result as brute force in random scenarios                            |
| Property                 | The merge does not depend on the order, and reading is the inverse of writing                       |
| Fuzzing                  | Random and damaged links never break the reader                                                     |
| Golden file              | The links that people have already shared will open forever                                         |
| Random use               | The calendar, the people and the link agree after any sequence of steps                             |
| Browser                  | Real gestures, two devices, two tabs, no storage and hostile names, in Chromium, Firefox and WebKit |
| Accessibility, automatic | axe in every view                                                                                   |
| Contract                 | Every week, the real holiday API against the dates of the law                                       |
| Production               | The main path of the app, in the published site after each deployment                               |

There are more than 450 tests in Node, which take a few seconds, and more than 70 in browsers.

## Accessibility

- The calendar follows the grid pattern of the ARIA Authoring Practices Guide: one stop with Tab, arrows to move, Space to mark, Shift with the arrows for several slots.
- No state depends only on its color. A test calculates the contrast of every pair of colors that carries text or state, in both themes.
- The focus never gets lost: after closing a dialog, undoing or deleting, it goes to a place that makes sense.
- It works at 320 px without scrolling sideways, also with the letters at twice their size, and respects the preference for less motion.

**Not verified yet:** no person who uses a screen reader has tried it, and automatic tools only find some kinds of problems.

## Privacy

- The meeting goes in the fragment of the URL, which browsers do not send, so the names and the hours never reach the server of the page. The chat where the link is shared does see them.
- The meetings are also stored in the device. They can be deleted from the first page.
- The holiday service receives the IP address of the person and a year, and nothing about the meeting.
- **The link is not encrypted.** Whoever has it can read it.

## Getting started

It needs Node 20.19 or newer, and Python 3 for the local server.

```bash
git clone https://github.com/DavidUqz/coincide.git
cd coincide
npm ci
npm run dev        # http://localhost:5173
npm run check      # lint, format and tests
```

| Command                           | What it does                                                 |
| --------------------------------- | ------------------------------------------------------------ |
| `npm run test:e2e:chrome`         | Browser tests (first, `npx playwright install chromium`)     |
| `npm run bench`                   | Prefix sums against brute force                              |
| `npm run decode-link -- '<link>'` | Shows what is inside a link                                  |
| `npm run link-size`               | Compares the length of the link with other formats           |
| `npm run preload`                 | Updates the list of modules of `index.html` after adding one |

Every change goes through a pull request, and `main` only accepts the ones that pass the checks. See the [changelog](CHANGELOG.md).

## Browser support

Chrome and Edge 117, Firefox 121, and Safari 16.4 (iOS 16.4), or newer. All of them are from 2023. Every pull request runs the browser tests in Chromium, Firefox and WebKit, the engine of Safari.

## Known limitations

- Somebody who was removed comes back if another copy still has them ([ADR 0007](docs/adr/0007-merge-copies-person-by-person.md)).
- The title and the settings of a meeting cannot change after creating it.
- Without connection, a page that is already open works, but a new one cannot be opened: there is no service worker.
- Only the holidays of Mexico.
- It has not been tested on real phones yet, nor sending long links through WhatsApp, Telegram or Discord.

## License

[MIT](LICENSE)
