import { parseHTML } from "linkedom";
import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import { beforeEach, describe, expect, it } from "vitest";
import { addCapture, emptyCube } from "../src/core";
import { loadResults, makePublicCopy, openDatabase, saveCube } from "../src/db";
import { forgetChoices } from "../src/web/dom";
import { browseView, makeModel } from "../src/web/pages/browse";

// the race, team and rider pages, from a small public copy: a race over three years, a stage race, a women's race,
// a team that changed its name, and two riders with one name
const SQL = await initSqlJs();

const comp = (id: number, name: string, year: number, cls: string, category: "ME" | "WE" = "ME") => ({ id, name, start: year + "-03-20", end: year + "-03-20", year, country: "ITA", class: cls, inProgress: false, category });
const row = (rank: number, rider: string, team: string, age: number, nation = "NED") => ({ rank, rider, team, age, nation, result: "4:00:00", points: 100 - rank });

function model() {
  const cube = emptyCube();
  addCapture(cube, {
    format: "racethreads-capture/1",
    competitions: [comp(10, "Milano-Sanremo", 2024, "1.UWT"), comp(11, "Milano-Sanremo", 2025, "1.UWT"), comp(30, "Tour of Guangxi", 2025, "2.UWT"), comp(60, "Strade Bianche Donne", 2025, "1.WWT", "WE")],
  });
  const one = (uciId: number, year: number, name: string, rows: ReturnType<typeof row>[], cls = "1.UWT") => ({ uciId, year, name, class: cls, country: "ITA", start: year + "-03-20", classifications: [{ label: "Final Classification: General Classification", title: name, totalRows: 80, date: year + "-03-20", rows }] });
  const guangxi = one(30, 2025, "Tour of Guangxi", [row(1, "BAKKER Jan", "BIG BANK", 25)], "2.UWT");
  guangxi.classifications.push({ label: "Stage 1: Stage Classification", title: "Tour of Guangxi", totalRows: 15, date: "2025-03-18", rows: [row(1, "CEPEDA Jefferson", "OLD SPONSOR", 29, "ECU")] });
  guangxi.classifications.push({ label: "Stage 1: Stage General Classification", title: "Tour of Guangxi", totalRows: 1, date: "2025-03-18", rows: [row(1, "BAKKER Jan", "BIG BANK", 25)] });
  // a team time trial: the team's first rider carries the place, the teammate has none
  guangxi.classifications.push({ label: "Stage 2: Stage Classification", title: "Tour of Guangxi Team Time Trial", totalRows: 2, date: "2025-03-19", rows: [row(1, "BAKKER Jan", "BIG BANK", 25), { ...row(1, "SMIT Piet", "BIG BANK", 23), rank: null as unknown as number, result: "4:00:09" }] });
  cube.raceResults = [
    one(10, 2024, "Milano-Sanremo", [row(1, "BAKKER Jan", "OLD SPONSOR", 24), row(2, "CEPEDA Jefferson", "OLD SPONSOR", 28, "ECU"), row(3, "CEPEDA Jefferson", "NETHERLANDS", 20)]),
    one(11, 2025, "Milano-Sanremo", [row(1, "BAKKER Jan", "NEW SPONSOR", 25), row(2, "CEPEDA Jefferson", "NEW SPONSOR", 29, "ECU")]),
    guangxi,
    one(60, 2025, "Strade Bianche Donne", [row(1, "DE VRIES Anna", "BIG BANK", 22), { ...row(1, "JANSEN Eva", "BIG BANK", 24), rank: null as unknown as number }], "1.WWT"), // won as a team
  ];
  cube.teamSnapshots = [
    { season: 2024, date: "2024-10-20", momentId: 1, complete: true, teams: [{ teamId: 7, code: "OLD", name: "OLD SPONSOR", nation: "NED", rank: 4, points: 900 }] },
    { season: 2025, date: "2025-10-19", momentId: 2, complete: true, teams: [{ teamId: 7, code: "NEW", name: "NEW SPONSOR", nation: "NED", rank: 2, points: 1200 }] },
  ];
  const db = openDatabase(SQL);
  saveCube(db, cube);
  const data = loadResults(openDatabase(SQL, makePublicCopy(SQL, db)));
  return makeModel(data.cube, data.races, "Published data.");
}

beforeEach(() => {
  forgetChoices();
  const { document, window } = parseHTML("<main></main>");
  Object.assign(globalThis, { document, window });
});

