import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import {
  CONTINENTS,
  LINK_LABELS,
  ageOf,
  ageTableMarkdown,
  averageAge,
  buildIndex,
  continentOf,
  countryOf,
  finalClassification,
  fiveByFiveMarkdown,
  fiveMatrix,
  isFinal,
  isoWeek,
  linksMarkdown,
  partName,
  raceAgeByYear,
  sumPoints,
  teamCode,
  teamLines,
  topRiders,
  weeklyMarkdown,
  weeksByYear,
  wins,
} from "../../core";
import type { Category, Cube, Entry, Index, RaceRecord, ResultClassification, ResultRow, Rider, Team, TeamWeeks } from "../../core";
import { normName } from "../../core/thread-match";
import { loadResults, openDatabase, publicInfo } from "../../db";
import { weekCharts } from "../charts";
import { $, copy, el, tick } from "../dom";
import type { Store } from "../store";

/**
 * The front of the site: races, teams and riders, one page that draws what the address asks for.
 * #race=<slug>&year=…, #team=<slug>&season=…, #rider=<slug>, #races, #teams, #riders, #find=<words>.
 * Nothing is changed here.
 */

/** Standings after each stage, from a standings.json beside the page if there is one (the site has none); riders as UCI writes them. */
type Jersey = { rows: [string, number][]; today: Record<string, number> };
type AfterStage = { gc?: [string, string][]; mountains?: Jersey; points?: Jersey; holders?: { mountains?: string; points?: string } };
export type Standings = Record<string, Record<string, AfterStage>>;

export interface Model {
  cube: Cube;
  index: Index;
  source: string; // where the data is from, in words
  standings?: Standings;
}

const LIMIT = 200;
const WORLD_TOUR = /UWT|WWT/;
const WT_AND_PRO = /UWT|WWT|Pro/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CATEGORIES: [string, string][] = [["ME", "Men"], ["WE", "Women"]];
// the data has no field for these two sets; the Monuments count for men and women, the Grand Tours for men
const MONUMENTS = ["Milano-Sanremo", "Milano-Sanremo Donne", "Ronde van Vlaanderen", "Paris-Roubaix", "Paris-Roubaix Femmes", "Liège-Bastogne-Liège", "Liège-Bastogne-Liège Femmes", "Il Lombardia"];
const GRAND_TOURS = ["Giro d'Italia", "Tour de France", "Vuelta a España"];

/** The label r/peloton puts on a race: Monument, a three-week GC, or a one-week GC (the other World Tour stage races). */
function raceTag(r: RaceRecord): string {
  if (MONUMENTS.includes(r.name)) return "Monument";
  if (r.category === "ME" && GRAND_TOURS.includes(r.name)) return "GC3W";
  return /^2\.(UWT|WWT)$/.test(r.class ?? "") ? "GC1W" : "";
}

export function makeModel(cube: Cube, races: RaceRecord[], source: string): Model {
  return { cube, index: buildIndex(cube, races), source };
}

// ---------- small pieces ----------

const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
/** "2026-05-09" -> "9 May"; with the year when asked for. */
const day = (d: string, withYear = false) => (d.length < 10 ? d : Number(d.slice(8, 10)) + " " + MONTHS[Number(d.slice(5, 7)) - 1] + (withYear ? " " + d.slice(0, 4) : ""));
const span = (years: number[]) => {
  const low = Math.min(...years);
  const high = Math.max(...years);
  return low === high ? String(low) : low + " to " + high;
};
const unique = <T>(xs: T[]) => [...new Set(xs)];
const address = (kind: string, slug: string, extra: Record<string, string | number> = {}) => "#" + new URLSearchParams({ [kind]: slug, ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, String(v)])) });
const link = (href: string, text: string) => el("a", { href, textContent: text });
const raceName = (r: RaceRecord) => r.name + (r.category === "WE" ? " (women)" : "");
const raceLink = (r: RaceRecord, year?: number) => link(address("race", r.slug, year ? { year } : {}), r.name);
const riderLink = (r: Rider) => link(address("rider", r.slug), r.name);
/** A rider's name tag: the name, and behind it the team ridden for, under its code where it has one. */
const codedRider = (e: Entry) => {
  const team = teamCell(e);
  return el("span", {}, riderLink(e.rider), ...(team ? [" (", team, ")"] : []));
};
/** The name tag in a list over several results: the trade team of the newest one. */
const tagged = (newestFirst: Entry[]) => codedRider(newestFirst.find((e) => e.team && !e.country) ?? newestFirst[0]!);
/** A link to a team, under the name it had in that season. */
const teamLink = (t: Team | undefined, season?: number) => (t ? link(address("team", t.slug, season ? { season } : {}), t.names.find((n) => n.years.includes(season!))?.name ?? t.name) : "");
const nationName = (code: string) => countryOf(code)?.name ?? code;
const note = (text: string) => el("p", { class: "mut", textContent: text });

type Cell = Node | string | number;
/** A table; numbers are written with separators and set to the right. */
function table(head: string[], rows: Cell[][]): HTMLElement {
  const t = el("table", { class: "queue" });
  t.append(el("tr", {}, ...head.map((h) => el("th", { textContent: h }))));
  for (const r of rows) t.append(el("tr", {}, ...r.map((c) => (typeof c === "number" ? el("td", { class: "n", textContent: num(c) }) : el("td", {}, c)))));
  return el("div", { class: "wide" }, t);
}

