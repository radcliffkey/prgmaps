# Praha po svém

**Build your own division of Prague into districts from its 112 cadastral territories.**

An interactive cadastral drafting sheet (*katastrální výkres*) of Prague's 112
cadastral territories (*katastrální území*, k.ú.). Click territories together
into custom districts (*městské části*) and track population counts and shares
for every k.ú., every district, and the whole city. The UI is in Czech.

![Praha po svém — Prague divided into custom districts on a cadastral drafting sheet](doc/screenshot_1.png)

## Features

- **Interactive editing:** Click a k.ú. to start a district or toggle membership in the active one; `Shift`+drag paints across multiple territories in a single undo step; right-click or `Alt`+click activates the district under the cursor. Touch devices use a tap-to-inspect card with one-tap actions.
- **District management:** Rename, change hatch pattern / colour (24 two-tier palette swatches or custom hex), delete, sort by creation order or population, and inspect non-contiguous district warnings. Full undo/redo (`Ctrl+Z` / `Ctrl+Shift+Z`); press `?` in the app for all keyboard shortcuts.
- **Presets:** Start from an empty map, today's 57 districts (approximated from whole k.ú.), or one district per k.ú.
- **Cadastral map layers:** Styled as paper and ink with hatch patterns over light tints, numbered district badges, a 5′ graticule, metric scale bar, north arrow, and the Vltava always visible. Toggle k.ú. labels, district labels, today's real MČ boundaries (blue dashed overlay), and a faint OpenFreeMap underlay.
- **Save & share:** Automatically saved in `localStorage`. **Sdílet** copies a self-contained link (`#p=…`) encoding the entire plan; plans can also be exported to and imported from JSON.

## Development

Requires Node.js 22+ (developed on Node 24).

```sh
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (vitest)
npm run typecheck    # TypeScript check (tsc --noEmit)
npm run build        # production static site in dist/ (relative base, deployable to any sub-path)
npm run preview      # preview the built site locally
```

## Data

The repository ships pre-built data in `public/data/`. To rebuild it from upstream sources:

```sh
npm run build-data                # uses the download cache in data/raw/ (git-ignored)
npm run build-data -- --refresh   # re-download everything
```

`scripts/build-data.ts` downloads the sources listed in `scripts/sources.ts`,
joins population to polygons by the 6-digit RÚIAN k.ú. code, computes for every
k.ú. which of today's districts covers most of its area (exact polygon
intersection with Turf on unsimplified geometry), simplifies the geometry with
mapshaper (k.ú. and districts together, topology-preserving), computes label
points with polylabel, and validates the result: 112 unique codes, population
summing to the published total, all geometry inside Prague, every k.ú. with a
neighbour and a connected adjacency graph, and label points inside their
polygons. It exits non-zero if any check fails.

### Generated files

| File | Content |
|---|---|
| `public/data/ku.topo.json` | TopoJSON, object `ku`, geometries sorted by code (this order is part of the share-link format). Properties: `kod`, `nazev`, `pop`, `mcMajority`, `mcShare`, `mcSplit`, `lx`, `ly`. |
| `public/data/mc.geojson` | Inner boundaries of today's 57 districts, for the comparison overlay. |
| `public/data/meta.json` | Population total and year, counts, and source attributions (no build date, so rebuilding from the same inputs produces no diff). |

`tests/data.test.ts` validates the committed data and cross-checks the majority
district of every k.ú. against an independent raster computation
(`tests/fixtures/ku_mc_overlay_reference.json`).

### Sources

