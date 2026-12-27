# ADR 0007: Merge copies person by person

- Status: Accepted
- Date: 2026-12-27

## Context

The meeting travels inside the link, so every link is a copy. If Ana shares it and both Beto and Cami send theirs back, there are three copies with different changes. Nobody should have to choose which one to keep, and there is no server to put the changes in order.

## Options considered

1. **The last link replaces everything** — simple, but opening Cami's link would delete what Beto marked.
2. **Merge person by person, and the last change of each one wins** — each version of a person carries the date of its last change.
3. **Merge slot by slot** — two people could edit the hours of the same person at the same time without losing anything. It needs a date for each slot, which is much more than the availability itself.
4. **A server that receives the changes** — it contradicts ADR 0001.

## Decision

Option 2. Normally each person only edits their own hours, so there is seldom a real conflict.

- The merge is commutative, associative and idempotent: whatever the order in which the links arrive, and even if one arrives twice, everybody ends up with the same meeting. Tests check the three properties with random copies.
- **Dates cannot trust the clock of each device.** A change is dated with the current time or one second after the version it replaces, whichever is later. A phone with the clock late can still correct what it is looking at.
- If two different versions have the same date, a fixed rule chooses one of them. Any rule works as long as every device applies the same one.
- Undoing is a change like any other, with a new date. With the old one, what was undone would come back in the next merge.
- A merge is a single step of the history, so it does not ask for confirmation: it can be undone.

## Consequences

### Positive

- People can reply in any order, and the links can be opened in any order.
- The settings of the meeting never change, so they never conflict.

### Negative / trade-offs

- Somebody who was removed comes back if another copy still has them. Avoiding it would mean storing who was removed, for ever, in every link.
- If the same person is edited in two devices, only the last version survives, not a mix of both.
