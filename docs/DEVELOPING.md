# Developing KinderkopjeDB

This page is for people who change, build or publish the site. The user pages are listed in the [README](../README.md#guides).

KinderkopjeDB is a small static site in TypeScript. All pages share one SQLite database (sql.js, SQLite compiled to WebAssembly) inside
`app.js`. There is no server.

## Contents

- [Run from source](#run-from-source)
- [Builds and releases](#builds-and-releases)
- [Data files](#data-files)
- [The public beta database](#the-public-beta-database)
- [Design rules](#design-rules)
- [How the parts work](#how-the-parts-work)

## Run from source

You need Node.js; the CI uses version 22.

```
npm ci
npm run check    # type check + tests
npm run build    # writes the site to dist/
npm start        # serves dist/ on http://localhost:8765, on this computer only
```

`npm start` runs `dist/serve.mjs`. For another port, run `node dist/serve.mjs 9000`. Use the server instead of opening the files directly:
browsers keep a separate database for each file opened from disk, so the pages would not share data.

Enable the hooks once per clone: `git config core.hooksPath .githooks`. The pre-commit hook checks for control characters, checks the syntax
of `.mjs` files, and runs the type check. The pre-push hook runs the tests.

The Reddit app has its own page: [apps/devvit/README.md](../apps/devvit/README.md).

## Builds and releases

`build.mjs` writes `dist/`: the six pages, `app.js`, `app.css`, the data overview (HTML, Markdown and JSON), the public database if there is
one, and the files to run the site from a folder (`serve.mjs`, `start.cmd`, `README.txt`).

- **The live site:** `.github/workflows/build.yml` publishes every push to `main` to GitHub Pages, after the check. The repository setting
  is Pages, source GitHub Actions.
- **A release:** push a tag such as `v0.1.0`. The workflow attaches `kinderkopjedb.zip` (the contents of `dist/`) to the release.

> [!WARNING]
> Check the built site before you merge to `main`. A merge puts it live at once for all users.

## Data files

| File | What |
|---|---|
| `data/profiles/peloton.yaml` | Title templates, table columns, named table layouts, info rows, rest-day text, `typeByAltitude`. Edit it when the community changes its layout. |
| `data/peloton/races.yaml` | The race registry that a new user starts with: races that return every year (official site, social media, FirstCycling id, PCS slug), per category. |
| `data/peloton/2026-fixtures.yaml` | The example season: two real threads, also used as test fixtures. |
| `data/peloton/reddit-names.yaml` | Names that r/peloton uses for a race when the UCI name is different. For the thread finder. |
| `data/classes.yaml` | The UCI classification codes. |
| `data/cube/team-lineage.yaml` | Merged teams, for example Lotto and Intermarché-Wanty for 2026 (UCI ids 929 and 1372). |
| `data/cube/seasons.yaml` | Seasons that are still being raced. |

The layout of the threads is in the profile file, so other communities can reuse the tool.

The page leaves out the seasons in `seasons.yaml`, unless the user ticks **Include unfinished seasons**. Remove a year from that file after
its final ranking (after the last race) has been captured.

## The public beta database

The Data page offers `kinderkopjedb-public.sqlite` for download and search. It is one static file that the browser of the visitor reads, so
there is no server to overload. It carries the UCI and Wikipedia credits and a contact for removal requests (a GitHub issue).

It holds the races with their internal and external names, the results with the age of the rider, the race links, and the country and
continent of every UCI code. It also holds team rankings and levels when the source has them. It says inside that it is a beta, how much it
holds, and when it was built. `makePublicCopy` (`src/db/public.ts`) empties the saved texts, the capture queue (`queue_race`), contributor names and capture
times. Then it rewrites the file with `VACUUM`, so that the deleted data does not stay in unused pages.

There are two ways to make the file. Both end at `data/public/kinderkopjedb-public.sqlite`. Commit it, and the site build publishes it.

> [!WARNING]
> Check the file before you commit it. After a merge to `main`, anyone can download it.

**From the browser:** press **Save a beta file from my own data (.sqlite)** on the Data page. It uses the joins, names and links of the
database in that browser. Put the file at the path above.

**From capture files:**

```
npm run beta -- "path/to/uci-capture.json" --note "what is different about this build"
```

This overwrites `data/public/kinderkopjedb-public.sqlite`; `--out` writes to another file. These optional files add what the browser saved:

| Option | File |
|---|---|
| `--aliases` | The join lines. Without them, the races are not joined. |
| `--renames` | The rename lines (internal names) |
| `--links` | The stored links (JSON) |
| `--registry` | The race registry (YAML) |

## Design rules

- **No scrapers.** Some sites (FirstCycling, for example) forbid automated access. Do not add scrapers for sites that ban them without their
  written permission. Calendars come from files that the user gives.
- **The UCI has not agreed to any automated collection, so nothing crawls.** The bookmarks click only the page's own controls, one at a
  time with a pause, in pages that the user opened. Each page loads its own data. The bookmark never calls DataRide's data service itself,
  and never goes on to another race.
- **Wikipedia and Wikidata** are read through their public APIs, straight from the browser of the user, one request at a time with a pause.
- **Nothing is uploaded.**
- **The user decides.** A join or a link match is saved only after a decision of the user.

## How the parts work

### The database

The browser keeps the database in IndexedDB (`src/web/store.ts`). The file records its schema version; a file from a newer version of the tool
is refused. Data from the earlier one-page version, kept in the browser's `localStorage`, moves into the database the first time a page opens.

The schema is in `src/db/schema.ts`. The overview **Tables and fields** on the Data page is written in `src/db/dictionary.ts`, and a test fails
if the two differ.

### Team rankings

The bookmark **Capture UCI table** is `tools/capture-dataride.js`. The address of a DataRide ranking page does not change with the season or
date, so links cannot select a season.

- Teams are matched by the UCI team id. The same team keeps its id when its name or code changes, as with UAE (UAD in 2025, UEX in 2026).
- Merged teams come from `team-lineage.yaml`. For earlier seasons the points of the two teams are added.
- Levels: the men's WorldTeams come from the "UCI WorldTeam" article, and the men's ProTeams from "List of (year) UCI ProTeams and
  Continental teams". The women's WorldTeams come from "(year) UCI Women's World Tour".
- Teams are matched to these lists by UCI code and then by name. Where Wikipedia has no list, the team statuses on Wikidata are used. They
  are matched by UCI code only, because Wikidata's team names are today's.
- A list can have an old code: the men's 2021 and 2022 lists name Euskaltel–Euskadi as FOR, and DataRide has EUS. For a code that is not
  found, one more request asks Wikipedia which team the code was in that year, and that name is matched.

### Race results

The bookmark **Capture UCI race** is `tools/capture-uci-race.js`. The clicking is in `src/core/autopilot.ts`, and the order of the pages in
`nextPageToOpen` (`src/core/dataride.ts`). It reads three kinds of DataRide pages:

1. **The competition list** (`/iframe/Results/10/`), 40 rows a page. The editions of a race are lined up by name across the years.
2. **A competition** (`CompetitionResults/<id>`). Each event is named after its row ("Stage 5: Stage Classification").
3. **An event** (`EventResults/<id>`). It copies the rows that score points, and goes on while every row on the page scored.

The number in `CompetitionResults/<id>` is the id of the race edition (`race_result.uci_id`). The number in `EventResults/<id>` is one event
(`classification.event_id`).

- A race is counted by the general classification and the stage classifications (`isScoringEvent`): a 21-stage Giro is 22 events. The jersey
  classifications and the standings after each stage are not counted: they are cumulative, and give a point or two to the leader at most.
- The bookmark also captures the leader page of each stage and the final points and mountains pages (`jerseyKind`).
- **Get everything for this race** reads the missing pages in a hidden frame, one page at a time.
- The collection is kept in IndexedDB on `dataride.uci.ch`, because `localStorage` holds only about 5 MB per site. A collection of an older
  version of the bookmark in `localStorage` moves over the first time.
- Every result row keeps the team that the rider rode for at the time. The monthly team comparison needs this.

### Race names, joins and links

- `race` has one row per race, men's and women's elite apart. `race_name` has its external names, and `race_link` its links.
- Every edition and result carries a `race_id`, so a race has the same id in every year.
- **Find joins** suggests a pair when one name starts the other, or a shorter name is inside a longer one, and the years never overlap. The
  sponsored versions are joined into the plain core name.
- A join is saved as `old name = new name`, a rename as `any external name = Internal name`. Refused pairs are remembered.
- **Find links** tries each name that a race has had. A refused match is not offered again.
- The `country` table gives every UCI country code its continent and UCI confederation, for filtering.

### Threads

- Thread types: one-day race, stage (one per stage), rest day (`restDays:`), team presentation (`presentation:`), and an optional overall thread
  (`mega: true`).
- Length is stored in km and altitude in metres.
- The calendar import offers WorldTour, Women's WorldTour, ProSeries and championships by default.
- `src/core/thread-import.ts` reads old threads. Row names of different years are understood. A row with words around its links (for example "on
  HBO Max, ...") is kept as plain markdown. A row that belongs to one year stays out of the registry.
- `src/core/lint.ts` checks a finished thread for empty links, placeholder addresses, links of another year, and left-over assistant text.
- The review of old threads behind these rules is [thread-analysis-2026-11-06.md](thread-analysis-2026-11-06.md).