const show = (hash: string, m = model()) => {
  const out = document.createElement("div");
  out.append(...browseView(m, hash, () => undefined, document.createElement("div")));
  return out;
};
const texts = (root: ParentNode, selector: string) => Array.from(root.querySelectorAll(selector)).map((e) => e.textContent);
const cells = (table: Element) => Array.from(table.querySelectorAll("tr")).map((r) => Array.from(r.querySelectorAll("td")).map((c) => c.textContent));

describe("the front page", () => {
  it("counts what is held and keeps the women's results apart in the public copy", () => {
    const page = show("");
    expect(texts(page, ".figs b")).toEqual(["3", "4", "6", "3"]); // races, editions, riders (two of one name), trade teams of men and women
    expect(texts(page, ".cols strong")).toEqual(["Riders, men 2025", "Teams, men 2025", "Riders, women 2025", "Teams, women 2025"]);
    expect(page.textContent).toContain("Published data.");
  });
});

describe("the races page", () => {
  it("labels monuments and one-week stage races, and leaves a women's one-day race bare", () => {
    expect(cells(show("#races").querySelector("table")!).slice(1).map((r) => r[0])).toEqual(["Milano-Sanremo Monument", "Strade Bianche Donne ", "Tour of Guangxi GC1W"]);
  });
});

describe("a race page", () => {
  it("has the first five of every year, oldest on the left, and the 5x5 to copy", () => {
    const page = show("#race=milano-sanremo");
    expect(texts(page, ".strip .year")).toEqual(["2024", "2025"]);
    expect(texts(page.querySelectorAll(".strip > div")[0]!, "li")).toEqual(["Jan Bakker (OLD)", "Jefferson Cepeda (OLD)", "Jefferson Cepeda (NED)", "-", "-"]); // that season's team code; a national team's is the country's
    const five = Array.from(page.querySelectorAll(".card")).find((c) => c.textContent!.startsWith("5x5"))!;
    expect(texts(five, "th")).toEqual(["Rank", "2024", "2025"]);
    expect(cells(five.querySelector("table")!)[1]).toEqual(["1", "Bakker (OLD)", "Bakker (NEW)"]);
    expect(texts(five, "button")).toEqual(["Copy as Markdown"]);
    const best = Array.from(page.querySelectorAll(".card")).find((c) => c.textContent!.startsWith("Most UCI points"))!;
    expect(cells(best.querySelector("table")!)[1]).toEqual(["1", "Jan Bakker (NEW)", "Netherlands", "198", "", "", "", "99", "99"]); // the points in all, then each year; the team of the latest
  });
  it("names the team where the race was won as a team", () => {
    const page = show("#race=strade-bianche-donne-women");
    expect(texts(page.querySelector(".strip > div")!, "li")[0]).toBe("BIG BANK");
    const five = Array.from(page.querySelectorAll(".card")).find((c) => c.textContent!.startsWith("5x5"))!;
    expect(cells(five.querySelector("table")!)[1]).toEqual(["1", "BIG BANK"]);
    const latest = cells(show("").querySelector("table")!).find((r) => r[1] === "Strade Bianche Donne")!;
    expect(latest.slice(3)).toEqual(["BIG BANK"]);
  });
  it("shows the year asked for, with a stage race's lists as lines of one box, the finish first", () => {
    expect(show("#race=milano-sanremo&year=2024").querySelector("h2")!.textContent).toBe("2024");
    const page = show("#race=tour-of-guangxi");
    const button = (title: string) => page.querySelector<HTMLButtonElement>(".stages button[title='" + title + "']")!;
    const card = () => page.querySelector(".stages")!.closest(".card")!;
    const open = () => cells(card().querySelector("table")!)[1]![1];
    expect(texts(page, ".stages button.on")).toEqual(["Final"]);
    expect(open()).toBe("Jan Bakker (BIG BANK)"); // the team is in the name, not in a column
    button("Stage 1").click();
    expect(open()).toBe("Jefferson Cepeda (NEW)");
    button("GC after stage 1").click();
    expect(card().textContent).toContain("Leader: Jan Bakker");
    // a team time trial is one line per team
    button("Stage 2").click();
    expect(cells(card().querySelector("table")!).slice(1)).toEqual([["1", "BIG BANK", "4:00:00", "99", "Jan Bakker, Piet Smit (4:00:09)"]]);
    expect(cells(show("#rider=piet-smit").querySelectorAll("table")[1]!)[1]![3]).toBe("1 (team)");
    // the overall of a stage race is named in a rider's results, a one-day race needs no label
    const results = cells(show("#rider=jan-bakker").querySelectorAll("table")[1]!);
    // with a standings file: what was scored on the stage, also below the places listed, and sums that do not add up
    const m = model();
    const jersey = (rows: [string, number][], today: Record<string, number>) => ({ rows, today });
    m.standings = { "30": { "1": { mountains: jersey([["BAKKER Jan", 5], ["Magnus Unknown", 2]], {}) }, "2": { mountains: jersey([["BAKKER Jan", 9], ["Magnus Unknown", 2]], { "BAKKER Jan": 3, "CEPEDA Jefferson": 1 }) } } };
    const gathered = show("#race=tour-of-guangxi", m);
    gathered.querySelector<HTMLButtonElement>(".stages button[title='Mountains after stage 2']")!.click();
    const mountains = gathered.querySelector(".stages")!.closest(".card")!;
    expect(cells(mountains.querySelector("table")!).slice(1)).toEqual([["1", "Jan Bakker (BIG BANK)", "+3", "9"], ["2", "Magnus Unknown", "", "2"]]);
    expect(mountains.textContent).toContain("Also scored on stage 2, below these places: Jefferson Cepeda (NEW) +1");
    expect(mountains.textContent).toContain("do not add up for Jan Bakker: 5 after stage 1, 3 on stage 2, 9 listed");
    // where a source has no standings, the line still names who held the jersey
    m.standings["30"]!["1"]!.holders = { points: "CEPEDA Jefferson" };
    const held = show("#race=tour-of-guangxi", m);
    held.querySelector<HTMLButtonElement>(".stages button[title='Points after stage 1']")!.click();
    expect(held.querySelector(".stages")!.closest(".card")!.textContent).toContain("Jersey: Jefferson Cepeda (NEW)");
    expect(results.find((r) => r[1] === "Tour of Guangxi")![2]).toBe("GC");
    expect(results.find((r) => r[1] === "Milano-Sanremo")![2]).toBe("");
  });
});

