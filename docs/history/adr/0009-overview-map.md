# ADR-0009: Mapbox for the Overview Map

- Status: **Accepted**
- Date: 2026-12-14
- Updated: 2026-12-17 (token URL restriction for the deployed address)
- Updated: 2026-12-23. The online client loads Mapbox and its CSP worker from npm. See [ADR-0015](0015-online-entry-points.md).

## Context

The owner asked for a map of North America under the Overview KPI strip
(UI-07). Home warehouses are marked with their partner's avatar at the exact
street address, and each completed outbound order draws a line from its home
warehouse to its destination, the commercial warehouse it shipped to.
Commercial warehouses get no marker. Warehouses store a structured address
(PTN-05) but no coordinates, and an order's destination is free text (OUT-03).

## Decision

- Use Mapbox GL JS 3 on the free tier with a public token (`pk.*`) restricted
  to the app's URL. The token is read from `MAPBOX_TOKEN` and returned to
  signed-in users by `GET /api/map`. Without it the Overview shows a note and
  no map.
  On deployment, add the fixed `workers.dev` address (ADR-0001) to the
  token's URL restrictions, or use a separate token for it.
- `mapbox-gl` is an exact-version dependency of `apps/web`. The API serves
  its `dist` folder at `/vendor/mapbox-gl/`. The Overview loads the CSP build
  (`mapbox-gl-csp.js` with `mapbox-gl-csp-worker.js`) when it opens, so no
  `blob:` worker or remote script is needed.
- The Content Security Policy adds `connect-src` for `api.mapbox.com`,
  `*.tiles.mapbox.com` and `events.mapbox.com`, and `data:` images for the
  Mapbox stylesheet's control icons.
  `script-src` adds only `'wasm-unsafe-eval'` (2026-12-15), because the
  Standard style decodes its 3D landmark models with WebAssembly; JavaScript
  `eval` stays blocked.
- Addresses are converted to coordinates in the browser with the Mapbox
  Geocoding API v6 (temporary results, limited to Canada and the US). The
  results are not stored, as the free terms require, so each Overview visit
  looks the addresses up again. The full home warehouse address is sent to
  Mapbox (owner decision, 2026-12-14). A destination is looked up by the text
  after its last ` · `.
- The map uses the Mapbox Standard style, which shows 3D buildings and
  landmarks when zoomed in. Its light preset follows the app theme: day for
  light, night for dark, and it changes without reloading when the theme
  changes (2026-12-15). A selected route is shown tilted so buildings along
  it stand out.
- The basemap stays plain (owner decision, 2026-12-15): the Standard
  `monochrome` theme, with point-of-interest, transit and road labels,
  landmark icons, pedestrian paths, 3D trees and 3D landmark models turned
  off. Only 3D buildings and place names are kept.
- Clicking a past shipment in a home warehouse's panel asks the Mapbox
  Directions API (driving profile) for a route from the home warehouse to the
  destination (added 2026-12-15). Routes are kept in memory for the visit
  only. If no route is found, the panel says so and a straight line is drawn.

Alternatives considered:

- MapLibre with free tiles: no geocoding included; a separate geocoding
  service would be needed.
- Storing coordinates on warehouses: needs permanent geocoding (paid) or
  manual entry. Revisit when commercial warehouses become records.

## Consequences

- The Overview depends on Mapbox being reachable; users in mainland China may
  see a slow or missing map. The KPI strip still works.
- Each Overview visit counts one map load and one geocoding request per home
  warehouse and distinct destination, well within the free tier.
- Mapbox GL JS is under the Mapbox Terms of Service, not an open-source
  licence.
- Destinations that are empty or cannot be found draw no line.
