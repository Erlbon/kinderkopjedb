# KinderkopjeDB

KinderkopjeDB is a website for the moderators of [r/peloton](https://www.reddit.com/r/peloton/). It makes race threads that are ready for
Reddit, compares the UCI points of teams, and collects race results. Everything runs in your browser, and nothing is uploaded.

## Open it

Open **<https://erlbon.github.io/kinderkopjedb/>**. You do not have to install anything, and you do not need an account.

To use it without the internet, see [Run it on your own computer](docs/your-data.md#run-it-on-your-own-computer).

## What it can do

| Page | What you do there |
|---|---|
| **Races, Teams, Riders** | The front of the site. Search any race, team or rider. A race has the first three of every year, the 5x5 table and the ages; a team and a rider have their seasons and results. |
| **Tools > About** | Read what the project is for, and which sources it uses. |
| **Threads** | Make the titles and texts of race threads for a whole season. |
| **Points comparison** | Compare the UCI points of teams: between seasons, against last year, and for each month. |
| **Collect** | Collect race results from DataRide, the results site of the UCI. Join races that changed their name. |
| **Data** | Save, open or delete your database. Search it with SQL. Download the public beta database. |

There is also an app for Reddit that [finds old race threads](apps/devvit/README.md).

## What you need

- A web browser on a computer. The bookmarks that collect data need a bookmarks bar.
- To collect rankings or results: time to open the pages of DataRide yourself. The site does not collect by itself.
- To change the season: a little knowledge of YAML, a simple text format. The page starts with an example.

## Before you start

> [!WARNING]
> Save your database often. Your data is only in this browser, on this computer. If you clear the data of the site, or use a private
> window, the data is gone. To save, open the **Data** page and press **Save database (.sqlite)**.

> [!WARNING]
> Save your database before you use one of these buttons. They work at once or after one question, and there is no undo.
> Only a file that you saved brings the data back.
>
> - **Open database (.sqlite)** on the Data page replaces **all** the data in the browser with the file.
> - **Delete all data** on the Data page deletes everything.
> - **Clear rankings and results** on the Points comparison page deletes all rankings, team levels, race results and the queue.
> - **Open .ics file** on the Threads page replaces your season. **Reset to examples** replaces your season and your race registry.
>   These two do not ask first.

## First steps

To make your first race threads:

1. Open the [Threads](https://erlbon.github.io/kinderkopjedb/threads.html) page. It shows an example season with two races.
2. Press **Download season.yaml** if you have a season there that you want to keep.
3. In part 1, press **Open .ics file** and choose a calendar file, for example from [INRNG](https://inrng.com/calendar/).
4. In part 5, fill in the season: route, length, times, previews and where to watch.
5. Press **Generate threads**. This also saves the season.
6. In part 6, look at the line **Still to fill in** of each thread. The thread shows `TBC` where a value is missing.
7. Press **Copy title** and **Copy body**. Paste them into a scheduled post on Reddit, in Markdown mode.
8. Open the **Data** page and press **Save database (.sqlite)**.

## Guides

| Page | What it tells you |
|---|---|
| [Race threads](docs/race-threads.md) | Calendars, old threads, Wikipedia, stage tables, table layout, and the season text |
| [Points comparison](docs/team-points.md) | How to capture the UCI team rankings, and how to read the tables |
| [Race results](docs/race-results.md) | How to capture results, join races, and add names and links |
| [Your data](docs/your-data.md) | Save, open and delete the database, SQL, the public beta database, use without the internet |
| [The thread finder on Reddit](apps/devvit/README.md) | The Reddit app that finds old race threads |

To change or build the site, read [Developing KinderkopjeDB](docs/DEVELOPING.md).

## Help and contact

Questions, bugs and ideas: [open an issue](https://github.com/Erlbon/kinderkopjedb/issues). To ask us to remove something from the public
database, also open an issue.

Report a security problem in private: see [Security](https://github.com/Erlbon/.github/blob/main/SECURITY.md).

KinderkopjeDB is not part of the UCI or Reddit.

## Licence

MIT, see [LICENSE](LICENSE). The data that the tool reads, and the texts from Wikipedia, the UCI and r/peloton in the tests, have their own
terms: see [NOTICE.md](NOTICE.md).
