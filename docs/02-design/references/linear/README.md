# Linear style extraction

> Reference material, not a decision. Source: the Linear web app, read from a
> logged-in workspace in the browser on 2026-11-28 (computed styles only, no
> workspace content). Raw values: `raw-dark.json`, `raw-light.json`.
> Screenshots: `dark-*.jpg`, `light-*.jpg`.
>
> Status: **both themes extracted.** The light screenshots were taken in a
> narrow window (~868 px), so the sidebar is collapsed in them.

## What makes it look like Linear

1. **Near-neutral grays with a faint cool tint.** All grays share one hue
   (LCH hue 272, chroma about 1–1.5), so the UI reads as gray, not blue.
2. **Surfaces are told apart by small lightness steps, not by shadows.**
   Sidebar is darker than the content; the content is a floating panel with a
   12 px radius, a hairline border and an almost invisible shadow.
3. **One accent, used rarely**: indigo `#5e6ad2` (focus ring, selection,
   "Done" status). Everything else is gray.
4. **Small, dense type**: most UI text is 12–13 px, weight 450–500.
5. **Pills for controls, 8 px for rows**: icon buttons, tabs and property
   chips are fully rounded; navigation items and list group headers use 8 px.
6. **Icons are small (14–16 px) and gray** (tertiary text color).

## Typography

| Token | Value |
|---|---|
| Font | `Inter Variable`, then system fonts; mono: `Berkeley Mono`, `SF Mono`, Consolas |
| Sizes | micro 11 · mini 12 · small 13 · regular 15 · large 18 · title3 20 · title2 24 · title1 36 (px) |
| Weights | light 300 · normal **450** · medium 500 · semibold 550–600 · bold 700 |
| Body text (editor) | 15 px / 1.6, weight 450, letter-spacing −0.007 em |
| Page title (issue) | 24 px / 600, letter-spacing −0.1 px |

Where each size is used:

| Element | Size / weight | Color |
|---|---|---|
| Sidebar item | 13 / 500 | tertiary; primary when selected |
| Sidebar section label ("Workspace") | 12 / 500 | tertiary |
| Breadcrumb / header | 13 / 500 | secondary |
| View tabs ("Active", "Backlog") | 12 / 500 | primary when selected, tertiary otherwise |
| List group header ("Todo 4") | 13 / 500 | secondary |
| Issue row title | 13 / 500 | primary |
| Issue id ("JJI-1") | 13 / 450, letter-spacing −0.26 px | tertiary |
| Row date | 12 / 450 | tertiary |
| Dropdown item | 13 / 400 | secondary |

## Colors (dark theme)

Linear generates its themes in LCH from a base color, an accent and a
contrast value. Values below are LCH lightness (0 = black, 100 = white) with
hue 272; hex is given where Linear itself provides one.

| Role | Value |
|---|---|
| Sidebar / window background | L 2.6 (`#09090a`) |
| Content panel background | L 5.5 (`#121213`) |
| Tertiary background | L 8.2 |
| List group header row | L 9.2 |
| Icon button / chip background | L 10.1 |
| Popover / dropdown | L 12.7, border L 21.4 |
| Selected sidebar item | L 13.8 |
| Selected view tab | L 16.7 |
| Border primary / secondary / tertiary | L 9.8 / 14.2 / 16.3 |
| Text primary / secondary / tertiary / quaternary | L 100 / 90.5 (`#e2e3e5`) / 61.8 / 37.0 |
| Accent, focus ring | `#5e6ad2` / `#5e69d1`, 1 px ring |
| Text selection | gray `#949597` at 36 %; accent at 40 % when active |
| Status colors seen | In progress yellow `#f0bf00`; Done indigo `#5e6ad2`; Canceled/Duplicate gray; also green `#40b956`, red `#d9343f`, orange `#ff8647` in the palette |

## Colors (light theme)

Same method as the dark table. Grays use hue 282 with very low chroma
(about 0.5–1.25), so they read as neutral gray.

