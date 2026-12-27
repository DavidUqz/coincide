# ADR 0008: Up to 30 people per meeting

- Status: Accepted
- Date: 2026-12-27

## Context

Every person makes the link longer (ADR 0006), and the apps where it is shared limit the length of a message. According to their documentation, Discord accepts 2,000 characters and Telegram 4,096.

Characters of the whole link, with the 36 of `https://daviduqz.github.io/coincide/`. Measured with `npm run link-size`.

| Event                            | 5 people | 10 people | 20 people | 30 people |
| -------------------------------- | -------: | --------: | --------: | --------: |
| One week, from 8:00 to 22:00     |      378 |       644 |     1,188 |     1,722 |
| The largest, 14 days of 24 hours |      790 |     1,449 |     2,780 |     4,101 |

## Options considered

1. **No limit** — the link would stop working at some point that nobody could foresee.
2. **A limit on the length of the link** — exact, but impossible to explain: "you can add one more person if their name is short".
3. **A limit of people, and a warning when a link is long** — easy to explain, and it covers the unusual meetings with the warning.

## Decision

Option 3: up to 30 people, and a warning when the link has more than 2,000 characters. A typical week with 30 people still fits in a Discord message.

The reader of links applies the same limit, which also bounds the work that a malicious link can cause.

## Consequences

### Positive

- The people of a class or of a team fit.

### Negative / trade-offs

- A larger group needs another tool.
- The limits of each app come from their documentation. Sending the longest links through them, in real phones, is still to be tested.
