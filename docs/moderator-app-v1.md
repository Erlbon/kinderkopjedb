# r/peloton moderator app, version 1 (design, 2026-11-07)

## What it is for

A Devvit app for the r/peloton moderators that makes the race threads for the
**monuments**: Milano-Sanremo, Ronde van Vlaanderen, Paris-Roubaix,
Liège-Bastogne-Liège and Il Lombardia for the men, and the first four for the
women (there is no women's Il Lombardia). That is 9 threads a year.

## Fixed by earlier decisions

- **The app never posts.** It gives the title and body, and a moderator pastes them
  into Reddit's own scheduler (decision 1A, 6 Nov).
- **KinderkopjeDB holds the master data, outside Reddit** (7 Nov, replaces 2A).
  The app reads old threads and makes new ones. Reddit holds at most a copy.
- The app is for moderators only: a post that only moderators can open, added
  from the moderator menu.
- Last year's thread is looked up when it is needed, one search per race. There
  is no big crawl.

## Where the data lives

| Data | Master | Notes |
|---|---|---|
| Thread layout (rows, tables, titles) | `data/profiles/peloton.yaml` in git | as now |
| Races that come back each year (sites, ids, socials, links) | `data/peloton/races.yaml` in git | the 9 monuments are in it (e41a04c) |
| The season (dates, class, and the yearly values: route, length, profile, finish, times, previews, coverage) | `data/peloton/2027.yaml` in git (new) | dates from the UCI calendar in KinderkopjeDB |
| Results, race dates of all years | KinderkopjeDB database | not needed by v1 |

## The screens

1. **Race list.** The 9 races of the season by date. Each row shows its status:
   *needs values* (route, times ... still TBC), *ready*, or *posted* (this year's
   thread found on r/peloton).
2. **Draft.** The title and body as they will be posted, the warnings (TBC fields,
   empty rows, wrong year in a link), the link to last year's thread, and the
   hints from it ("2026 only: previews ProCyclingUK / Rouleur"). Buttons: *Copy
   title*, *Copy body*. The day to schedule it for is shown too: race day, or the
   start time minus two hours.
3. **Yearly values** (decision 1 below). A short form: route, length, profile,
   finish, start and finish time, coverage start, previews, and any extra links.
   The checks run as you type.
   Since the first playtest (7 Nov) the form opens in Reddit's own form dialog,
   because the post itself took no keyboard input. Empty fields that are mostly the same
   every year (from, to, type, finish, where to watch) start with last year's
   values; the length, the times and the previews show last year's value as a
   hint only. The draft links the official site, PCS and FirstCycling for the
   new edition: the app cannot read those sites itself without Reddit's domain
   approval (2B, later).

## Decisions (7 Nov 2026)

1. **The yearly values are filled in in the app (1A).** The app keeps them on Reddit
   as a working copy. **Export** gives the season as YAML, which is copied into
   `data/peloton/2027.yaml` in git, the master.
2. **The data reaches Reddit built into the app (2A).** The profile, the registry and
   the season are bundled at `devvit upload`; new master data means a new upload.
   Values the moderators saved in the app are laid over the bundled season, so a
   new upload never loses them. Fetching from the site (2B) can come later, once
   Reddit approves the domain.

## Not in v1

Stage races, the season overview post, rest days, other one-day races, results,
team presentations. The builder can already make all of these. Only the app
screens are limited to the monuments.
