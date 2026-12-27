# ADR 0010: Meetings in localStorage

- Status: Accepted
- Date: 2026-12-27

## Context

The address of the page has the whole meeting, but closing the tab before sending the link loses it. The app also needs to remember who the person is in each meeting, and that cannot travel in the link: each one who opens it is somebody different.

## Options considered

1. **Only the address** — nothing to store, but the person has to save the link by themselves.
2. **localStorage** — synchronous, about 5 MB, only text.
3. **IndexedDB** — asynchronous, with much more room and with indexes.

## Decision

Option 2. Twenty meetings take around 40 KB, so there is nothing to gain with more room. Being synchronous matters more: when the page goes to the background, the browser only guarantees the code that runs at that moment, and an asynchronous write could stay half done.

- Each meeting has its own key, `coincide:draft:<key>`, with `{ schema, savedAt, selfId, fragment }`. The fragment is the one of the link, so there is one format and one strict reader for both.
- `schema` is the version of the record. One from the future, or a damaged one, is ignored but not deleted, because a newer version of the app may be able to read it.
- When there is no more room, or more than 20 meetings, the oldest ones are deleted.
- **A link never replaces what is stored: it is merged with it** (ADR 0007). If somebody builds a link with the key of a meeting and other settings, the stored one stays.
- The `storage` event tells the other tabs of the same browser that something changed, and they merge it.
- If the browser does not allow storage, the app says it once and works with the address alone.

## Consequences

### Positive

- Opening the links that people send back is enough to merge them, without copying and pasting.
- The person sees their own hours first the next time.

### Negative / trade-offs

- Whoever uses the same device can see the meetings. Each one can be deleted from the first page.
- Browsers may delete this storage, for example Safari after seven days without using the page. The link is still the copy that lasts.