describe("a team page", () => {
  it("keeps a renamed team as one, with the earlier name and the ranking figure", () => {
    const page = show("#team=new-sponsor");
    expect(page.querySelector("h1")!.textContent).toBe("NEW SPONSOR");
    expect(page.textContent).toContain("Earlier: OLD SPONSOR (2024)");
    expect(texts(page, ".years a")).toEqual(["2025", "2024"]);
    // in a result the team is its code, with the name of that season on hover
    const then = show("#race=milano-sanremo&year=2024").querySelector(".card td a[title='OLD SPONSOR']")!;
    expect([then.textContent, then.getAttribute("title")]).toEqual(["OLD", "OLD SPONSOR"]);
    expect(page.textContent).toContain("in the UCI team ranking on 19 Oct 2025, 1,200 points");
    expect(page.querySelectorAll("svg")).toHaveLength(2); // the points per week, per year and running
    expect(texts(page, ".figs b")).toContain("27.0"); // two riders, 25 and 29
    expect(cells(page.querySelector("table")!)[1]!.slice(0, 3)).toEqual(["Jefferson Cepeda (NEW)", "Ecuador", "29"]);
  });
});

describe("riders", () => {
  it("gives two riders with one name a page each, told apart by their ages", () => {
    const m = model();
    const both = m.index.riders.filter((r) => r.name === "Jefferson Cepeda");
    expect(both.map((r) => r.born)).toEqual([1996, 2004]);
    expect(both.map((r) => r.slug)).toEqual(["jefferson-cepeda", "jefferson-cepeda-2004"]);
    const page = show("#rider=jefferson-cepeda", m);
    // the seasons run across, oldest first; the stage win is not a race win
    const seasons = page.querySelector("table")!;
    expect(texts(seasons, "th")).toEqual(["", "2024", "2025"]);
    expect(cells(seasons).slice(1).map((r) => [r[0], r[2]])).toEqual([["Team", "NEW"], ["Age", "29"], ["Wins", "0"], ["Points", "197"]]);
    expect(texts(page, "h2")).toEqual(["Results, 2025", "Results, 2024"]);
    // a team time trial win counts for every rider of the team
    expect(cells(show("#rider=eva-jansen", m).querySelector("table")!)[3]).toEqual(["Wins", "1"]);
    // and once for the team, however many riders carry it
    expect(show("#team=big-bank-women", m).querySelector(".figs")!.textContent).toContain("1race wins");
  });
});

describe("the search", () => {
  it("finds a team by an earlier name and says when nothing matches", () => {
    expect(texts(show("#find=old+sponsor"), ".found a")).toEqual(["NEW SPONSOR"]);
    expect(show("#find=zzz").textContent).toContain("Nothing by that name.");
    expect(show("#race=nothing").querySelector("h1")!.textContent).toBe("Not found");
  });
});
