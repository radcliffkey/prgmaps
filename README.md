# Praha po svém

An interactive map of Prague split into its 112 cadastral territories
(*katastrální území*, k.ú.). Click them together into your own division of the
city into districts (*městské části*) and watch the population of every k.ú.,
every district and the whole plan. The UI is in Czech.

- Click a k.ú. to start a district or to add it to / remove it from the active one;
  Shift+drag paints several at once; right-click (or Alt+click) activates the district a k.ú. belongs to.
- Rename, recolour, delete, undo/redo (Ctrl+Z / Ctrl+Shift+Z); press `?` in the app for all shortcuts.
- Presets: empty map, today's 57 districts (approximated from whole k.ú.), one district per k.ú.
- The plan is saved in the browser (`localStorage`); "Sdílet" copies a link that contains the whole plan;
  plans can also be exported to / imported from JSON.
- An overlay shows today's real district boundaries for comparison.

## Development

Requires Node.js 22+ (developed on Node 24).

```sh
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (vitest)
npm run typecheck
npm run build        # static site in dist/ (relative base, deployable to any sub-path)
npm run preview
```

## Data

The app ships pre-built data in `public/data/`; rebuild it with

```sh
npm run build-data            # uses the download cache in data/raw/ (git-ignored)
npm run build-data -- --refresh   # re-download everything
```

`scripts/build-data.ts` downloads the sources listed in `scripts/sources.ts`,
joins population to polygons by the 6-digit RÚIAN k.ú. code, computes for every
k.ú. which of today's districts covers most of its area (exact polygon
intersection with Turf on unsimplified geometry), simplifies the geometry with
mapshaper (k.ú. and districts together, topology preserving), computes label
points with polylabel and validates the result: 112 unique codes, population
summing to the published total, all geometry inside Prague, every k.ú. with a
neighbour and a connected adjacency graph, label points inside their polygons.
It exits non-zero when anything is off.

Outputs:

| File | Content |
|---|---|
| `public/data/ku.topo.json` | TopoJSON, object `ku`, geometries sorted by code (this order is part of the share-link format). Properties: `kod`, `nazev`, `pop`, `mcMajority`, `mcShare`, `mcSplit`, `lx`, `ly`. |
| `public/data/mc.geojson` | Inner boundaries of today's 57 districts, for the overlay. |
| `public/data/meta.json` | Population total and year, counts, source attributions (no build date, so a rebuild from the same inputs changes nothing). |

`tests/data.test.ts` checks the committed data and cross-checks the majority
district of every k.ú. against an independent raster computation
(`tests/fixtures/ku_mc_overlay_reference.json`).

### Sources

| Data | Source | Licence / attribution |
|---|---|---|
| k.ú. boundaries | [IPR Praha, Geoportal Praha](https://gs-pub.praha.eu/arcgis/rest/services/map/zakladni_mapa/MapServer/3) (copy of RÚIAN); fallback [ČÚZK RÚIAN service](https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer/7) | © ČÚZK (RÚIAN) |
| Population per k.ú. | [ČSÚ: Obyvatelstvo a rozloha katastrálních území Prahy 2000–2025](https://csu.gov.cz/pha/casove-rady-lide) — the latest year, 31 Dec 2025, is **preliminary** | Zdroj: Český statistický úřad |
| Today's districts | [IPR Praha open data, MAP_CUR_MAP_MESTSKECASTI_P](https://mp.iprpraha.cz/arcgis/rest/services/Hosted/MAP_CUR_MAP_MESTSKECASTI_P/FeatureServer/0); fallback ČÚZK RÚIAN layer 8 | CC BY 4.0, IPR Praha |
| Water and the optional basemap | [OpenFreeMap](https://openfreemap.org) "positron" style, restyled as a faint underlay; its water polygons are always drawn (the Vltava), the rest only with "Podkladová mapa" on | © OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors |
| Fonts | IBM Plex Sans Condensed and IBM Plex Mono, self-hosted from the `@fontsource` packages (latin and latin-ext subsets) | SIL Open Font License 1.1 |

The "today's districts" preset is an approximation: 19 k.ú. are split between
several districts and each is assigned to the one covering most of its *area*
(which is not necessarily where most of its people live, e.g. Bubeneč). The
preset's district populations therefore differ from the official ones.

## Architecture

```
scripts/            data pipeline (tsx): sources.ts, build-data.ts, lib/{fetch,population,overlay,validate,log}.ts
src/data/           data types and loading (TopoJSON → runtime dataset with adjacency)
src/geo/            small geometry helpers (label point, point-in-polygon, bbox, graticule)
src/state/          pure, unit-tested state: plan reducer, undo history, selectors,
                    contiguity, colours, hatches, presets, share-link / JSON codec, persistence
src/map/            MapLibre GL: map creation, basemap restyle, layers, hatch images, state → map sync,
                    interaction, district labels, scale bar, graticule labels
src/ui/             Preact components, Czech strings, formatting, keyboard shortcuts
src/styles/         CSS (design tokens, fonts, app and map styles) and sheet.ts, the colours shared with the map
tests/              vitest unit tests
```

- **State**: a plain reducer over `{plan: {districts, assign}, activeId}` with
  snapshot undo history (200 steps). Only plan changes are undo steps; a Shift+drag
  stroke is one step. Components subscribe to a tiny store.
- **Map**: MapLibre GL JS 6, drawn as a drafting sheet. Every district has a hatch
  pattern over a light tint, both derived from its colour (`src/state/hatch.ts`;
  the legend draws the same patterns). Tint and hatch are driven by feature-state
  on one GeoJSON source, with one pattern layer per hatch, so edits never reload
  the source; the active district's red hatch and outline come from a second,
  one-feature source. District borders, the Prague outline and the active-district
  outline are derived from the TopoJSON topology (`mesh` / `merge`), so they always
  follow shared k.ú. borders exactly. District labels are two symbol layers,
  generated number-badge images over the names, so MapLibre's collision detection keeps
  them from overlapping each other and the k.ú. labels, and where space is short a name
  gives way before any badge does.
- **Share link**: `#p=1.<base64url(deflate-raw(JSON))>` with
  `{d: [[name, paletteIndex | "#hex"], …], a: [districtNo per k.ú. in code order]}`.

## Bundle size

`npm run build` (Vite 8, production): app `index.js` 101 kB (38 kB gzip), MapLibre in its
own chunk 1 084 kB (299 kB gzip), MapLibre worker 525 kB (151 kB gzip), CSS 34 + 71 kB
(7 + 10 kB gzip), 12 font files 200 kB.
Data: `ku.topo.json` 76 kB (27 kB gzip), `mc.geojson` 57 kB (15 kB gzip).

## Licence

Code: MIT (see `LICENSE`). Data: see the sources above.
