# Consistent ornamental theme · dark and light

[Editable gallery](ornamental-pages.html) has links for Today, core pages, planning, details, Settings, widgets, states and the master artwork sheet. Its mode link switches the same board between dark and light. [Dark Today](ornament-exports/today-dark.png) · [Light Today](ornament-exports/today-light.png). All board exports are in `ornament-exports/`, named `<board>-<mode>.png`.

## Fixed artwork system

Three transparent PNG masters were generated using built-in ImageGen, inspected, and copied into `ornament-assets/`. They are reused as linked image files; no page-specific regenerated versions are used. All text is HTML set in Vazirmatn, not generated lettering.

| Master | Source size | Reuse |
| --- | --- | --- |
| `rosette.png` | 1254 × 1254 | Same image at all four cardinal clock positions, minute-ring motif, header/plan divider centers, navigation ends and thematic milestone mark. Cardinal emblems have the same size and orientation. |
| `header-half.png` | 1774 × 887 | One left-half image and its CSS `scaleX(-1)` reflection, at identical dimensions. This makes both sides exact counterparts. |
| `border.png` | 2172 × 724 | One floral strip reused at paired next-card edges. Right side mirrors the same source. Transparent padding remains in the original. |

Today’s brand title sits above the canopy; settings shortcut retains the other side of the header. Compact date, clock and weather stay on one row. Larger clock and text share the circular frame’s exact center. The calendar, tasks, habits, prayers, progress, daily editor, birthday editor, people, note editor, list detail, store, unsaved-edit confirmation and all five Settings categories use the same header and divider components. No new Settings category or duplicate preference was introduced. Dark and light modes share the exact ornament files, geometry and content; background, text and control roles change through semantic CSS values.

Light uses warm plaster/ivory, navy text, turquoise surfaces and darker brass edges. Dark uses navy, ivory text, turquoise and warm gold. Gold is reserved primarily for fine borders and ornament. Content panels remain plain enough to read. Native feature flags, billing and entitlement decisions are not changed by these design examples.

## Quality review

- The source PNGs have transparent corners (alpha 0) and are shown well below their native resolution; the largest header half is displayed about 165 × 100 CSS pixels. Keep original masters; never upscale a small screenshot crop.
- Repeated emblems use the exact same URL. Header symmetry is produced by mirroring, not by requesting a second generated side. Reuse the master if spacing or placement changes.
- The original generated full-screen mockup had inconsistent emblems and misplaced text; these editable compositions supersede it for consistency and geometry review.
- Every board was exported in both modes through headless Chrome. Representative frames from every page family were visually inspected for artwork loading, readable type, layout and hidden scrollbars. A duplicate widget completed row and a crowded long title were corrected after review.
- No claim is made that the master artwork is hand-drawn or undetectable as AI. Built-in ImageGen produced it. Deterministic composition removes cross-screen ornament drift and generated text artifacts; final aesthetic approval remains a visual review.
- These are design artifacts. The rich ornament assets are not yet integrated into the running app or Android widget. Keyboard navigation, screen-reader paths, native actions, gestures and on-device scaling require implementation QA. Local/live release sheets were not synchronized.

## Reproduction

Run `node scripts/generate-ornamental-pages.mjs` after changing the shared source boards or `ornamental-pages.js`. The gallery links `ornamental-pages.css` and original PNGs, so CSS and artwork changes refresh without re-generating full-screen images. Export screenshots at 1600px board width; phone frames are 360 CSS px wide. Keep the same PNG masters in both modes.

## ImageGen prompt set

1. Rosette: one centered eight-point Persian tilework medallion; cobalt/turquoise glazed petals, ivory floral inlay, fine warm gold outline, flat front elevation, radial geometric construction, professional enamel UI artwork. Transparent background, no text, mockup, external shadow or background rectangle. One reusable emblem master for cardinal clock hours, dividers and navigation ends.
2. Header: one left half of a Persian muqarnas header, from low outer-left floral border to tall central pointed arch at right; turquoise/lapis enamel cells, fine gold outlines and ivory floral tracery. Front elevation, transparent below the canopy. Mirror the same source for the right side. No text, phone or full mockup.
3. Border: one thin horizontal Persian floral tile strip, straight parallel gilded rails, cobalt/turquoise enamel, repeated orderly ivory/gold arabesque scrolls. High-resolution orthographic UI ornament, visually about 8:1 within a transparent landscape canvas. No text, perspective or other objects.
