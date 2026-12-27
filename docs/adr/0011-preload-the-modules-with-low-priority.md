# ADR 0011: Preload the modules with low priority

- Status: Accepted
- Date: 2026-12-27

## Context

ADR 0003 chose native modules without a bundler and left an exit condition: measuring the loading before v1.0.0. The app has 54 modules in several levels of imports, and the browser discovers each level after downloading the previous one.

Measured against the published site ([docs/performance.md](../performance.md#loading-the-modules)): on a phone network, the last module arrives 1,101 ms after the beginning, although the page appears at 292 ms. In between, the form is visible but does not answer.

## Options considered

1. **Leave it as it is.**
2. **`<link rel="modulepreload">` for every module** — the last module arrives at 808 ms, but the first paint goes from 292 to 808 ms. The scripts compete with the styles for the network.
3. **The same with `fetchpriority="low"`** — the last module arrives at 887 ms and the first paint at 320 ms.
4. **A bundler** — fewer files, in exchange for what ADR 0003 wanted to avoid.

## Decision

Option 3. ADR 0003 stays: the cost was real, but it can be solved without a build step.

`npm run preload` writes the 53 tags of `index.html` from the imports of the code, and a test fails if they do not match.

## Consequences

### Positive

- The app can be used 214 ms earlier on a phone network (19%).
- What is published is still the code of the repository.

### Negative / trade-offs

- Adding a module needs one more command. The test says which one.
- The first paint takes 28 ms more.
- A browser that does not know `fetchpriority` treats it as option 2: slower to appear, and faster to answer.