/** A table with years across the top: it slides sideways rather than folding its cells. */
function yearTable(head: string[], rows: Cell[][]): HTMLElement {
  const t = table(head, rows);
  t.classList.add("oneline");
  return t;
}

function box(title: string, content: Node, markdown?: string): HTMLElement {
  const head = el("div", { class: "row" }, el("strong", { textContent: title }));
  if (markdown) {
    const button = el("button", { textContent: "Copy as Markdown", type: "button" });
    button.onclick = () => copy(markdown, button);
    head.append(button);
  }
  return el("div", { class: "card" }, head, content);
}

function picker(label: string, options: [string, string][], current: string, onPick: (value: string) => void): HTMLElement {
  const select = el("select");
  for (const [value, text] of options) {
    const o = el("option", { value, textContent: text });
    if (value === current) o.setAttribute("selected", "");
    select.append(o);
  }
  select.onchange = () => onPick(select.value);
  return el("label", {}, label + " ", select);
}

const figures = (items: [number | string, string][]) => el("div", { class: "figs" }, ...items.map(([n, label]) => el("div", {}, el("b", { textContent: typeof n === "number" ? num(n) : n }), el("span", { textContent: label }))));

/** Buttons to choose a season or a year; each is an address, so the browser's Back works. */
const tabs = (values: number[], current: number, href: (v: number) => string) => el("div", { class: "years" }, ...values.map((v) => el("a", { href: href(v), textContent: String(v), class: v === current ? "on" : "" })));

/** Points, riders or teams added up over result lines, the most points first. */
function ranked<T>(entries: Entry[], of: (e: Entry) => T | undefined): { who: T; entries: Entry[]; points: number }[] {
  const by = new Map<T, Entry[]>();
  for (const e of entries) {
    const who = of(e);
    if (who === undefined) continue;
    const list = by.get(who);
    if (list) list.push(e);
    else by.set(who, [e]);
  }
  return [...by].map(([who, list]) => ({ who, entries: list, points: sumPoints(list) })).sort((a, b) => b.points - a.points);
}

/** The editions that have a result, newest first, with the classification that names the winner. */
function editions(model: Model, races: RaceRecord[]) {
  const raceOf = new Map(races.flatMap((r) => r.uciIds.map((id) => [id, r] as const)));
  return (model.cube.raceResults ?? [])
    .flatMap((result) => {
      const race = raceOf.get(result.uciId);
      const final = race && finalClassification(result.classifications);
      return final ? [{ race: race!, result, final, day: final.date ?? result.start ?? String(result.year) }] : [];
    })
    .sort((a, b) => b.day.localeCompare(a.day));
}

const winnerOf = (model: Model, uciId: number, c: ResultClassification) => model.index.entries.find((e) => e.result.uciId === uciId && e.classification === c && e.row.rank === 1);

/** Who to name for a place: the rider, or the team where the race was won as a team. */
const winnerName = (e: Entry) => (e.teamPlace === undefined ? codedRider(e) : teamCell(e) || e.row.nation);

// ---------- the front page ----------

function home(model: Model): Node[] {
  const { index } = model;
  const all = editions(model, index.races);
  if (!all.length) return [el("h1", { textContent: "No results yet" }), note("No published data was found. Open the Collect page to gather your own.")];
  const years = unique(all.map((e) => e.result.year));
  const season = Math.max(...years);
  const latest = all.slice(0, 15).map((e) => {
    const w = winnerOf(model, e.result.uciId, e.final);
    return [day(e.day, true), raceLink(e.race, e.result.year), e.race.category === "WE" ? "women" : "men", w ? winnerName(w) : ""];
  });
  const thisSeason = index.entries.filter((e) => e.result.year === season);
  const leaders = CATEGORIES.map(([category, label]) => {
    const mine = thisSeason.filter((e) => e.race.category === category);
    return el(
      "div",
      {},
      box("Riders, " + label.toLowerCase() + " " + season, table(["", "Rider", "Points"], ranked(mine, (e) => e.rider).slice(0, 10).map((x, i) => [i + 1, tagged(x.entries), x.points]))),
      box("Teams, " + label.toLowerCase() + " " + season, table(["", "Team", "Points"], ranked(mine, (e) => e.team).slice(0, 10).map((x, i) => [i + 1, teamLink(x.who, season), x.points]))),
    );
  });
  return [
    el("h1", { class: "big", textContent: "Road cycling results, " + span(years) }),
    figures([[index.races.length, "races"], [all.length, "editions"], [index.riders.length, "riders"], [index.teams.filter((t) => !t.national).length, "teams"]]),
    el("h2", { textContent: "Latest races" }),
    table(["Date", "Race", "", "Winner"], latest),
    el("h2", { textContent: "Most points in " + season }),
    el("div", { class: "cols" }, ...leaders),
  ];
}

// ---------- the lists ----------

