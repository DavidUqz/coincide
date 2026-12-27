# ADR 0005: Touch interaction

- Status: Accepted
- Date: 2026-12-27

## Context

With a mouse, dragging over the calendar marks several slots at once. On a phone the same movement of the finger already means something else: scrolling. One gesture cannot do both things.

## Options considered

1. **Long press to start painting** — nothing on the screen suggests it, and it collides with the context menu of some browsers.
2. **Dragging always paints** (`touch-action: none`) — easy to mark, but the calendar can no longer be scrolled with the finger, so most of it becomes unreachable.
3. **Tapping marks one slot, swiping scrolls, and a button switches to painting** — the default never surprises, and painting is one tap away.

## Decision

Option 3. The button "Pintar" is a toggle (`aria-pressed`) and only appears when some pointer of the device is coarse (`any-pointer: coarse`). While it is on, the cells use `touch-action: none` and the calendar scrolls by itself when the finger reaches its edge.

The slot is marked when the finger is lifted, not when it lands. At landing time nobody knows yet if the person wants to mark or to scroll, and the cell would flicker.

## Consequences

### Positive

- Scrolling always works as in any other page.
- Mouse, finger and pen share the same code: Pointer Events and one state machine.

### Negative / trade-offs

- There is a mode to discover. A short instruction above the calendar mentions it.