| Role | Value |
|---|---|
| Sidebar / window background | L 94.44 |
| Content panel background | L 97.94 (no border or shadow in the narrow layout) |
| Tertiary background | L 90.94 |
| List group header row | L 94.44, radius 8 px |
| Selected sidebar item | L 89.54 |
| Selected view tab | L 93.48 |
| Unselected tab / icon button | white (L 100) with a ring drawn by `::after`: `0 0 0 1px lch(0 0 0 / .105), 0 3px 6px -2px lch(0 0 0 / .02), 0 1px 1px lch(0 0 0 / .04)` |
| Border primary / secondary / tertiary | L 95.24 / 88.49 / 84.44 |
| Text primary / secondary / tertiary / quaternary | L 9.79 / 19.59 / 39.18 / 64.64 |
| Sidebar labels | L 37.8 |
| Popover / dropdown | white, border 0.67 px L 90.55, radius 12 px, shadow `0 6px 18px lch(0 0 0 / .02), 0 3px 9px lch(0 0 0 / .04), 0 1px 1px lch(0 0 0 / .04)` |
| Highlighted menu item | L 95, radius 8 px, inset fill; items 32 px tall; text L 20 |
| Focus ring | `#6d78d5`, 1 px |
| Text selection | gray `#5b5c5e` at 20 %; accent at 40 % when active |
| Other hints | placeholder text `#b0b5c0`; chip bg `#3030300c`, chip border `#d2d2d2`; editor shade `#e9e9ea` |
| Status colors seen | In progress yellow; Done indigo; Canceled/Duplicate gray (same set as dark) |

### Light vs dark: what changes

- Dark separates surfaces by lightness (sidebar darkest, panel lighter,
  popover lighter still). Light does the same in reverse, but the steps are
  bigger (about 3–5 L) because small steps are hard to see on white.
- In light, controls get a faint ring plus a tiny shadow instead of a fill;
  in dark they get a fill instead of a ring.
- Shadows stay almost invisible in both themes (2–4 % black in light).
- Accent stays the same indigo family; the focus ring is slightly lighter
  in light (`#6d78d5`).

## Shape, size and spacing

| Element | Value |
|---|---|
| Sidebar width | 244 px |
| Content panel | inset 8 px from the window; radius 12 px; border 1 px (L 9.8); shadow `0 0.5px 1px 1px rgb(0 0 0 / .3)` |
| Sidebar item | height 28 px; padding 0 9 0 8 px; radius 8 px; icon–text gap 6 px |
| Icon button | 28 × 28 px (24 in tight spots); fully round |
| View tab / chip | height 28 px; padding 0 10 px; fully round |
| Property button (detail page) | height 28 px; padding 0 10 0 6 px; fully round, transparent until hover |
| List group header | height 36 px; radius 8 px; filled (L 9.2) |
| Issue row | height 44 px; content 24 px tall; radius 8 px on hover |
| Control radius (inputs, menus) | 8 px |
| Popover | radius 12 px; border 1 px; shadow `0 3px 8px`, `0 2px 5px`, `0 1px 1px`, each black 12.5 % |
| Dropdown item | height 32 px; padding 0 18 0 14 px; highlighted item has an inset rounded fill |
| Issue detail | content column about 475 px; properties column on the right, label 13 px tertiary |
| Icons | 14–16 px, tertiary color |
| Motion | quick 0.1 s, regular 0.25 s; ease-out curves |

## Notes for Home-ERP

- Linear's 12–13 px UI text is too small for Chinese. Plan +1 to +2 px for
  Chinese body and labels, and a larger minimum on the partner phone app.
- The 28 px control height suits the admin desktop. Phone targets stay ≥ 44 px.
- Linear's look depends on many tiny lightness steps. Our token file should
  define a gray scale (about 12 steps) and map roles to steps, the same way.
- Do not copy: Linear logo, illustrations, the Berkeley Mono font (paid).
  Inter is open source.