function raceList(model: Model, p: URLSearchParams, go: (hash: string) => void): Node[] {
  const cat = p.get("cat") ?? "all";
  const cls = p.get("class") ?? "wt";
  const continent = p.get("continent") ?? "all";
  const set = (key: string) => (value: string) => {
    p.set(key, value);
    go("#" + p);
  };
  const all = editions(model, model.index.races);
  const results = el("div");
  const search = el("input", { type: "search", placeholder: "any of its names", value: p.get("q") ?? "" });
  const draw = () => {
    const q = normName(search.value ?? "");
    const rows = model.index.races
      .filter((r) => (cat === "all" || r.category === cat) && (cls === "all" || (cls === "wt" ? WORLD_TOUR : WT_AND_PRO).test(r.class ?? "")) && (continent === "all" || continentOf(r.country) === continent))
      .filter((r) => !q || normName(r.name).includes(q) || r.names.some((n) => normName(n.name).includes(q)))
      .map((r) => ({ race: r, done: all.filter((e) => e.race === r) }))
      .filter((x) => x.done.length)
      .sort((a, b) => a.race.name.localeCompare(b.race.name) || a.race.category.localeCompare(b.race.category));
    results.replaceChildren(
      note(rows.length + " race" + (rows.length === 1 ? "" : "s") + (rows.length > LIMIT ? " (the first " + LIMIT + " are shown: narrow it down)" : "") + "."),
      table(
        ["Race", "", "Class", "Country", "Results", "Latest winner"],
        rows.slice(0, LIMIT).map(({ race, done }) => {
          const w = winnerOf(model, done[0]!.result.uciId, done[0]!.final);
          return [el("span", {}, raceLink(race), " ", el("sup", { textContent: raceTag(race) })), race.category === "WE" ? "women" : "men", race.class ?? "", countryOf(race.country)?.name ?? race.country ?? "", span(done.map((e) => e.result.year)) + " (" + done.length + ")", w ? winnerName(w) : ""];
        }),
      ),
    );
  };
  search.oninput = draw;
  draw();
  return [
    el("h1", { textContent: "Races" }),
    el(
      "div",
      { class: "row" },
      picker("Category", [["all", "Both"], ...CATEGORIES], cat, set("cat")),
      picker("Class", [["wt", "World Tour"], ["pro", "World Tour and ProSeries"], ["all", "All classes"]], cls, set("class")),
      picker("Continent", [["all", "Everywhere"], ...CONTINENTS.map((c): [string, string] => [c, c])], continent, set("continent")),
      el("label", {}, "Search ", search),
    ),
    results,
  ];
}

/** The filters shared by the team and the rider list: category and season, kept in the address. */
function seasonFilters(model: Model, p: URLSearchParams, go: (hash: string) => void) {
  const cat = (p.get("cat") ?? "ME") as Category;
  const mine = model.index.entries.filter((e) => e.race.category === cat);
  const seasons = unique(mine.map((e) => e.result.year)).sort((a, b) => b - a);
  const season = Number(p.get("season")) || seasons[0]!;
  const set = (key: string) => (value: string) => {
    p.set(key, value);
    go("#" + p);
  };
  const controls = [picker("Category", CATEGORIES, cat, set("cat")), picker("Season", seasons.map((y): [string, string] => [String(y), String(y)]), String(season), set("season"))];
  return { cat, season, entries: mine.filter((e) => e.result.year === season), controls, set };
}

function teamList(model: Model, p: URLSearchParams, go: (hash: string) => void): Node[] {
  const { season, entries, controls, set } = seasonFilters(model, p, go);
  const kind = p.get("kind") ?? "trade";
  const rows = ranked(entries, (e) => (kind === "national" ? e.country : e.team));
  return [
    el("h1", { textContent: "Teams" }),
    el("div", { class: "row" }, ...controls, picker("Teams", [["trade", "Trade teams"], ["national", "National teams"]], kind, set("kind"))),
    note("Points in the results held here, not the UCI ranking. A rider's points for the national team count for the rider's own team too."),
    table(["", "Team", "Riders", "Wins", "Points"], rows.map((x, i) => [i + 1, teamLink(x.who, season), unique(x.entries.map((e) => e.rider)).length, wins(x.entries), x.points])),
  ];
}

function riderList(model: Model, p: URLSearchParams, go: (hash: string) => void): Node[] {
  const { season, entries, controls } = seasonFilters(model, p, go);
  const all = ranked(entries, (e) => e.rider).map((x, i) => ({ ...x, place: i + 1 }));
  const results = el("div");
  const search = el("input", { type: "search", placeholder: "name", value: p.get("q") ?? "" });
  const draw = () => {
    const q = normName(search.value ?? "");
    const rows = all.filter((x) => !q || normName(x.who.name).includes(q));
    results.replaceChildren(
      note(rows.length + " riders" + (rows.length > LIMIT ? " (the first " + LIMIT + " are shown: search by name)" : "") + "."),
      table(["", "Rider", "Nation", "Age", "Wins", "Points"], rows.slice(0, LIMIT).map((x) => [x.place, tagged(x.entries), nationName(x.who.nation), ageOf(x.entries) ?? "", wins(x.entries), x.points])),
    );
  };
  search.oninput = draw;
  draw();
  return [el("h1", { textContent: "Riders" }), el("div", { class: "row" }, ...controls, el("label", {}, "Search ", search)), results];
}

