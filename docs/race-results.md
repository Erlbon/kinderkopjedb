# Race results

The **Collect** page collects the race results that score UCI points. The race, team and rider pages show them. The other pages are in the
[README](../README.md#guides).

The results come from DataRide, the results site of the UCI. You open its pages yourself and press a bookmark. The UCI has not agreed to
automatic collection, so the site never collects by itself.

## Fill the queue

The queue is the list of races on the Collect page.

1. Open the **Collect** page.
2. Drag the link **Capture UCI race** to the bookmarks bar of your browser. You do this only once.
3. Open the [DataRide competition list](https://dataride.uci.ch/iframe/Results/10/).
4. Choose a season and a category (Men Elite or Women Elite) with the filters on that page.
5. Press the bookmark. It goes through all pages of the list. **Stop** ends it.
6. In the box of the bookmark, press **Download collection**. The file is `uci-capture.json`.
7. On the Collect page, press **Open captured files** and choose the file.

The queue now shows each race with its class (for example `2.UWT` or `1.Pro`), and one column for each year.

## Capture a race

1. In the queue, click the link of the race under a year. Its page on DataRide opens.
2. Press the bookmark. It opens the closed rows and finds the events: the stages and the final classification.
3. Press **Get everything for this race**. The bookmark reads all missing pages of this race, one at a time, with a pause.
4. Do steps 1 to 3 for each race that you want.
5. Press **Download collection**. Open the file on the Collect page.

You can open the same file again. Results that are already there do not become double.

**One page at a time.** You can also read the pages one by one:

- After each page, the bookmark opens the next missing page of the race after 5 seconds. Press the bookmark on each new page.
- **Stay here** stops the countdown. **Open the next page** opens the page at once.
- **Skip this page and go on** and **Skip this race and go on** leave out a page or race that does not load.
- The bookmark never goes to another race by itself.

**What the bookmark copies.** It copies the rows that score points: rank, rider, team, age, nation, result and points. The team is the team
of the rider at that time. If all rows on a page score points, it also reads the next page of the table.

**What counts.** A stage race is complete when the final General Classification and each Stage Classification are captured. The bookmark also opens the
leader page of each stage and the final points and mountains pages. The queue does not count those.

**What does not work.** A page that you save with **Save as** does not work, because DataRide loads the results later. Race pages of uci.org
also do not work.

> [!WARNING]
> Download the collection before you press **Clear collection** in the box. It deletes the collection of this bookmark, and you cannot undo
> it. Data that you already opened in KinderkopjeDB stays.

The collection stays in your browser, in the storage of `dataride.uci.ch`, also after a download. A new download holds everything that you
captured since you last cleared it.

## The race calendar of the next season

You can put the races of a new season in the queue before DataRide has them.

1. On [uci.org](https://www.uci.org/), open Calendar, then Road.
2. Export the calendar as `.xlsx`.
3. On the Collect page, press **Open captured files** and choose the file.

The queue shows the elite races with their dates and class, as `calendar`. When you capture the DataRide list of that season, its races replace the
calendar lines.

## Find a race in the queue

- **Category:** men elite (at the start), women elite, or both.
- **Search:** a part of any name of the race.
- **Sort:** by name, by class, or by most to do.
- **Only races with events still to capture:** hides the finished races.
- **Only WorldTour, ProSeries and championships:** hides the other classes.
- The small arrow before a name shows which events are missing.

## Join races that changed their name

A race that gets a new sponsor also gets a new name. Then the queue shows two rows. Join them, so that it is one race in all years.

1. Choose the category.
2. Open **Same race, different names** and press **Find joins**. It lists pairs of names that are probably the same race.
3. For each pair, choose **Same race**, **Not the same** or **Don't know**.
4. Press **Save my decisions**.

- The tool joins nothing without your decision.
- It does not show a pair with **Not the same** again. A pair with **Don't know** comes back the next time.
- You can also tick two or more races in the queue and press **Join as one race**.
- **Unjoin** in the queue splits a race into its old names again.

The box below the pairs holds the joins as text. You can write a line yourself, and then press **Save and join**:

```text
old name = new name
first name = second name = third name = newest name
```

The tool joins every name into the last name of the line. A line that starts with `#` is a note.

## Race names

- The **internal name** is the name of the race in this database, for example `Classic Brugge-De Panne`. At the start it is the shortest
  name without sponsors.
- The **external names** are the names that the UCI used, with their years.

To change the internal name:

1. Open **Same race, different names** and go to **Race names**.
2. Type a part of any name of the race.
3. Change the internal name and press **Save name**.

## Race links

Each race can have links: official site, Wikipedia, social media and FirstCycling. They come from the race registry on the Threads page,
from Wikidata, or from you.

To find links:

1. Choose the category.
2. Open **Same race, different names** and go to **Race links**.
3. Press **Find links (World Tour)**. It asks Wikidata about one World Tour race at a time.
4. For each race, choose **Same race**, **Not the same** or **Don't know**.
5. Press **Save my decisions**. Before that, the tool saves nothing.

To add or remove one link, find the race under **Race names**. The `x` beside a link removes it at once. A link without an `x` comes
from the race registry: change it on the Threads page.

## Look at a race

The race pages change nothing. Press **Races**, choose a category, class or continent, or type a name. Then open a race. They show the
published data; to see what is in your browser, press **Show the data in this browser** on the front page. A race page shows:

- the first three of every year, and every scoring place of the year you choose
- the names and the links
- the 5x5 table: the top five of each of the last five editions
- the average age of the riders who scored points

**Copy as Markdown** copies a part for Reddit. Only riders who scored points are in the data. So the age is the age of the front of the
race, not of all riders.
