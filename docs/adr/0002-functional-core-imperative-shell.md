# ADR 0002: Functional core, imperative shell

- Status: Accepted
- Date: 2026-12-27

## Context

The difficult parts of this app are pure logic: slots and time zones, the scheduling algorithm, and the format of the shared link. They need many tests and precise benchmarks. Neither is practical if the logic is mixed with DOM events, `fetch` calls or the system clock.

## Options considered

1. **Logic inside event handlers** — the quickest way to start, but it can only be tested through a browser, and the algorithm cannot be measured without the noise of rendering.
2. **A UI framework** — solves rendering, not this problem. The logic would still need its own boundary, and the project would gain a runtime dependency.
3. **Functional core, imperative shell** — pure modules in the centre, side effects at the edges.

## Decision

Option 3, with one dependency rule:

```
ui ──► state ──► core ◄── services
```

- `core/` imports nothing outside `core/`. No DOM, no network, no storage, no clock.
- `state/` and `services/` may import `core/`.
- `ui/` may import `state/` and `core/`.
- `main.js` is the only module that knows all of them and wires them together.
- Anything impure that the inner layers need (the current time, random ids, `fetch`, storage) is passed in as an argument.

The rule is enforced by a tool, not by memory: ESLint's `no-restricted-globals` rejects `document`, `window`, `fetch`, `localStorage` and similar names inside `src/js/core/`, and CI blocks the merge if the lint fails.

## Consequences

### Positive

- The core runs in plain Node, so its tests are fast and deterministic.
- Benchmarks measure the algorithm and nothing else.
- The UI can be replaced without touching the logic.

### Negative / trade-offs

- There is more wiring code in `main.js`.
- Dependencies such as the clock must be injected instead of simply called.