function find(model: Model, words: string): Node[] {
  const q = normName(words);
  const head = el("h1", { textContent: "Search: " + words });
  if (!q) return [head, note("Write the name of a race, a team or a rider.")];
  const has = (s: string) => normName(s).includes(q);
  const races = model.index.races.filter((r) => has(r.name) || r.names.some((n) => has(n.name)));
  const teams = model.index.teams.filter((t) => has(t.name) || t.names.some((n) => has(n.name)));
  const riders = model.index.riders.filter((r) => has(r.name));
  const part = (title: string, items: Node[]) =>
    items.length ? [el("h2", { textContent: title + " (" + items.length + ")" }), el("ul", { class: "found" }, ...items.slice(0, 50).map((i) => el("li", {}, i)))] : [];
  const out = [
    ...part("Races", races.map((r) => el("span", {}, link(address("race", r.slug), raceName(r)), " " + span(r.years)))),
    ...part("Teams", teams.map((t) => el("span", {}, link(address("team", t.slug), t.name), t.category === "WE" ? " (women)" : ""))),
    ...part("Riders", riders.map((r) => el("span", {}, tagged(r.entries), " " + nationName(r.nation)))),
  ];
  return [head, ...(out.length ? out : [note("Nothing by that name.")])];
}

// ---------- one race ----------

/** Every year's first five side by side, the oldest on the left; slide it with the buttons, a finger or the mouse. */
function podiums(model: Model, race: RaceRecord, done: ReturnType<typeof editions>, shown: number): HTMLElement {
  const strip = el(
    "div",
    { class: "strip" },
    ...[...done].reverse().map((e) => {
      const places = [1, 2, 3, 4, 5].map((place) => {
        const x = model.index.entries.find((y) => y.result === e.result && y.classification === e.final && y.row.rank === place);
        return el("li", {}, x ? winnerName(x) : "-");
      });
      return el("div", { class: e.result.year === shown ? "on" : "" }, el("a", { class: "year", href: address("race", race.slug, { year: e.result.year }), textContent: String(e.result.year) }), el("ol", {}, ...places));
    }),
  );
  return slider(strip, "Older years", "Newer years");
}

/** A strip that slides sideways: with its two buttons, a finger or the mouse. */
function slider(strip: HTMLElement, back: string, on: string): HTMLElement {
  const slide = (way: number) => strip.scrollBy?.({ left: way * strip.clientWidth * 0.8, behavior: "smooth" });
  const left = el("button", { type: "button", textContent: "‹", title: back });
  const right = el("button", { type: "button", textContent: "›", title: on });
  left.onclick = () => slide(-1);
  right.onclick = () => slide(1);
  // dragging with the mouse; a drag must not follow the link it ends on
  let from: number | undefined;
  let moved = false;
  strip.onpointerdown = (ev) => {
    moved = false;
    if (ev.pointerType === "mouse") from = ev.clientX + strip.scrollLeft;
  };
  strip.onpointermove = (ev) => {
    if (from === undefined) return;
    if (ev.buttons !== 1) return void (from = undefined);
    if (Math.abs(from - strip.scrollLeft - ev.clientX) > 5) moved = true;
    if (moved) strip.scrollLeft = from - ev.clientX;
  };
  strip.onpointerup = () => (from = undefined);
  strip.ondragstart = () => false;
  // capture, so that a tab under the pointer is not pressed either
  strip.addEventListener(
    "click",
    (ev) => {
      if (!moved) return;
      ev.preventDefault();
      ev.stopPropagation();
    },
    true,
  );
  return el("div", { class: "podiums" }, left, strip, right);
}

/** The team in a result table: its short code with the full name on hover, or the full name where there is no code. */
function teamCell(e: Entry): Node | string {
  const a = teamLink(e.country ?? e.team, e.result.year);
  if (!a) return e.row.team;
  const code = teamCode(e);
  if (code) Object.assign(a, { title: a.textContent, textContent: code });
  return a;
}

function teamTable(lines: Entry[][]): HTMLElement {
  return table(
    ["Place", "Team", "Time", "Points each", "Riders"],
    lines.map((riders) => {
      const first = riders[0]!;
      const names = riders.flatMap((e, i) => [i ? ", " : "", riderLink(e.rider), e.row.result === first.row.result ? "" : " (" + e.row.result + ")"]);
      return [first.row.rank ?? "", teamCell(first) || first.row.nation, first.row.result, first.row.points, el("span", {}, ...names)];
    }),
  );
}

function resultTable(entries: Entry[]): HTMLElement {
  const lines = teamLines(entries);
  if (lines) return teamTable(lines);
  const rows = [...entries].sort((a, b) => (a.row.rank ?? 1e9) - (b.row.rank ?? 1e9));
  return table(["Place", "Rider", "Nation", "Time or result", "Points"], rows.map((e) => [e.row.rank ?? "", codedRider(e), e.row.nation, e.row.result, e.row.points]));
}

/** A stage's result and, where only the data has it, who led the race after it. */
type Stage = { list?: ResultClassification; leader?: ResultClassification };

/**
 * A stage race's lists: a line each for the stages, GC, mountains and points, a column for every stage
 * (the prologue is 0) and one for the finish.
 */
