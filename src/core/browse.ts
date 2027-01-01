import type { Cube, RaceRecord, RaceResult, ResultClassification, ResultRow } from "./cube";
import type { Category } from "./dataride";
import { displayName, isFinal, ridesForCountry, teamRows } from "./stats";
import { normName } from "./thread-match";

/** The results rearranged for reading: every result line with its race, its rider and its team. */

export interface Entry {
  race: RaceRecord;
  result: RaceResult; // the edition
  classification: ResultClassification;
  row: ResultRow;
  day: string;
  rider: Rider;
  team?: Team; // the team the points count for
  country?: Team; // the national team, when the rider rode for the country
  teamPlace?: number; // in a team time trial: the team's place
}

export interface Rider {
  slug: string;
  name: string;
  category: Category;
  nation: string; // on the newest result
  born?: number;
  entries: Entry[]; // newest first
}

export interface Team {
  slug: string;
  name: string; // the newest name
  category: Category;
  national: boolean;
  teamId?: number; // the UCI number from the rankings, which stays through a change of name
  names: { name: string; years: number[] }[]; // newest first
  codes: Map<number, string>; // season -> the team code on that season's newest ranking
  entries: Entry[]; // newest first
}

export interface Index {
  races: RaceRecord[];
  entries: Entry[];
  riders: Rider[];
  teams: Team[];
}

const slugOf = (s: string) => normName(s).split(" ").join("-");

/** Gives each item an address of its own: the name, else with a second part, else with a number. */
function slugger(): (name: string, extra: string | number | undefined) => string {
  const used = new Set<string>();
  return (name, extra) => {
    const base = slugOf(name) || "name";
    let slug = base;
    if (used.has(slug) && extra !== undefined) slug = base + "-" + slugOf(String(extra));
    for (let n = 2; used.has(slug); n++) slug = base + "-" + n;
    used.add(slug);
    return slug;
  };
}

/**
 * A team time trial gives the place to the team: its first rider carries it and the others have none.
 * The list's riders as one line per team, best first; nothing for a list where every rider has a place.
 */
export function teamLines(list: Entry[]): Entry[][] | undefined {
  if (list.every((e) => e.row.rank != null)) return undefined;
  const teams = new Map<string, Entry[]>();
  // the points share tells two squads of one team apart; national championships have no team name, only the nation
  for (const e of list) {
    const key = (e.row.team || e.row.nation) + "|" + e.row.points;
    teams.set(key, [...(teams.get(key) ?? []), e]);
  }
  const place = (e: Entry) => e.row.rank ?? 1e9;
  return [...teams.values()].map((t) => t.sort((a, b) => place(a) - place(b))).sort((a, b) => place(a[0]!) - place(b[0]!));
}

/** Birth years that belong to one person: a gap of more than a year starts the next person. */
function people(born: number[]): number[][] {
  const out: number[][] = [];
  for (const year of [...new Set(born)].sort((a, b) => a - b)) {
    const last = out[out.length - 1];
    if (last && year - last[last.length - 1]! <= 1) last.push(year);
    else out.push([year]);
  }
  return out;
}

