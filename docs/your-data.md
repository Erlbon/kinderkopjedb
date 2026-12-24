# Your data

This page explains where KinderkopjeDB keeps your data, how to save it, and how to search it. The other pages are in the
[README](../README.md#guides).

## Where the data is

All pages use one database (SQLite). It is in the storage of your browser (IndexedDB), on this computer. Nothing is uploaded.

- Another browser, another computer or another person does not see your data.
- The site and [a copy on your own computer](#run-it-on-your-own-computer) each have their own data.
- Your rankings, results, race names, joins and links are in the database. Your season, race registry and table layout are there too.
- Some small choices are not in the database: the threads that you ticked as done, and the last category that you chose.

> [!WARNING]
> Save a copy often. The browser has the only copy of your data. If you clear the data of the site, the data is gone.
> In a private window, the data is gone when you close the window.

If the browser does not allow the site to save data, the page shows a message. Then the data is gone when you close the page.

## Save a copy

1. Open the **Data** page.
2. Press **Save database (.sqlite)**. The browser downloads the file `kinderkopjedb.sqlite`.
3. Keep the file in a safe place.

You can give this file to another moderator. Any SQLite program can open it. The file holds everything, also your season and race registry.

If you changed the season or the race registry, first press **Generate threads** on the Threads page. Without that, the changes are not in
the file.

## Open a saved copy

> [!WARNING]
> Save your database first. **Open database** replaces **all** the data in the browser with the file. You cannot undo it.
> Only a file that you saved before brings the old data back.

> [!WARNING]
> Open only files that KinderkopjeDB saved. A database of another program also replaces your data, and the site then shows no data.
> The public beta database replaces your data too. It has no season, race registry, joins or team rankings.

1. Open the **Data** page.
2. Press **Save database (.sqlite)** to keep the present data.
3. Press **Open database (.sqlite)** and choose the file.
4. Read the question and press **OK**.

A file from a newer version of the site does not open, and your data does not change. Then your browser has an old copy of the page. Close the other
tabs of the site and press Ctrl+F5.

## Delete the data

> [!WARNING]
> Save your database first. **Delete all data** deletes everything: rankings, results, queue, season, race registry, names, joins, links
> and layout. You cannot undo it. Only a file that you saved brings the data back.

1. Open the **Data** page.
2. Press **Delete all data**.
3. Read the question and press **OK**.

To delete only the captured data, use **Clear rankings and results** on the Teams and points page. It deletes the team rankings, the team
levels, the race results and the queue. It keeps the season, the race registry, the race names, the joins and the links.

## If you lost data

| What happened | What you can do |
|---|---|
| You have a saved `.sqlite` file | Open it on the Data page. You get the data of the day when you saved it. |
| You have the files that the bookmarks downloaded | Open them again on the Teams and points page or the Collect page. |
| You have no files, but you did not press **Clear collection** | Open DataRide, press the bookmark, and press **Download collection**. The bookmark keeps its own collection in the storage of DataRide. |
| You have a downloaded `season.yaml` | Copy its text into part 5 of the Threads page and press **Generate threads**. |
| You have none of these | There is no way back. |

The files of the bookmarks bring back rankings, results and the queue. They do not hold race names, joins, links, team levels or the season.

## Use more than one tab

You can open more than one page at the same time. When you go back to a tab, it takes over the data that another tab saved.

> [!WARNING]
> Press **Generate threads** before you go to another tab. If you change data in another tab, the Threads page loads the saved season.
> The changes that you did not save are then gone.

## Search with SQL

SQL is a language for questions to a database. The box **Ask the data (SQL, read only)** on the Data page cannot change your data.

- Press an example, and then press **Run**.
- **Tables and fields** shows every table, with the meaning of each field and an example question.
- Start with `v_team_points` (rankings) and `v_results` (race results). They join the most useful tables.
- **Copy this overview as Markdown** copies the list of tables and fields. You can also download the list.

## The public beta database

The Data page has a database that anyone can download. It is a **beta**: it holds the results that we have collected so far, mostly of
men's races. The file itself tells how much it holds and when it was made.

- **In it:** races with their names and links, results that score UCI points, the age of the rider at the race, and all countries.
- **Not in it:** saved texts, contributor names and capture times.

To search it without a download, press **Search it here**. The SQL box then asks the beta database. Reload the page to go back to your own
data. Your own data does not change.

**Save a beta file from my own data (.sqlite)** is only for the person who publishes the beta. See
[the developer page](DEVELOPING.md#the-public-beta-database).

## Run it on your own computer

You can use KinderkopjeDB without the internet. You need [Node.js](https://nodejs.org), a program that runs a small local server.

There was no release to download when this page was written. A release has the file `kinderkopjedb.zip` on the
[releases page](https://github.com/Erlbon/kinderkopjedb/releases). Without a release, [build the site yourself](DEVELOPING.md#run-from-source).

1. Unzip `kinderkopjedb.zip`.
2. On Windows, double-click `start.cmd`. On other systems, run `node serve.mjs` in that folder.
3. Open <http://localhost:8765> in your browser.
4. To stop the server, press Ctrl+C in its window.

Only your own computer can open this address. Do not open the `.html` files directly: then the pages cannot share their data.

The local copy starts with an empty database. To move your data there:

1. On the online site, press **Save database (.sqlite)**.
2. On the local site, press **Open database (.sqlite)** and choose the file. It replaces all data of the local site.

The Wikipedia and Wikidata buttons, and DataRide, still need the internet.