function stageGrid(model: Model, e: ReturnType<typeof editions>[number], stages: Map<number, Stage>, overall: ResultClassification[]): HTMLElement {
  const { result, final } = e;
  const after = model.standings?.[result.uciId] ?? {};
  const mine = model.index.entries.filter((x) => x.result === result);
  const listOf = (c: ResultClassification) => resultTable(mine.filter((x) => x.classification === c));
  // a rider of the standings, as this edition or else this season has them
  const held = (name: string) => {
    const same = (x: Entry) => x.row.rider === name && x.race.category === e.race.category;
    return mine.find(same) ?? model.index.entries.find((x) => x.result.year === result.year && same(x));
  };
  const rider = (name: string) => {
    const x = held(name);
    return x ? codedRider(x) : name;
  };
  const gcTable = (rows: [string, string][]): Node[] => [
    table(["Place", "Rider", "Time"], rows.map(([name, time], i) => [i + 1, rider(name), time])),
    note("From Wikipedia (CC BY-SA)."),
  ];
  const jerseyTable = (n: number, key: "mountains" | "points"): Node[] => {
    const { rows, today } = after[n]![key]!;
    const before = new Map(after[n - 1]?.[key]?.rows);
    const below = Object.entries(today)
      .filter(([name]) => !rows.some((r) => r[0] === name))
      .sort((a, b) => b[1] - a[1]);
    const wrong = rows.filter(([name, total]) => before.has(name) && before.get(name)! + (today[name] ?? 0) !== total);
    return [
      table(
        ["Place", "Rider", "On stage " + n, "Total"],
        rows.map(([name, total], i) => [i + 1, rider(name), today[name] ? "+" + today[name] : "", total]),
      ),
      ...(below.length ? [el("p", {}, "Also scored on stage " + n + ", below these places: ", ...below.flatMap(([name, points], i) => [i ? ", " : "", rider(name), " +" + points]))] : []),
      ...wrong.map(([name, total]) => note("The source's figures do not add up for " + (held(name)?.rider.name ?? name) + ": " + before.get(name) + " after stage " + (n - 1) + ", " + (today[name] ?? 0) + " on stage " + n + ", " + total + " listed.")),
      note("From CyclingStage.com, which lists the leaders only."),
    ];
  };

  const lines = ["Stages", "GC", "Mountains", "Points"];
  const jerseys = [undefined, final, overall.find((c) => /mountain/i.test(c.label)), overall.find((c) => /points/i.test(c.label))];
  const cell = (line: number, n: number): (() => Node[]) | undefined => {
    const stage = stages.get(n);
    if (line === 0) return stage?.list && (() => [listOf(stage.list!)]);
    if (line === 1) {
      const gc = after[n]?.gc;
      if (gc) return () => gcTable(gc);
      return stage?.leader && (() => [el("p", {}, "Leader: ", codedRider(mine.find((x) => x.classification === stage.leader)!))]);
    }
    const key = line === 2 ? "mountains" : "points";
    if (after[n]?.[key]) return () => jerseyTable(n, key);
    const holder = after[n]?.holders?.[key];
    return holder ? () => [el("p", {}, "Jersey: ", rider(holder)), note("From Wikipedia (CC BY-SA). No totals for this stage.")] : undefined;
  };
  const columns = [...new Set([...stages.keys(), ...Object.keys(after).map(Number)])]
    .sort((a, b) => a - b)
    .map((n) => ({ text: n ? String(n) : "P", heading: (line: number) => (line ? lines[line] + " after " : "") + (n ? (line ? "stage " : "Stage ") + n : line ? "the prologue" : "Prologue"), cell: (line: number) => cell(line, n) }));
  columns.push({ text: "Final", heading: (line: number) => lines[line] + ", final", cell: (line: number) => jerseys[line] && (() => [listOf(jerseys[line]!)]) });

  const panel = el("div");
  let chosen: HTMLElement | undefined;
  const show = (button: HTMLElement, heading: string, content: () => Node[]) => {
    chosen?.classList.remove("on");
    (chosen = button).classList.add("on");
    panel.replaceChildren(el("p", {}, el("strong", { textContent: heading })), ...content());
  };
  const strip = el("div", { class: "strip parts stages" }, ...lines.map((l) => el("span", { textContent: l })));
  for (const column of columns) {
    lines.forEach((_, line) => {
      const content = column.cell(line);
      if (!content) return void strip.append(el("span"));
      const button = el("button", { type: "button", textContent: column.text, title: column.heading(line) });
      button.onclick = () => show(button, column.heading(line), content);
      strip.append(button);
      if (line === 1 && column.text === "Final") show(button, column.heading(line), content); // the result of the race, to begin with
    });
  }
  return el("div", { class: "card" }, slider(strip, "Earlier stages", "Later stages"), panel);
}

/** One edition's lists in one box: for a stage race the grid, else a tab for each list. */
function edition(model: Model, e: ReturnType<typeof editions>[number]): Node[] {
  const { result, final } = e;
  const mine = model.index.entries.filter((x) => x.result === result);
  const listOf = (c: ResultClassification) => resultTable(mine.filter((x) => x.classification === c));
  const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
  const stages = new Map<number, Stage>();
  const overall: ResultClassification[] = [];
  for (const c of result.classifications.filter((c) => c.rows.length)) {
    const [, led, stage, number] = /^(leader after )?(stage (\d+)|prologue)$/.exec(partName(c, result)) ?? [];
    if (stage) stages.set(Number(number ?? 0), { ...stages.get(Number(number ?? 0)), [led ? "leader" : "list"]: c });
    else overall.push(c);
  }
  const rank = (c: ResultClassification) => (c === final ? 0 : isFinal(c, result.classifications.length) ? 1 : 2);
  const title = (c: ResultClassification) => {
    const part = partName(c, result);
    return part === "mountain classification" ? "Mountains" : part ? capital(part.replace(/ classification$/, "")) : "Result";
  };
  const tabbed = stages.size ? [] : overall.sort((a, b) => rank(a) - rank(b)).map((c) => ({ title: title(c), content: (): Node[] => [listOf(c)] }));
  const panel = el("div");
  const buttons = tabbed.map((t) => el("button", { type: "button", textContent: t.title }));
  const pick = (chosen: number) => {
    panel.replaceChildren(...tabbed[chosen]!.content());
    buttons.forEach((b, i) => b.classList.toggle("on", i === chosen));
  };
  buttons.forEach((b, i) => (b.onclick = () => pick(i)));
  if (tabbed.length) pick(0);
  const lists = stages.size
    ? stageGrid(model, e, stages, overall)
    : tabbed.length > 1
      ? el("div", { class: "card" }, slider(el("div", { class: "strip parts" }, ...buttons), "Earlier tabs", "Later tabs"), panel)
      : box(tabbed[0]!.title, panel);
  const held = "Only the places that gave UCI points are held" + (model.standings?.[result.uciId] ? ", except in the standings after each stage" : "") + ".";
  return [el("h2", { textContent: String(result.year) }), note(day(e.day, true) + ", " + result.name + (result.class ? ", " + result.class : "") + ". " + held), lists];
}

