# The thread finder on Reddit

The thread finder is an app that runs inside Reddit (made with Devvit, Reddit's tool for apps). It searches a subreddit for the old race
threads of the races in the KinderkopjeDB database. It uses the dates of the races and stages to find the right threads.

You use its results on the Threads page of [KinderkopjeDB](../../README.md), to
[learn from old threads](../../docs/race-threads.md#learn-from-old-threads).

## Find old threads

You must be a moderator of a subreddit where the app is installed.

> [!WARNING]
> Use a private test subreddit. Step 2 makes a new post in the subreddit, and everyone who can see the subreddit can open the post and
> start a search. To remove it, delete the post on Reddit.

1. Open the menu of the subreddit.
2. Choose **[KinderkopjeDB] Thread finder**. The app makes a post and opens it.
3. In the box after **r/**, type the subreddit to search. It starts with `peloton`.
4. Press **Search all**. The app only reads threads. It does not change them.
5. Read the table. For each edition of a race, it shows the threads found, the missing stages, and the searches.
6. Press **Copy results**. If the message says **Selected**, press Ctrl+C.
7. On the Threads page, paste the text into part 3 and press **Learn from these threads**.

The results have the titles, links, dates and texts of the threads.

## Install it on a test subreddit

This part is for developers. You need Node.js 24 or later, and a Reddit account that is connected to
[Reddit Developers](https://developers.reddit.com/).

1. In `devvit.json`, change `dev.subreddit` to the name of your own test subreddit.
2. In this folder (`apps/devvit`), run `npm install`.
3. Run `npm run login` once. It opens the browser.
4. Run `npm run playtest`. It builds the app, uploads it, and installs it on the test subreddit.

## Choose the races

The app searches for the races in `src/shared/editions.json`. A script writes that file from the public database. It replaces the whole file:

```
npm run editions                                   # test set: Strade, Flanders, Paris-Nice, Tour 2023-2025
npm run editions -- --races tourfrance,giroditalia --years 2021-2026
npm run editions -- --class UWT --years 2021-2026  # every WorldTour race
npm run editions -- --all
```

Before you run it, run `npm ci` once in the main folder of the repository. To use another database file, add `--db` and the path of the file.

If r/peloton uses another name for a race than the UCI, add the name to `data/peloton/reddit-names.yaml` in the main folder.

## Where the code is

The code that matches threads is shared with the web page: `src/core/thread-match.ts` in the main folder, with tests in
`tests/thread-match.test.ts`. This folder has only the Reddit part.
