# ADR 0003: Native ES modules without a bundler

- Status: Accepted
- Date: 2026-12-27

## Context

Every current browser loads ES modules natively. A bundler (Vite, webpack, esbuild) would produce smaller and fewer files, but it adds a build step, configuration and a layer between the code in the repository and the code that runs.

## Options considered

1. **Bundler** — minified output in one file and hot reload, at the cost of a build step, more dependencies and source maps to debug what was written.
2. **Native modules, served as they are** — zero build, but one HTTP request per module.

## Decision

Option 2. The contents of `src/` are exactly what is published.

This decision depends on the size of the project, so it has an exit condition: loading performance will be measured with Lighthouse before v1.0.0. If the request waterfall turns out to be a real cost, a new ADR will record the change.

**Update, 2026-12-27:** it was measured with 54 modules. The cost was real, and ADR 0011 solves it without a bundler.

## Consequences

### Positive

- No build step: what is in the repository is what runs in production.
- The app has no dependencies at runtime, and the development ones cannot affect what users download.
- Tests import the same files that the browser loads.

### Negative / trade-offs

- One request per module. HTTP/2 multiplexes them over one connection, but the browser still discovers nested imports one level at a time.
- No minification; the server's compression has to be enough.
- Opening `index.html` from the file system does not work, because browsers block module loading from `file://`. Development needs an HTTP server (`npm run dev`).