function fiveBox(model: Model, race: RaceRecord, redraw: () => void): Node[] {
  const five = topRiders(model.cube, race);
  const entryOf = new Map(model.index.entries.filter((e) => e.race === race).map((e) => [e.row, e]));
  const opts = {
    yearsAsRows: tick("fivelayout") === "rows",
    fullNames: tick("fivenames") === "full",
    teamCode: (w: ResultRow) => {
      const e = entryOf.get(w);
      return e && teamCode(e);
    },
    asTeam: (w: ResultRow) => {
      const e = entryOf.get(w);
      return e?.teamPlace === undefined ? undefined : (teamCode(e) ?? (e.row.team || e.row.nation));
    },
  };
  // years as columns run oldest to newest on the page; the copied table keeps the threads' order, newest first
  const matrix = fiveMatrix(opts.yearsAsRows ? five : [...five].reverse(), 5, opts);
  const grid = yearTable(matrix[0]!, matrix.slice(1));
  const set = (key: string) => (value: string) => {
    tick(key, value);
    redraw();
  };
  const controls = el(
    "div",
    { class: "row" },
    picker("Layout", [["cols", "Places as rows, years as columns"], ["rows", "Years as rows"]], opts.yearsAsRows ? "rows" : "cols", set("fivelayout")),
    picker("Names", [["surname", "Surnames"], ["full", "Full names"]], opts.fullNames ? "full" : "surname", set("fivenames")),
  );
  const missing = five.filter((r) => r.missing.length).length;
  return [
    box("5x5: the top five of the last " + five.length + " edition" + (five.length === 1 ? "" : "s"), el("div", {}, controls, grid), fiveByFiveMarkdown(five, 5, opts)),
    ...(missing ? [note(missing + " edition" + (missing === 1 ? " lacks" : "s lack") + " some of the first five places in the data (shown as -).")] : []),
  ];
}

/** The ten riders with the most UCI points from one race in the last five seasons, stages and jerseys included. */
function bestBox(model: Model, race: RaceRecord): Node[] {
  const to = model.index.entries[0]!.result.year;
  const mine = model.index.entries.filter((e) => e.race === race && e.result.year > to - 5);
  if (!mine.length) return [];
  const rows = ranked(mine, (e) => e.rider).slice(0, 10);
  const years = [4, 3, 2, 1, 0].map((back) => to - back);
  const inYear = (entries: Entry[], year: number) => {
    const then = entries.filter((e) => e.result.year === year);
    return then.length ? sumPoints(then) : "";
  };
  const list = yearTable(["", "Rider", "Nation", "Total", ...years.map(String)], rows.map((x, i) => [i + 1, codedRider(x.entries[0]!), nationName(x.who.nation), x.points, ...years.map((y) => inYear(x.entries, y))]));
  return [box("Most UCI points in this race, " + years[0] + " to " + to, list)];
}

function racePage(model: Model, race: RaceRecord, p: URLSearchParams, redraw: () => void): Node[] {
  const done = editions(model, [race]);
  const years = done.map((e) => e.result.year);
  const shown = done.find((e) => e.result.year === Number(p.get("year"))) ?? done[0]!;
  const country = countryOf(race.country);
  const ages = raceAgeByYear(model.cube, race);
  const scorers = unique(ages.map((a) => a.riders)); // the title names the number when every year has the same
  const links = race.links.flatMap((l, i) => [...(i ? [" / "] : []), el("a", { href: l.url, target: "_blank", rel: "noopener", textContent: l.label ?? LINK_LABELS[l.kind] })]);
  return [
    el("h1", { class: "big", textContent: race.name }),
    note([country?.name, race.category === "WE" ? "women" : "men", race.class, done.length + " edition" + (done.length === 1 ? "" : "s") + " with results, " + span(years)].filter(Boolean).join(" · ")),
    podiums(model, race, done, shown.result.year),
    ...bestBox(model, race),
    ...edition(model, shown),
    el("h2", { textContent: "About the race" }),
    ...fiveBox(model, race, redraw),
    ...(ages.length
      ? [box("Average age of the " + (scorers.length === 1 ? scorers[0] + " " : "") + "point-scoring riders", yearTable(["", ...ages.map((a) => a.label)], [["Average age", ...ages.map((a) => a.average.toFixed(1))], ["Riders", ...ages.map((a) => String(a.riders))]]), ageTableMarkdown(ages))]
      : []),
    box("Names", el("p", { textContent: "As UCI wrote it: " + race.names.map((n) => n.name + " (" + span(n.years) + ")").join("; ") + "." })),
    ...(race.links.length ? [box("Links", el("p", {}, ...links), linksMarkdown(race.links))] : []),
  ];
}