export function buildIndex(cube: Cube, races: RaceRecord[]): Index {
  const raceOf = new Map(races.flatMap((r) => r.uciIds.map((id) => [id, r] as const)));
  const entries: Entry[] = [];
  const teams = new Map<string, Team>();
  const byName = new Map<string, Entry[]>(); // category and rider name, however it is capitalised

  const team = (key: string, category: Category, name: string, national: boolean): Team => {
    let t = teams.get(category + "|" + key);
    if (!t) teams.set(category + "|" + key, (t = { slug: "", name, category, national, ...(key.startsWith("#") ? { teamId: Number(key.slice(1)) } : {}), names: [], codes: new Map(), entries: [] }));
    return t;
  };

  for (const category of ["ME", "WE"] as const) {
    for (const line of teamRows(cube, category)) {
      const { result, classification, row } = line;
      const race = raceOf.get(result.uciId);
      if (!race) continue;
      const e: Entry = { race, result, classification, row, day: classification.date ?? result.start ?? String(result.year), rider: undefined as unknown as Rider }; // the rider is set below, once namesakes are told apart
      if (line.team) e.team = team(line.team.key, category, line.team.name, false);
      if (ridesForCountry(row)) e.country = team("nation " + normName(row.team), category, row.team, true);
      entries.push(e);
      const key = category + "|" + row.rider.toUpperCase();
      const list = byName.get(key);
      if (list) list.push(e);
      else byName.set(key, [e]);
    }
  }
  entries.sort((a, b) => b.day.localeCompare(a.day));
  const lists = new Map<ResultClassification, Entry[]>();
  for (const e of entries) lists.set(e.classification, [...(lists.get(e.classification) ?? []), e]);
  for (const list of lists.values()) {
    for (const line of teamLines(list) ?? []) {
      const place = line[0]!.row.rank;
      if (place != null) for (const e of line) e.teamPlace = place;
    }
  }
  for (const e of entries) {
    e.team?.entries.push(e);
    e.country?.entries.push(e);
  }

  const born = (e: Entry) => (e.row.age ? e.result.year - e.row.age : undefined);
  const found: { rider: Rider; points: number }[] = [];
  for (const [key, list] of byName) {
    const all = list.map(born).filter((b): b is number => b !== undefined);
    const groups = people(all);
    const count = (group: number[]) => all.filter((b) => group.includes(b)).length;
    const main = [...groups].sort((a, b) => count(b) - count(a))[0];
    for (const group of groups.length ? groups : [undefined]) {
      const mine = list.filter((e) => groups.length < 2 || (born(e) === undefined ? group === main : group!.includes(born(e)!))).sort((a, b) => b.day.localeCompare(a.day));
      const newest = mine[0]!;
      const year = group && [...group].sort((a, b) => all.filter((x) => x === b).length - all.filter((x) => x === a).length)[0];
      const rider: Rider = { slug: "", name: displayName(newest.row.rider), category: key.slice(0, 2) as Category, nation: newest.row.nation, ...(year !== undefined ? { born: year } : {}), entries: mine };
      for (const e of mine) e.rider = rider;
      found.push({ rider, points: mine.reduce((s, e) => s + e.row.points, 0) });
    }
  }
  // the best known of two namesakes gets the plain address
  const riderSlug = slugger();
  const riders = found.sort((a, b) => b.points - a.points || a.rider.name.localeCompare(b.rider.name)).map((f) => ((f.rider.slug = riderSlug(f.rider.name, f.rider.born)), f.rider));

  const teamSlug = slugger();
  const list = [...teams.values()].sort((a, b) => b.entries.length - a.entries.length);
  for (const t of list) {
    const years = new Map<string, { name: string; years: Set<number>; last: string }>();
    const add = (name: string, year: number, last: string) => {
      let n = years.get(normName(name));
      if (!n) years.set(normName(name), (n = { name, years: new Set(), last }));
      else if (last > n.last) Object.assign(n, { name, last });
      n.years.add(year);
    };
    if (t.teamId !== undefined) {
      // the rankings write a team's name best
      const coded = new Map<number, string>(); // season -> the date of the ranking its code came from
      for (const s of cube.teamSnapshots) {
        if ((s.category ?? "ME") !== t.category) continue;
        const ranked = s.teams.find((x) => x.teamId === t.teamId);
        if (!ranked) continue;
        add(ranked.name, s.season, s.date);
        if (s.date > (coded.get(s.season) ?? "")) {
          coded.set(s.season, s.date);
          t.codes.set(s.season, ranked.code);
        }
      }
    } else {
      for (const e of t.entries) add(t.national ? e.row.team : (e.row.team && !e.country ? e.row.team : t.name), e.result.year, e.day);
    }
    const names = [...years.values()].sort((a, b) => b.last.localeCompare(a.last));
    t.names = names.map((n) => ({ name: n.name, years: [...n.years].sort((a, b) => a - b) }));
    if (names.length) t.name = names[0]!.name;
    t.slug = teamSlug(t.name + (t.category === "WE" ? " women" : ""), t.teamId);
  }

  return { races, entries, riders, teams: list };
}

/** The code of the team a rider rode for: the nation's for a national team, and for a season without a ranking (2020) the nearest one's. */
export function teamCode(e: Entry): string | undefined {
  if (e.country) return e.row.nation;
  let best: number | undefined;
  for (const season of e.team?.codes.keys() ?? []) if (best === undefined || Math.abs(season - e.result.year) < Math.abs(best - e.result.year)) best = season;
  return best === undefined ? undefined : e.team!.codes.get(best);
}

/** What a result line is, after the race's name: "stage 4", "GC", "points classification"; nothing for a one-day race. */
export function partName(c: ResultClassification, result: RaceResult): string {
  const label = c.label.replace(/ \[\d+\]$/, "");
  const stage = /^(Stage \d+|Prologue)[^:]*: Stage (General )?Classification$/i.exec(label);
  if (stage) return stage[2] ? "leader after " + stage[1]!.toLowerCase() : stage[1]!.toLowerCase();
  if (/^Final (Classification|Result): General Classification$/i.test(label)) return result.classifications.some((x) => /^(Stage|Prologue)/i.test(x.label)) ? "GC" : "";
  if (/^Event \d+$/.test(label)) return "";
  const jersey = /^Final Classification: (.+)$/i.exec(label);
  if (jersey) return jersey[1]!.toLowerCase();
  const event = /^(.+): General Classification$/i.exec(label);
  if (event) return isFinal(c, result.classifications.length) ? event[1]! : label;
  return label;
}

/** Whole races won: stages and jerseys are not counted, a championship's time trial and road race are one each, a team time trial counts for every rider of the team. */
export function wins(entries: Entry[]): number {
  return new Set(entries.filter((e) => (e.teamPlace ?? e.row.rank) === 1 && isFinal(e.classification, e.result.classifications.length)).map((e) => e.result.uciId + "|" + e.classification.title)).size;
}

export const sumPoints = (entries: Entry[]): number => Math.round(entries.reduce((s, e) => s + e.row.points, 0) * 100) / 100;

/** A rider's age in the season the results are from (UCI gives one age per rider and year). */
export const ageOf = (entries: Entry[]): number | null => entries.find((e) => e.row.age)?.row.age ?? null;
