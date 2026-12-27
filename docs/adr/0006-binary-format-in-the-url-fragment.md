# ADR 0006: Binary format in the URL fragment

- Status: Accepted
- Date: 2026-12-27

## Context

Without a server (ADR 0001), the link has to carry the whole meeting. The apps where people share it limit the length of a message, so the length of the link limits how many people fit. The data also has to survive changes of the app: a link that somebody shared last month must still open.

Anybody can edit a link, so whatever reads it is reading untrusted data.

## Options considered

Length of the fragment in characters, for a typical week (7 days, from 8:00 to 22:00) and for the largest event (14 days of 24 hours). Measured with `npm run link-size`.

| Option                    | Week, 5 people | Week, 20 people | Largest, 20 people |
| ------------------------- | -------------: | --------------: | -----------------: |
| 1. JSON                   |            898 |           3,092 |              4,822 |
| 2. JSON, compressed       |            481 |           1,229 |              2,000 |
| 3. Own binary format      |            342 |           1,152 |              2,744 |
| 4. Own binary, compressed |            289 |             806 |              1,177 |

1. **JSON** — nothing to write and easy to debug, but the longest.
2. **JSON, compressed** with `CompressionStream` — short in large groups. It is asynchronous, one kilobyte can expand into a megabyte, and each browser may compress the same data in a different way.
3. **Own binary format** — one bit per slot and nothing but data. It needs its own reader and writer.
4. **Own binary format, compressed** — the shortest, with the problems of the two previous ones.

## Decision

Option 3, in the fragment: `#m=<base64url>.v1`.

- **In the fragment and not in the query:** the browser does not send the fragment to the server, so the names and the hours never reach the logs of GitHub Pages.
- **With a version:** a reader that finds a version it does not know says so instead of guessing. It goes at the end, so it also shows whether the link is complete.
- **Strict:** every meeting has exactly one text and vice versa. The reader rejects what the writer would never write, such as people out of order or padding that is not zero. That gives the tests a simple rule: whatever arrives, either it is rejected or it is written back exactly the same.
- **Without compression:** a typical week with 20 people already fits in less than 1,200 characters. If it stops being enough, compressing is a new version of the format and not a change of this one.

## Consequences

### Positive

- For a typical week, the link is between 2.5 and 3 times shorter than with JSON.
- Reading and writing are synchronous pure functions, tested with random and damaged data.
- The same data always gives the same link, whoever shares it.

### Negative / trade-offs

- The format is code to maintain. `tests/fixtures/share-v1.txt` holds a real link, and a test fails if it can no longer be read.
- The link cannot be read at a glance. `npm run decode-link` does it.
- The data is encoded, not encrypted: whoever has the link can read it.
- The page cannot declare a canonical address. Safari on the iPhone shares it instead of the real one, without the fragment ([WebKit bug 250317](https://bugs.webkit.org/show_bug.cgi?id=250317)), so the meeting would be lost.
