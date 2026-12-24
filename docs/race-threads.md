# Race threads

The **Threads** page makes the titles and texts of race threads for a season. You copy them to Reddit. The other pages are in the
[README](../README.md#guides).

The page uses two texts, both in part 5:

- **The season:** the races of one year, with dates, routes, times and links.
- **The race registry:** the links and ids of each race that stay the same every year. You enter them once.

Both texts are in YAML, a simple text format. The spaces at the start of a line are important. If there is a mistake, the page tells you
what to correct.

> [!WARNING]
> Press **Generate threads** after each change. Only that button saves the season and the race registry. If you close the page first, the
> changes are gone. If the page shows errors, nothing is saved until you correct them.

## Start a season from a calendar

> [!WARNING]
> Press **Download season.yaml** first if you want to keep your season. **Open .ics file** replaces the season at once, without a question.
> You cannot undo it. To go back, paste the downloaded text into part 5.

1. Save a calendar as an `.ics` file, for example the [INRNG calendar](https://inrng.com/calendar/).
2. In part 1, type the year.
3. Tick the race classes that you want. At the start, WorldTour, Women's WorldTour, ProSeries and championships are ticked.
4. Press **Open .ics file** and choose the file.

A one-day race gets its date. A stage race gets one empty stage for each day, also for rest days. Correct the rest days yourself.

## Learn from old threads

The tool can read the links of a race from its old threads.

1. In part 3, paste one or more old race threads (markdown). Each thread must start with its title line, with `[Race Thread]`.
2. Press **Learn from these threads**.
3. Read the message. It tells what the tool added, and what it did not understand.
4. Open the race registry in part 5 and check the new lines.

You can also paste the results of the [thread finder on Reddit](../apps/devvit/README.md).

**What goes into the registry:**

- the official site, the Wikipedia page and social media
- the FirstCycling id, from the link of the start list
- the PCS slug, from the link of the live tracker. This is the name of the race in the addresses of ProCyclingStats.

If you paste threads of two or more years of a race, the tool also adds other links:

- a link that is the same in both years goes in as it is
- a link that changes only the year or the stage number goes in as a pattern, for example `https://www.letour.fr/en/stage-{stage}`

**What does not go in:** links of one edition only, such as the roadbook, previews and where to watch. The tool writes them as notes above
the race in the season. Replace them with the new links, or delete them. If the race is not in the season, the message shows them.

Good to know:

- The tool understands different row names, such as `Live Tracker` and `Live Trackers`, or `TV` and `Where to Watch`.
- Men's and women's editions are separate races in the registry, because their ids are different.
- The tool skips threads of rest days and team presentations.

After this, you only have to list the race in a new season. The rows Information, Social Media and Live Trackers get their links by themselves.

## Get data from Wikipedia

In part 2, choose a race of your season. Then:

- **Fill stages + rest days** reads the stage table of a Wikipedia page, for example `2026 Tour de France`. It keeps the values that you
  typed, and fills only the empty ones.
- **Look up website** finds the race on Wikidata. Press **Use** beside the correct race. The website and the Wikipedia link go into the
  registry and replace the old ones.

> [!WARNING]
> Copy the notes that you need before you press **Fill stages + rest days** or **Import stages into the selected race**. Both buttons remove
> all notes (lines with `#`) from the whole season.

Check all values. Wikipedia can be wrong, and it uses other words for the stage types (flat, hilly, mountain) than r/peloton.

## Import a stage table

> [!WARNING]
> Press **Download season.yaml** first if you want to keep the old values. The values in the pasted table replace the values in the season.

1. In part 2, choose the race.
2. Paste the table from your internal work thread into the box of the stage table.
3. Press **Import stages into the selected race**.

The columns can be in any order, because the tool reads the column names. It needs the columns Date and Stage. It also reads route, length,
type, altitude, finish and time, and the links in them. Days without a stage between two stages become rest days.

## Table layout

In part 4 you choose how the tables look:

- choose a layout, for example the layout of the 2026 Vuelta with the stage first
- drag a line to move a column, or use the arrows
- tick or untick a column, and change its name and alignment
- choose how dates, lengths and times look, for example `09/07` or `Thu. 09/07`

The tool saves the layout at once. To share it, press **Copy my layout (YAML)**. Another moderator pastes it below and presses **Load layout from
YAML below**.

> [!WARNING]
> Press **Copy my layout (YAML)** first and keep the text. **Reset to standard** deletes your own layout at once.

A race can always use one layout. Write `table:` in its registry entry, with `profile` or `stage-first`. That layout comes before the one that you choose on
the page.

## Write the season

Each race needs `race` (its id in the registry) and `class`. A one-day race needs `date`, and a stage race needs `stages`. A small example:

```yaml
season: 2026
races:
  - race: strade-bianche-me
    class: 1.UWT
    date: 2026-03-07
    from: Siena
    to: Siena
    length: 203
    start: "11:45"
    end: "16:43"
```

A race that is not in the registry also needs `name` and `category` (`ME` for men's elite, `WE` for women's elite).

These fields are optional:

| Field | What it does |
|---|---|
| `from`, `to`, `length`, `altitude`, `type`, `finish` | The route. The length is in kilometres, the altitude in metres of climbing. |
| `start`, `end` | The times, for example `"11:45"`. |
| `coverage` | The time when the TV coverage starts. |
| `tz` | The time zone. Without it, the thread uses CET. CET becomes CEST in summer by itself. |
| `info` | Links for a row of the thread: `information`, `previews`, `watch`, `tracker` and others. |
| `extra` | Your own rows. |
| `notes` | Your own text below the tables. |
| `restDays` | A list of dates. Each date gets a rest-day thread. |
| `presentation` | The date and time of the team presentation. It gets its own thread. |
| `mega` | With `mega: true`, the race also gets one thread for the whole race. |

You can use `info`, `extra`, `notes` and `coverage` for a whole race or for one stage. Rows and notes of the race go into every thread of that race.

## Easy, Medium or Hard

If a stage has no `type`, the tool uses the metres of climbing:

| Climbing | Type |
|---|---|
| up to 2000 m | Easy |
| 2001 to 3499 m | Medium |
| 3500 m and more | Hard |

If you write another type of these three, your type stays, and the thread shows a message. The tool does not check other types, such as TTT and ITT.

## Race classes

The tool knows the class codes of the UCI, for example `1.UWT`, `2.WWT`, `1.Pro` and `1.1`, and `WC` for the world championships. An unknown class, or a
one-day class on a race with stages, gives a message on the thread.

## Copy the threads

1. Press **Generate threads**.
2. In part 6, look at **Still to fill in** for each thread. It also shows empty links and links with the wrong year.
3. Press **Copy title** and **Copy body**.
4. Paste them into a scheduled post on Reddit, in Markdown mode.
5. Tick the box before the title when the thread is done.

**Download all threads (.md)** saves all threads in one file.

## Go back to the examples

> [!WARNING]
> Save your database first ([how to save](your-data.md#save-a-copy)). **Reset to examples** replaces the season and the race registry at once,
> without a question. You cannot undo it. Only your saved database brings both back.

**Reset to examples** is below part 5. The examples are two real races of 2026. They are not the calendar of the season.