// ---------- one team ----------

function teamPage(model: Model, team: Team, p: URLSearchParams, tip: HTMLElement): Node[] {
  const seasons = unique(team.entries.map((e) => e.result.year)).sort((a, b) => b - a);
  const season = seasons.includes(Number(p.get("season"))) ? Number(p.get("season")) : seasons[0]!;
  const mine = team.entries.filter((e) => e.result.year === season);
  const before = team.entries.filter((e) => e.result.year === season - 1);
  const riders = ranked(mine, (e) => e.rider);
  const age = averageAge(riders.map((x) => ({ age: ageOf(x.entries) })));
  const tiles: [number | string, string][] = [
    [sumPoints(mine), "points in results, " + season],
    [riders.length, "riders who scored"],
    ...(age ? [[age.toFixed(1), "average age of those riders"] as [string, string]] : []),
    [wins(mine), "race wins"],
  ];
  if (before.length) tiles.push([sumPoints(before), "points in results, " + (season - 1)]);
  const snapshot = model.cube.teamSnapshots
    .filter((s) => s.season === season && (s.category ?? "ME") === team.category)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const rank = snapshot?.teams.find((t) => t.teamId === team.teamId);
  if (rank) tiles.push([rank.rank, "in the UCI team ranking on " + day(snapshot!.date, true) + ", " + num(rank.points) + " points"]);

  const out: Node[] = [
    el("h1", { class: "big", textContent: team.name }),
    note((team.national ? "National team" : "Team") + " · " + (team.category === "WE" ? "women" : "men") + (team.names.length > 1 ? " · Earlier: " + team.names.slice(1).map((n) => n.name + " (" + span(n.years) + ")").join(", ") : "")),
    tabs(seasons, season, (v) => address("team", team.slug, { season: v })),
    figures(tiles),
    el("h2", { textContent: "Riders, " + season }),
    table(["Rider", "Nation", "Age", "Wins", "Points"], riders.map((x) => [tagged(x.entries), nationName(x.who.nation), ageOf(x.entries) ?? "", wins(x.entries), x.points])),
  ];

  // points per week: the chosen season and up to two before it
  const dated = team.entries.filter((e) => e.day.length === 10);
  const weekly: TeamWeeks = { key: team.slug, name: team.name, seasons: weeksByYear(dated.map((e) => ({ day: e.day, race: e.result.name, rider: e.rider.slug, points: e.row.points }))) };
  const years = [season - 2, season - 1, season].filter((y) => weekly.seasons.has(y));
  if (years.length) {
    const latest = years[years.length - 1]!;
    // a season still running stops at the last week with any result
    const lastWeek = Math.max(...model.index.entries.filter((e) => e.day.length === 10).map((e) => isoWeek(e.day)).filter(([y]) => y === latest).map(([, w]) => w));
    const weeks = Math.max(52, lastWeek, ...years.flatMap((y) => [...weekly.seasons.get(y)!.keys()]));
    const md = weeklyMarkdown(weekly, years);
    const button = el("button", { textContent: "Copy as Markdown", type: "button" });
    button.onclick = () => copy(md, button);
    out.push(el("h2", { textContent: "Points per week" }), ...weekCharts(weekly, years, weeks, lastWeek, tip), button);
  }

  const best = [...mine].sort((a, b) => b.row.points - a.row.points || b.day.localeCompare(a.day)).slice(0, 15);
  out.push(
    el("h2", { textContent: "Best results, " + season }),
    table(["Date", "Rider", "Race", "", "Place", "Points"], best.map((e) => [day(e.day), codedRider(e), raceLink(e.race, e.result.year), partName(e.classification, e.result), placeText(e), e.row.points])),
  );
  return out;
}

// ---------- one rider ----------

/** A place in a list of rides; in a team time trial it is the team's, on every rider of it. */
const placeText = (e: Entry) => (e.teamPlace === undefined ? String(e.row.rank ?? "") : e.teamPlace + " (team)");

function riderPage(rider: Rider): Node[] {
  const seasons = unique(rider.entries.map((e) => e.result.year)).sort((a, b) => b - a);
  const teamOf = (entries: Entry[]) => ranked(entries, (e) => e.team).sort((a, b) => b.entries.length - a.entries.length)[0]?.who;
  const ofSeason = (season: number) => rider.entries.filter((e) => e.result.year === season);
  const now = teamOf(ofSeason(seasons[0]!));
  const across = [...seasons].reverse(); // the oldest on the left, as on the race pages
  const out: Node[] = [
    el("h1", { class: "big", textContent: rider.name }),
    el("p", { class: "mut" }, [nationName(rider.nation), rider.born ? "born " + rider.born : ""].filter(Boolean).join(" · "), now ? " · " : "", teamLink(now)),
    yearTable(
      ["", ...across.map(String)],
      [
        [
          "Team",
          ...across.map((s) => {
            const team = teamOf(ofSeason(s));
            const ridden = ofSeason(s).find((e) => e.team === team && !e.country); // not a ride for the nation
            return ridden ? teamCell(ridden) : teamLink(team, s);
          }),
        ],
        ["Age", ...across.map((s) => String(ageOf(ofSeason(s)) ?? ""))],
        ["Wins", ...across.map((s) => num(wins(ofSeason(s))))],
        ["Points", ...across.map((s) => num(sumPoints(ofSeason(s))))],
      ],
    ),
  ];
  for (const season of seasons) {
    out.push(
      el("h2", { textContent: "Results, " + season }),
      table(
        ["Date", "Race", "", "Place", "Points"],
        ofSeason(season).map((e) => [day(e.day), raceLink(e.race, season), [partName(e.classification, e.result), e.country ? "for " + e.country.name : ""].filter(Boolean).join(", "), placeText(e), e.row.points]),
      ),
    );
  }
  return out;
}

