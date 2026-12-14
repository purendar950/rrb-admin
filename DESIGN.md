# DESIGN.md — rrb-admin

Mood: quiet, dense, fast. Dark by default; light follows the system on first load.
Reference language: Linear / Supabase-style dashboards (calm, dense, dark-first).

## Tokens

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| --bg | #0f1419 | #f6f7f9 | page background |
| --surface | #161c24 | #ffffff | cards, tables |
| --surface-2 | #1d2530 | #eef1f5 | hover, nested panels |
| --border | #2a3441 | #d9dee6 | 1px hairlines |
| --text | #e8edf3 | #111827 | body text |
| --muted | #93a1b3 | #5b6676 | secondary text |
| --accent | #3ecf8e | #0f9d63 | primary action, focus |
| --danger | #f87171 | #dc2626 | delete, errors |
| --warn | #fbbf24 | #b45309 | warnings, conflicts |
| --info | #60a5fa | #1d4ed8 | info chips |

Contrast: ≥4.5:1 body, ≥3:1 large text and icons. Verify each pair before shipping.

## Type

System UI stack for Latin; Noto Sans Devanagari for Hindi previews. Scale (px):
12, 13, 14 (body), 16, 20, 24. Minimum 12. Numbers use tabular figures.

## Space and shape

4 px grid: 4, 8, 12, 16, 24, 32. Radius 8 cards, 6 inputs. Borders instead of
shadows; one shadow level for menus/drawers only.

## Layout and touch

Tap targets ≥44 px. Breakpoints: <640 phone (bottom navigation, tables become
card lists, full-width forms, dialogs become bottom sheets); 640–1024 tablet
(collapsible rail); >1024 desktop (fixed sidebar, split editor/preview).

## Components

Button (primary/secondary/ghost/danger), Input, Textarea, Select, Switch,
Checkbox, Tabs, Status chip, Table + Card list, Drawer, Modal, Bottom sheet,
Toast (aria-live), Banner, Skeleton, Empty state, Diff viewer (before/after),
Question preview (EN / HI / EN+HI, identical rendering to the student app),
Confirm dialog (typed confirmation for destructive actions), Pager.

## States

Every screen defines loading (skeleton), empty (what to do next), error (what
failed + retry), forbidden (role too low), offline (read-only banner).

## Accessibility

Keyboard reachable; visible focus ring in accent; labels on all inputs;
reduced motion; never colour alone.