| Data | Source | Licence / attribution |
|---|---|---|
| k.ú. boundaries | [IPR Praha, Geoportal Praha](https://gs-pub.praha.eu/arcgis/rest/services/map/zakladni_mapa/MapServer/3) (copy of RÚIAN); fallback [ČÚZK RÚIAN service](https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer/7) | © ČÚZK (RÚIAN) |
| Population per k.ú. | [ČSÚ: Obyvatelstvo a rozloha katastrálních území Prahy 2000–2025](https://csu.gov.cz/pha/casove-rady-lide) — the latest year, 31 Dec 2025, is **preliminary** | Zdroj: Český statistický úřad |
| Today's districts | [IPR Praha open data, MAP_CUR_MAP_MESTSKECASTI_P](https://mp.iprpraha.cz/arcgis/rest/services/Hosted/MAP_CUR_MAP_MESTSKECASTI_P/FeatureServer/0); fallback ČÚZK RÚIAN layer 8 | CC BY 4.0, IPR Praha |
| Water and optional basemap | [OpenFreeMap](https://openfreemap.org) "positron" style, restyled as a faint underlay; its water polygons are always drawn (the Vltava), the rest only with "Podkladová mapa" on | © OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors |
| Fonts | IBM Plex Sans Condensed and IBM Plex Mono, self-hosted from `@fontsource` (latin and latin-ext subsets) | SIL Open Font License 1.1 |

> [!NOTE]
> The "today's districts" preset is an approximation: 19 k.ú. are split between
> several districts, and each is assigned to the one covering most of its *area*
> (which is not necessarily where most of its people live, e.g. Bubeneč). The
> preset's district populations therefore differ from the official ones.

## Architecture

```text
scripts/            data pipeline (tsx): sources.ts, build-data.ts, lib/{fetch,population,overlay,validate,log}.ts
src/data/           data types and loading (TopoJSON → runtime dataset with adjacency)
src/geo/            geometry helpers (label point, point-in-polygon, bbox, graticule)
src/state/          pure, unit-tested state: plan reducer, undo history, selectors,
                    contiguity, colours, hatches, presets, share-link / JSON codec, persistence
src/map/            MapLibre GL: map creation, basemap restyle, layers, hatch images, state → map sync,
                    interaction, district labels, scale bar, graticule labels
src/ui/             Preact components, Czech strings, formatting, keyboard shortcuts
src/styles/         CSS (design tokens, fonts, app and map styles) and sheet.ts (colours shared with the map)
tests/              vitest unit tests
```

- **State:** A plain reducer over `{plan: {districts, assign}, activeId}` with snapshot undo history (200 steps). Only plan changes create undo steps; a `Shift`+drag stroke is recorded as one step. Components subscribe to a tiny store.
- **Map:** MapLibre GL JS 6, drawn as a drafting sheet. Every district has a hatch pattern over a light tint, both derived from its colour (`src/state/hatch.ts`; the legend draws the same patterns). Tint and hatch are driven by feature-state on one GeoJSON source, with one pattern layer per hatch, so edits never reload the source; the active district's red hatch and outline come from a second, one-feature source. District borders, the Prague outline, and the active-district outline are derived from the TopoJSON topology (`mesh` / `merge`), so they always follow shared k.ú. borders exactly. District labels use two symbol layers—generated number-badge images over the names—so MapLibre's collision detection prevents overlaps with each other and with k.ú. labels, letting names give way before badges when space is tight.
- **Share link:** `#p=1.<base64url(deflate-raw(JSON))>` containing `{d: [[name, paletteIndex | "#hex"], …], a: [districtNo per k.ú. in code order]}`.

## Bundle size

Production build (`npm run build`, Vite 8):

| Asset | Raw | Gzip |
|---|---:|---:|
| App bundle (`index.js`) | 101 kB | 38 kB |
| MapLibre GL chunk | 1 084 kB | 299 kB |
| MapLibre GL worker | 525 kB | 151 kB |
| Stylesheets (`index.css` + `maplibre.css`) | 34 + 71 kB | 7 + 10 kB |
| Self-hosted fonts (12 `.woff2` files) | 200 kB | — |
| `ku.topo.json` | 76 kB | 27 kB |
| `mc.geojson` | 57 kB | 15 kB |

## Licence

Code: MIT (see [LICENSE](LICENSE)). Data: see [Sources](#sources) above.
