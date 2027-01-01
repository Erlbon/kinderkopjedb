# Points comparison

The **Points comparison** page (under **Tools**) compares teams by their points in the UCI World Ranking. You collect the rankings with a bookmark from
DataRide, the results site of the UCI. The other pages are in the [README](../README.md#guides).

## Capture a ranking

1. Press **Tools**, then **Points comparison**.
2. Drag the link **Capture UCI table** to the bookmarks bar of your browser. You do this only once.
3. Open the [DataRide rankings page](https://dataride.uci.ch/iframe/Rankings/10/).
4. Under Category, choose **Men Elite** or **Women Elite**. The page leaves out all other categories.
5. Open the **team** ranking.
6. Choose the season and the date with the lists on that page.
7. Press the bookmark. It copies the rows on the screen. It sends no requests.
8. If you want more than 40 teams, open the next page of the table and press the bookmark again.
9. Do steps 6 to 8 again for each date that you want.
10. In the box of the bookmark, press **Download collection**. The file is `dataride-capture.json`.
11. On the Points comparison page, press **Open captured file(s)** and choose the file.

You can open the same file again. A ranking with the same date and category replaces the earlier one.

**Which dates to capture:** for each season that you want to compare, capture the last day of each month and the latest ranking. For a
finished season, choose a date after its last race.

> [!WARNING]
> Download the collection before you press **Clear collection** in the box. It deletes the collection of this bookmark, and you cannot undo
> it. Data that you already opened in KinderkopjeDB stays.

## Read the tables

Each table has a **Copy markdown** button. The page shows:

- **Seasons side by side:** the latest ranking that you captured for each season.
- **Season to date:** this season against the same date last year.
- **Points per month:** the points of each month against last year.
- **WorldTeams and ProTeams beaten by lower-level teams:** only after you [look up the team levels](#worldteams-and-proteams).

These rules apply:

- **The same date last year** is the latest captured ranking on that day or before it. It is never a later one.
- **The points of a month** need the ranking at the end of the month before. Without it, the month stays empty.
- **UCI points start at zero on 1 January.** So each ranking is the total of the season until that date.
- **The page finds the same team by its UCI team id.** The id stays the same when a team changes its name or code.
- **The id belongs to the licence of the team.** So one line can hold two organisations. For example, Q36.5 has the licence of Qhubeka.
  Check a line that changes very much from one year to the next.

Men's and women's rankings are always apart. **Category** chooses which one you see.

## Options

- **As of:** the date for "season to date".
- **Top teams:** how many teams each table shows.
- **Only WorldTeams and ProTeams:** leaves out the lower-level teams. It works after you look up the team levels.
- **Include unfinished seasons:** also shows the seasons that the project lists as not finished. Their points are not complete.
- **Combine merged teams for earlier seasons:** Lotto and Intermarché-Wanty merged for 2026. With this option, the seasons before 2026 show
  the points of the two teams together. The rank is the place that the total would have.

## Points per week

Below the tables, choose a team. The page draws its points in each week of the last three years that have race results, and the running
total of each year. It uses the race results that you captured on the Collect page. **Copy markdown** copies the weeks as a table.

- **Every point of the riders of the team counts,** also the points they scored for their country. So a total can be higher than the UCI
  team ranking, which counts only the best riders of a team.
- **As the UCI team ranking counts:** tick this box to count only the best riders of the team in each year: 20 for men, 8 for women. These
  are the riders with the most points in that year. The total can still differ from the ranking, for example when you did not capture a race.
- **Only captured races count.** For example, a national championship that you did not capture is missing.
- **Load the team rankings too.** Then a team that changes its name stays one team.
- **Category** and **Combine merged teams for earlier seasons** also apply here.

## WorldTeams and ProTeams

WorldTeams (WT) and ProTeams (PT) are the two highest levels of teams. The rankings of DataRide do not show the level.

1. Choose the category.
2. Press **Look up team levels (Wikipedia, Wikidata)**. It makes one request at a time, with a pause.
3. Read the message. It names each team that the tool did not find.
4. Check those teams. Wikipedia can be wrong or old.

How it finds the levels:

- It reads the lists of each captured season on Wikipedia. It compares the UCI code first, and then the name.
- Some lists are not on Wikipedia: men's ProTeams of 2023 and 2024, women's WorldTeams of 2021, and women's ProTeams. Women's ProTeams
  exist since 2025. For these, the tool uses Wikidata, and only the UCI code.
- A list can have an old code of a team. For a code that it does not find, the tool asks Wikipedia for the name of the team in that year.
- It can find only teams that are in your captured ranking. If you captured only the first page, the other teams are missing.

The levels are saved in your database.

## Delete the captured data

> [!WARNING]
> Save your database first ([how to save](your-data.md#save-a-copy)). **Clear rankings and results** deletes all team rankings and team
> levels, and also all race results and the queue of the Collect page. You cannot undo it. A saved database, or your captured files, bring
> the data back.

The button keeps your season, race registry, race names, joins and links.
