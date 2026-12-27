# Performance

Everything here can be measured again with one command. Times change from one machine to another, so each table says where it was taken.

## Lighthouse

Median of 5 runs of Lighthouse 13.9.1 against the published site, from a GitHub Actions machine, on 2026-12-27 (`npm run lighthouse`, or the _Performance_ workflow).

|                          | First page, phone | First page, desktop | 20 people, phone | 20 people, desktop |
| ------------------------ | ----------------: | ------------------: | ---------------: | -----------------: |
| Performance              |               100 |                 100 |              100 |                100 |
| Accessibility            |               100 |                 100 |              100 |                100 |
| Best practices           |               100 |                 100 |              100 |                100 |
| SEO                      |               100 |                 100 |              100 |                100 |
| Largest Contentful Paint |          1,010 ms |              246 ms |           906 ms |             248 ms |
| Total Blocking Time      |              0 ms |                0 ms |            17 ms |               0 ms |
| Cumulative Layout Shift  |                 0 |                   0 |                0 |              0.022 |

"20 people" is a shared link with a typical week: 7 days of 14 hours.

The median hides something: in both measurements of the first page, the first run on a phone got 84 and 87 in performance, because the machine was still starting. The other runs got 100. That is why there are five, and why one run proves nothing.

An automatic audit of accessibility finds some kinds of problems, not all of them. The [README](../README.md#accessibility) says what else was checked and what is still missing.

## Loading the modules

There is no bundler (ADR 0003), so the browser asks for 54 files. It discovers them level by level: it needs `main.js` to know that `grid.js` exists, and `grid.js` to know about its imports. ADR 0003 left a condition: if that cost turned out to be real, it had to be solved.

Median of 15 loads of the published site, with the middle half of the samples between brackets (`npm run loading`). The three versions share server and network, because only the HTML changes, on its way to the browser.

| Phone network (150 ms, 1.6 Mbps) |      First paint |      All the modules |
| -------------------------------- | ---------------: | -------------------: |
| Without preload                  | 292 ms (284–296) | 1,101 ms (1094–1116) |
| `modulepreload`                  | 808 ms (684–820) |     808 ms (808–822) |
| `modulepreload`, low priority    | 320 ms (312–328) |     887 ms (879–900) |

| Without limits                |      First paint |  All the modules |
| ----------------------------- | ---------------: | ---------------: |
| Without preload               | 112 ms (108–128) | 145 ms (143–160) |
| `modulepreload`               | 132 ms (124–136) | 135 ms (130–140) |
| `modulepreload`, low priority | 112 ms (104–128) | 136 ms (133–140) |

The usual advice, a plain `modulepreload`, would have made the first paint almost three times slower on a phone network: 53 scripts compete with the styles that the page needs to appear. With `fetchpriority="low"` the styles go first. The page can be used 214 ms earlier (19%), and the first paint takes 28 ms more. ADR 0011 records the decision.

## Answering while dragging

Median of 5 drags of 40 movements, in a headless Chromium with the processor slowed down 4 times to resemble a phone, on a virtual machine in the cloud (`npm run interaction`).

|                              | Draw the calendar | Search the options | Slowest event of the drag |
| ---------------------------- | ----------------: | -----------------: | ------------------------: |
| A week, 20 people            |           10.5 ms |             0.6 ms |                     48 ms |
| The largest event, 30 people |           27.4 ms |             1.5 ms |                     88 ms |

The duration of an event goes from the movement until the next image is painted. Google considers that a page answers well below 200 ms.

Two decisions keep it low: each cell is only written when its look changes, and the search runs at most once per frame.
