# ADR 0001: Static site without a backend

- Status: Accepted
- Date: 2026-12-27

## Context

Coincide helps a small group agree on a meeting time. The product needs to cost nothing to run, work without user accounts, keep people's schedules private, and stay online as a public demo for a long time without maintenance.

Something still has to carry the shared state: the event settings and each person's availability.

## Options considered

1. **Own backend and database** — real-time collaboration and unlimited size, but it costs money, needs operation (backups, security patches, abuse control) and forces accounts or access tokens.
2. **Hosted service such as Firebase** — fast to build and real time, but schedules would live on a third party's servers, and the interesting part of the problem would be hidden behind an SDK.
3. **Static site with the state encoded in the link** — nothing to operate; the link itself is the database.

## Decision

Option 3. The whole coordination travels in the URL **fragment**, the part after `#`.

## Consequences

### Positive

- Hosting is free and there is nothing to operate, patch or scale.
- Privacy by design: browsers never send the fragment in an HTTP request, so the host of the site never receives anyone's schedule. (The chat or email used to share the link does carry it, like any other message.)
- Once loaded, the app does not need the network to do its job.

### Negative / trade-offs

- People collaborate by exchanging links, not in real time. Two copies of the same event can diverge, so the app must be able to merge them.
- The practical length of a link limits how many participants fit. The exact limit has to be measured, not guessed.
- There is no authentication: anyone who has the link can edit their own copy of it.
