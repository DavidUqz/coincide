# ADR 0004: Strict content security policy

- Status: Accepted
- Date: 2026-12-27

## Context

Names and titles will arrive inside links that anyone can build. If the app ever inserted one of those texts as HTML, a "name" such as `<img src=x onerror=…>` would run code in the browser of whoever opens the link (XSS).

GitHub Pages does not let a site set its own HTTP headers.

## Options considered

1. **No policy** — one mistake is enough to be vulnerable.
2. **A policy in a `<meta>` tag** — works on any static host, but some directives are not available there.
3. **A host that allows custom headers** — the complete policy, in exchange for another account and another deployment to maintain.

## Decision

Option 2, with two lines of defence:

1. **Code rule:** text is always inserted with `textContent`, never with `innerHTML`. No exceptions, not even for our own messages.
2. **Policy:** `default-src 'none'`, plus explicit permission for scripts, styles, images and connections from our own origin. If the first line fails some day, the browser still refuses to run the injected code.

The tag goes right after the charset, because a policy in the document only protects what comes after it.

## Consequences

### Positive

- An injected script, an inline handler or a request to an unknown server is blocked and reported in the console.
- Every new external domain requires a visible change in the policy, so it becomes a conscious decision.

### Negative / trade-offs

- `frame-ancestors` is ignored in a `<meta>` tag, so another site could show the app inside a frame (clickjacking). There are no accounts and no sensitive actions to trick anybody into, so the risk is accepted.
- No inline styles or scripts. Values computed in JavaScript reach the CSS through `element.style.setProperty()`, which the policy allows.