// ---------- the page ----------

/** What the address asks for, as nodes. `go` changes the address; `redraw` draws this view again. */
export function browseView(model: Model, hash: string, go: (hash: string) => void, tip: HTMLElement): Node[] {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const redraw = () => go(hash);
  const missing = (what: string) => [el("h1", { textContent: "Not found" }), note("There is no " + what + " at this address. Search for it above.")];
  if (p.has("race")) {
    const race = model.index.races.find((r) => r.slug === p.get("race"));
    return race && editions(model, [race]).length ? racePage(model, race, p, redraw) : missing("race");
  }
  if (p.has("team")) {
    const team = model.index.teams.find((t) => t.slug === p.get("team"));
    return team ? teamPage(model, team, p, tip) : missing("team");
  }
  if (p.has("rider")) {
    const rider = model.index.riders.find((r) => r.slug === p.get("rider"));
    return rider ? riderPage(rider) : missing("rider");
  }
  if (p.has("find")) return find(model, p.get("find")!);
  if (p.has("races")) return raceList(model, p, go);
  if (p.has("teams")) return teamList(model, p, go);
  if (p.has("riders")) return riderList(model, p, go);
  return [...home(model), note(model.source)];
}

/** The published data file, or nothing when the site has none. */
async function published(): Promise<Model | undefined> {
  const res = await fetch("kinderkopjedb-public.sqlite").catch(() => undefined);
  if (!res?.ok) return undefined;
  const db = openDatabase(await initSqlJs(), new Uint8Array(await res.arrayBuffer()));
  const { cube, races } = loadResults(db);
  const made = publicInfo(db).made;
  return makeModel(cube, races, "Published data" + (made ? ", made " + day(made, true) : "") + ".");
}

export async function initBrowse(store: Store): Promise<void> {
  const view = $("view");
  const started = Date.now();
  const timer = setInterval(() => {
    const waited = document.getElementById("waited");
    if (waited) waited.textContent = Math.round((Date.now() - started) / 1000) + " s";
  }, 500);

  // the data in this browser is shown instead when chosen, or when nothing is published
  const hasOwn = !!store.cube.raceResults?.length;
  const useOwn = () => {
    const { cube, races } = loadResults(store.db);
    return makeModel(cube, races, "The data in this browser.");
  };
  const wantsOwn = hasOwn && tick("browsesource") === "own";
  const model = wantsOwn ? useOwn() : ((await published()) ?? useOwn());
  // only a copy on your own computer has this file
  const standings = await fetch("standings.json").catch(() => undefined);
  if (standings?.ok) model.standings = (await standings.json()) as Standings;
  clearInterval(timer);

  if (hasOwn) {
    const other = $<HTMLButtonElement>("source");
    other.textContent = wantsOwn ? "Show the published data" : "Show the data in this browser";
    other.hidden = false;
    other.onclick = () => {
      tick("browsesource", wantsOwn ? "published" : "own");
      location.reload();
    };
  }

  const tip = el("div", { class: "tip" });
  document.body.append(tip);
  const draw = () => {
    tip.style.display = "none";
    view.replaceChildren(...browseView(model, location.hash, go, tip));
    // the chosen year and the chosen list in sight: the newest and the finish are at the right-hand end
    for (const chosen of view.querySelectorAll<HTMLElement>(".strip > .on")) {
      const strip = chosen.parentElement!;
      strip.scrollLeft = chosen.offsetLeft - strip.offsetLeft - (strip.clientWidth - chosen.clientWidth) / 2;
    }
    const p = new URLSearchParams(location.hash.slice(1));
    for (const a of document.querySelectorAll<HTMLAnchorElement>("nav.top a")) {
      const kind = a.hash.slice(1); // "races", "teams", "riders"
      a.classList.toggle("active", !!kind && (p.has(kind) || p.has(kind.slice(0, -1))));
    }
    const name = view.querySelector("h1")?.textContent;
    document.title = p.size && name ? name + " · KinderkopjeDB" : "KinderkopjeDB";
  };
  const go = (hash: string) => {
    if (hash === location.hash) draw();
    else location.hash = hash;
  };
  window.addEventListener("hashchange", () => {
    draw();
    window.scrollTo(0, 0);
  });

  const form = $<HTMLFormElement>("find");
  const input = form.querySelector("input")!;
  form.onsubmit = (ev) => {
    ev.preventDefault();
    go(address("find", input.value));
  };
  // a search from one of the other pages arrives as ?q=
  const q = new URLSearchParams(location.search).get("q");
  if (q !== null) history.replaceState(null, "", location.pathname + address("find", q));
  draw();
}
