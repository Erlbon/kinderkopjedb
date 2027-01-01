import { countryOf } from "./countries";
import type { Cube, Merge, RaceRecord, RaceResult, ResultClassification, ResultRow } from "./cube";
import type { Category } from "./dataride";
import { normName } from "./thread-match";

/**
 * Race statistics from the captured results. First: the 5x5, the top five of each of the last five editions of a race.
 * It reads the race's final result: the single result of a one-day race, or the final general classification of a
 * stage race (not a stage, not a jersey classification).
 */

export interface FiveRow {
  year: number;
  riders: ResultRow[]; // the places 1..n that were captured, in order
  missing: number[]; // places that are not in the data (the table was not read that far)
}

/**
 * The classification that names the winner of an edition: the final general classification, or the only one;
 * of a championship's several, the road race, else the one with the most rows.
 * None when it holds no point rows: the race was cancelled or gave no points, so the edition has no result.
 */
export function finalClassification(classifications: ResultClassification[]): ResultClassification | undefined {
  const road = (c: ResultClassification) => Number(/road race/i.test(c.label));
  return classifications.filter((c) => c.rows.length && isFinal(c, classifications.length)).sort((a, b) => road(b) - road(a) || b.rows.length - a.rows.length)[0];
}

/** A classification that names a winner: the only one of its edition, or a final general classification (a championship has one per event). */
export function isFinal(c: ResultClassification, ofEdition: number): boolean {
  return ofEdition === 1 || (/general classification$/i.test(c.label) && !/stage|overall/i.test(c.label));
}

/** The top `places` of each of the last `editions` editions that have results, newest first. */
export function topRiders(cube: Cube, race: RaceRecord, editions = 5, places = 5): FiveRow[] {
  const out: FiveRow[] = [];
  for (const r of (cube.raceResults ?? []).filter((x) => race.uciIds.includes(x.uciId)).sort((a, b) => b.year - a.year)) {
    const final = finalClassification(r.classifications);
    if (!final) continue;
    const riders = final.rows.filter((w) => w.rank !== null && w.rank >= 1 && w.rank <= places).sort((a, b) => a.rank! - b.rank!);
    const have = new Set(riders.map((w) => w.rank));
    out.push({ year: r.year, riders, missing: Array.from({ length: places }, (_, i) => i + 1).filter((p) => !have.has(p)) });
    if (out.length >= editions) break;
  }
  return out;
}

const PARTICLES = new Set(["van", "der", "den", "de", "di", "da", "del", "della", "dos", "das", "du", "von", "le", "la", "el", "al", "ten", "ter"]);

function capitalise(word: string): string {
  const lower = word.toLowerCase();
  if (PARTICLES.has(lower)) return lower;
  if (lower.startsWith("mc") && lower.length > 2) return "Mc" + lower[2]!.toUpperCase() + lower.slice(3);
  return lower
    .split("-")
    .map((p) => (p ? p[0]!.toUpperCase() + p.slice(1) : p))
    .join("-");
}

/** Riders the sport calls by less than UCI writes: UCI's name -> the name in the same style. */
const RIDER_NAMES: Record<string, string> = {
  "VINGEGAARD HANSEN Jonas": "VINGEGAARD Jonas", // Hansen is the mother's surname
  // the rest: the names Wikipedia titles their articles by, each agreed on 30 Dec 2026
  "BILBAO LOPEZ DE ARMENTIA Pello": "BILBAO Pello",
  "LANDA MEANA Mikel": "LANDA Mikel",
  "ARANBURU DEVA Alex": "ARANBURU Alex",
  "MARTIN GUYONNET Guillaume": "MARTIN Guillaume",
  "MARTINEZ POVEDA Daniel Felipe": "MARTINEZ Daniel",
  "IZAGUIRRE INSAUSTI Ion": "IZAGUIRRE Ion",
  "RODRIGUEZ CANO Carlos": "RODRIGUEZ Carlos",
  "SIERRA CANADILLA Arlenis": "SIERRA Arlenis",
  "AULAR SANABRIA Orluis Alberto": "AULAR Orluis",
  "RUBIO REYES Einer Augusto": "RUBIO Einer",
  "RODRIGUEZ MARTIN Cristian": "RODRIGUEZ Cristian",
  "ADRIA OLIVERAS Roger": "ADRIA Roger",
  "GAVIRIA RENDON Fernando": "GAVIRIA Fernando",
  "MOLANO BENAVIDES Juan Sebastian": "MOLANO Juan Sebastian",
  "SANTESTEBAN GONZALEZ Ane": "SANTESTEBAN Ane",
  "VALLIERES MILL Magdeleine": "VALLIERES Magdeleine",
  "VERHULST WILD Gladys": "VERHULST Gladys",
  "CHAVES RUBIO Jhoan Esteban": "CHAVES Esteban",
  "ALMEIDA GUERREIRO Ruben Antonio": "GUERREIRO Ruben",
  "ROMO OLIVER Javier": "ROMO Javier",
  "DE LA CRUZ MELGAREJO David": "DE LA CRUZ David",
  "SOSA CUERVO Ivan Ramiro": "SOSA Ivan",
  "MIQUEL DELGADO Pau": "MIQUEL Pau",
  "LOPEZ MORENO Miguel Angel": "LOPEZ Miguel Angel",
  "BERRADE FERNANDEZ Urko": "BERRADE Urko",
  "DIAZ GALLEGO Jose Manuel": "DIAZ Jose Manuel",
  "BARRENETXEA GOLZARRI Jon": "BARRENETXEA Jon",
  "CANAL BLANCO Carlos": "CANAL Carlos",
  "SERRANO RODRIGUEZ Gonzalo": "SERRANO Gonzalo",
  "PRADES REVERTER Eduard": "PRADES Eduard",
  "LAZKANO LOPEZ Oier": "LAZKANO Oier",
  "BARCELO ARAGON Fernando": "BARCELO Fernando",
  "LOPEZ GRANIZO Harold Martin": "LOPEZ Harold Martin",
  "LOPEZ PEREZ Juan Pedro": "LOPEZ Juan Pedro",
  "ABERASTURI IZAGA Jon": "ABERASTURI Jon",
  "LASTRA MARTINEZ Jonathan": "LASTRA Jonathan",
  "MARTIN SANZ Gotzon": "MARTIN Gotzon",
  "PARRA CUERDA Jose Felix": "PARRA Jose Felix",
  "SANCHEZ MAYO Pelayo": "SANCHEZ Pelayo",
  "BERASATEGI GARMENDIA Xabier": "BERASATEGI Xabier",
  "IZAGIRRE INSAUSTI Gorka": "IZAGIRRE Gorka",
  "HERNANDEZ GOMEZ Lina Marcela": "HERNANDEZ Lina",
  "RACCAGNI NOVIERO Andrea": "RACCAGNI Andrea",
  "HODEG CHAGUI Alvaro Jose": "HODEG Alvaro",
  "RODRIGUEZ GARAICOECHEA Oscar": "RODRIGUEZ Oscar",
  "YATES Simon Philip": "YATES Simon",
  "MARTINEZ Lenny Sydney": "MARTINEZ Lenny",
  "GASPARRINI Eleonora Camilla": "GASPARRINI Eleonora",
  "GROVES Kaden Alexander": "GROVES Kaden",
  "VINE Jay Tristan": "VINE Jay",
  "BJERG Emma Cecilie Norsgaard": "NORSGAARD Emma",
  "WOLLASTON Ally Marée": "WOLLASTON Ally",
  "CARTHY Hugh John": "CARTHY Hugh",
  "BRADBURY Neve Summer": "BRADBURY Neve",
  "BJERG Mikkel Norsgaard": "BJERG Mikkel",
  "MEINTJES Louis Du Bouisson": "MEINTJES Louis",
  "VAN UDEN Casper Cornelis": "VAN UDEN Casper",
  "VAN ENGELEN Adne Willemjan": "VAN ENGELEN Adne",
  "SMITH Dion Allan": "SMITH Dion",
  "HAMILTON Lucas Wade": "HAMILTON Lucas",
  "NEBEN Amber Leone": "NEBEN Amber",
  "STÜSSI Colin Chris": "STÜSSI Colin",
  "HEIDUK Kim Alexander": "HEIDUK Kim",
};
const shortName = (uciName: string) => RIDER_NAMES[uciName.trim()] ?? uciName.trim();

/** UCI writes "VAN DER POEL Mathieu" (SURNAME Given names); on r/peloton it reads "Mathieu van der Poel". */
export function displayName(uciName: string): string {
  const words = shortName(uciName).split(" ").filter((w) => w !== "");
  const isSurname = (w: string) => w === w.toUpperCase() && w !== w.toLowerCase();
  let i = 0;
  while (i < words.length && isSurname(words[i]!)) i++;
  if (i === 0 || i === words.length) return words.map(capitalise).join(" "); // no clear split: leave it readable
  const surname = words.slice(0, i).map(capitalise); // particles (van, der, de ...) in lower case, as in Mathieu van der Poel; a few Belgian riders use capitals (Van Avermaet), which the data cannot tell
  return [...words.slice(i), ...surname].join(" ");
}

export interface FiveOptions {
  yearsAsRows?: boolean; // default: the places 1 to 5 are the rows and the years the columns, newest on the left
  fullNames?: boolean; // default: the surname only ("van der Poel"); true: "Mathieu van der Poel"
  teamCode?: (w: ResultRow) => string | undefined; // written behind the name: "van der Poel (ADC)"
  asTeam?: (w: ResultRow) => string | undefined; // in a race won as a team: written in place of the rider
}

/** The surname of a UCI name ("VAN DER POEL Mathieu" -> "van der Poel"); the whole name when there is no clear split. */
export function surnameOf(uciName: string): string {
  const words = shortName(uciName).split(" ").filter((w) => w !== "");
  const isSurname = (w: string) => w === w.toUpperCase() && w !== w.toLowerCase();
  let i = 0;
  while (i < words.length && isSurname(words[i]!)) i++;
  if (i === 0 || i === words.length) return displayName(uciName);
  return displayName(words.slice(0, i).join(" ") + " X").slice(0, -2); // the surname words, written as names are
}

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];

/** The 5x5 as a table of text: the header row first. A place missing from the data is a dash. */
export function fiveMatrix(rows: FiveRow[], places = 5, o: FiveOptions = {}): string[][] {
  const name = (w: ResultRow | undefined) => {
    if (!w) return "-";
    const team = o.asTeam?.(w);
    if (team) return team;
    const code = o.teamCode?.(w);
    return (o.fullNames ? displayName(w.rider) : surnameOf(w.rider)) + (code ? " (" + code + ")" : "");
  };
  const at = (r: FiveRow, place: number) => name(r.riders.find((x) => x.rank === place));
  const placesList = Array.from({ length: places }, (_, i) => i + 1);
  if (o.yearsAsRows) return [["Year", ...ORDINALS.slice(0, places)], ...rows.map((r) => [String(r.year), ...placesList.map((p) => at(r, p))])];
  return [["Rank", ...rows.map((r) => String(r.year))], ...placesList.map((p) => [String(p), ...rows.map((r) => at(r, p))])];
}

/** The 5x5 as a Markdown table, newest edition first, written the way the threads write their tables. */
export function fiveByFiveMarkdown(rows: FiveRow[], places = 5, o: FiveOptions = {}): string {
  const NL = String.fromCharCode(10);
  const m = fiveMatrix(rows, places, o);
  const line = (cells: string[]) => "|" + cells.join("|") + "|";
  return [line(m[0]!), line(m[0]!.map(() => ":-")), ...m.slice(1).map(line)].join(NL);
}

/** The average of the ages that are known, or nothing when none is. */
export function averageAge(rows: { age: number | null }[]): number | undefined {
  const ages = rows.map((r) => r.age).filter((a): a is number => typeof a === "number" && a > 0);
  return ages.length ? ages.reduce((a, b) => a + b, 0) / ages.length : undefined;
}

export interface AgeLine {
  label: string; // the year, or the team
  riders: number; // results counted (one per rider per race)
  races: number;
  average: number;
}

/**
 * The results the age statistics count: for each race edition its final result (the single result of a one-day race,
 * the final general classification of a stage race), so that a rider is counted once per race and not once per stage.
 * Only the riders who scored points are in the data, so these are the ages at the front of the race, not of the whole field.
 */
function finalRows(cube: Cube, category: Category): { year: number; uciId: number; rows: ResultRow[] }[] {
  const cat = new Map((cube.queue ?? []).map((q) => [q.uciId, q.category ?? "ME"]));
  const out: { year: number; uciId: number; rows: ResultRow[] }[] = [];
  for (const r of cube.raceResults ?? []) {
    if ((cat.get(r.uciId) ?? "ME") !== category) continue;
    const final = finalClassification(r.classifications);
    if (final) out.push({ year: r.year, uciId: r.uciId, rows: final.rows });
  }
  return out;
}

/** The average age of the point-scoring riders per year, oldest year last. */
export function ageByYear(cube: Cube, category: Category = "ME"): AgeLine[] {
  const years = new Map<number, { rows: ResultRow[]; races: number }>();
  for (const r of finalRows(cube, category)) {
    const y = years.get(r.year) ?? { rows: [], races: 0 };
    y.rows.push(...r.rows);
    y.races++;
    years.set(r.year, y);
  }
  return [...years]
    .sort((a, b) => a[0] - b[0])
    .flatMap(([year, y]) => {
      const average = averageAge(y.rows);
      return average === undefined ? [] : [{ label: String(year), riders: y.rows.filter((r) => r.age).length, races: y.races, average }];
    });
}

/** The average age of each team's point-scoring riders in a year; teams with fewer than `minResults` results are left out. Youngest first. */
export function ageByTeam(cube: Cube, year: number, category: Category = "ME", minResults = 20): AgeLine[] {
  const teams = new Map<string, { rows: ResultRow[]; races: Set<number> }>();
  for (const r of finalRows(cube, category).filter((x) => x.year === year)) {
    for (const row of r.rows) {
      const t = teams.get(row.team) ?? { rows: [], races: new Set<number>() };
      t.rows.push(row);
      t.races.add(r.uciId);
      teams.set(row.team, t);
    }
  }
  return [...teams]
    .flatMap(([team, t]) => {
      const average = averageAge(t.rows);
      const riders = t.rows.filter((r) => r.age).length;
      return average === undefined || riders < minResults ? [] : [{ label: team, riders, races: t.races.size, average }];
    })
    .sort((a, b) => a.average - b.average);
}

/** The average age of the point-scoring riders of one race, edition by edition, oldest first. */
export function raceAgeByYear(cube: Cube, race: RaceRecord): AgeLine[] {
  const years = new Map<number, ResultRow[]>();
  for (const r of cube.raceResults ?? []) {
    if (!race.uciIds.includes(r.uciId)) continue;
    const final = finalClassification(r.classifications);
    if (final) years.set(r.year, [...(years.get(r.year) ?? []), ...final.rows]);
  }
  return [...years]
    .sort((a, b) => a[0] - b[0])
    .flatMap(([year, rows]) => {
      const average = averageAge(rows);
      return average === undefined ? [] : [{ label: String(year), riders: rows.filter((r) => r.age).length, races: 1, average }];
    });
}

/** The editions of a race that have a final result in the data, newest first. */
export function yearsWithResults(cube: Cube, race: RaceRecord): number[] {
  const out = new Set<number>();
  for (const r of cube.raceResults ?? []) if (race.uciIds.includes(r.uciId) && finalClassification(r.classifications)) out.add(r.year);
  return [...out].sort((a, b) => b - a);
}

/** The ages as a Markdown table. */
export function ageTableMarkdown(lines: AgeLine[]): string {
  const NL = String.fromCharCode(10);
  return ["| Year | Average age | Riders |", "|---|--:|--:|", ...lines.map((l) => "| " + l.label + " | " + l.average.toFixed(1) + " | " + l.riders + " |")].join(NL);
}

export interface WeekPoints {
  points: number;
  races: Map<string, number>; // race name -> points in the week
}

export interface TeamWeeks {
  key: string; // the team's UCI number from the rankings, else its name
  name: string; // as written on its newest result
  seasons: Map<number, Map<number, WeekPoints>>; // year -> ISO week
}

/** The ISO year and week (Monday to Sunday) of a day "YYYY-MM-DD". */
export function isoWeek(day: string): [year: number, week: number] {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3); // the Thursday of its week names the year
  const year = d.getUTCFullYear();
  return [year, Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / (7 * 86400000)) + 1];
}

/** The days of an ISO week as written in a sentence: "3-9 Mar", "31 Mar-6 Apr". */
export function weekDays(year: number, week: number): string {
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const a = new Date(Date.UTC(year, 0, 4)); // always in week 1
  a.setUTCDate(a.getUTCDate() - ((a.getUTCDay() + 6) % 7) + (week - 1) * 7); // the Monday of the week
  const b = new Date(a.getTime() + 6 * 86400000);
  return a.getUTCDate() + (a.getUTCMonth() === b.getUTCMonth() ? "" : " " + month[a.getUTCMonth()]) + "-" + b.getUTCDate() + " " + month[b.getUTCMonth()];
}

const NATIONAL_TEAMS = new Set(["CC", "CM", "JO"]); // continental and world championships, Olympic Games
const CHAMPIONSHIPS = new Set([...NATIONAL_TEAMS, "CN"]);

/** The team cell holds the rider's country: a national team, not the rider's own team. */
export function ridesForCountry(w: ResultRow): boolean {
  const country = normName(countryOf(w.nation)?.name ?? "");
  const team = normName(w.team.replace(", CHINA", "")); // "HONG KONG, CHINA"
  return !!country && !!team && (country === team || country.endsWith(" " + team)); // "KOREA" is South Korea
}

/** Riders the UCI team ranking counts per team (road regulations, articles 2.10.004 for men and 2.10.014 for women). */
export const UCI_BEST_RIDERS: Record<Category, number> = { ME: 20, WE: 8 };

export interface TeamRow {
  result: RaceResult;
  classification: ResultClassification;
  row: ResultRow;
  team?: { key: string; name: string }; // the team the points count for; the key is its UCI number from the rankings, else its name
}

/**
 * Every result line of a category with the team its points count for. A rider's points for a national team, and
 * championship points without a team name, count for the team the rider scored for nearest in time that season. The
 * team rankings, when loaded, keep a renamed team as one team.
 */
export function teamRows(cube: Cube, category: Category, merges: Merge[] = []): TeamRow[] {
  const cat = new Map((cube.queue ?? []).map((q) => [q.uciId, q.category ?? "ME"]));
  const results = (cube.raceResults ?? []).filter((r) => (cat.get(r.uciId) ?? "ME") === category);
  // the team names each rider scored under, with the day
  const own = new Map<string, { at: number; team: string }[]>();
  const rider = (season: number, w: ResultRow) => season + "|" + w.nation + "|" + w.rider;
  for (const r of results) {
    for (const c of r.classifications) {
      const at = Date.parse(c.date ?? r.start ?? "");
      for (const w of c.rows) {
        if (!w.team || ridesForCountry(w)) continue;
        const key = rider(r.year, w);
        const list = own.get(key);
        if (list) list.push({ at, team: w.team });
        else own.set(key, [{ at, team: w.team }]);
      }
    }
  }
  // team name -> UCI team number: as written in that season, else with case and punctuation ignored. A team and its
  // development team can share a name ("GROUPAMA-FDJ", "GROUPAMA - FDJ"); where only the spelling differs, the one with more points takes it.
  const ids = new Map<string, number>();
  for (const s of cube.teamSnapshots) {
    if ((s.category ?? "ME") !== category) continue;
    for (const t of [...s.teams].sort((a, b) => a.points - b.points)) ids.set(s.season + "=" + t.name, t.teamId).set(s.season + " " + normName(t.name), t.teamId).set(normName(t.name), t.teamId);
  }

  const out: TeamRow[] = [];
  for (const r of results) {
    for (const c of r.classifications) {
      const at = Date.parse(c.date ?? r.start ?? "");
      for (const w of c.rows) {
        let team: string | undefined = w.team;
        if (ridesForCountry(w) || (!w.team && CHAMPIONSHIPS.has(r.class ?? ""))) {
          const mine = own.get(rider(r.year, w));
          team = mine?.reduce((best, x) => (Math.abs(x.at - at) < Math.abs(best.at - at) ? x : best)).team;
        }
        const line: TeamRow = { result: r, classification: c, row: w };
        if (team) { // else no team of their own, or an ordinary race without a team name (it may be a namesake)
          const name = normName(team);
          let id = ids.get(r.year + "=" + team) ?? ids.get(r.year + " " + name) ?? ids.get(name);
          for (const m of merges) if (id === m.from && r.year < m.effective) id = m.into;
          line.team = { key: id === undefined ? name : "#" + id, name: team };
        }
        out.push(line);
      }
    }
  }
  return out;
}

export interface Score {
  day: string;
  race: string;
  rider: string; // tells riders apart for `best`
  points: number;
}

const total = (list: Score[]) => list.reduce((sum, x) => sum + x.points, 0);

/** Points per ISO year and week. `best` limits each year to that many of the highest-scoring riders. */
export function weeksByYear(scores: Score[], best = Infinity): Map<number, Map<number, WeekPoints>> {
  const years = new Map<number, Map<string, (Score & { week: number })[]>>(); // year -> rider
  for (const x of scores) {
    const [year, week] = isoWeek(x.day);
    let riders = years.get(year);
    if (!riders) years.set(year, (riders = new Map()));
    let list = riders.get(x.rider);
    if (!list) riders.set(x.rider, (list = []));
    list.push({ ...x, week });
  }
  const out = new Map<number, Map<number, WeekPoints>>();
  for (const [year, riders] of years) {
    const season = new Map<number, WeekPoints>();
    for (const x of [...riders.values()].sort((a, b) => total(b) - total(a)).slice(0, best).flat() as (Score & { week: number })[]) {
      let cell = season.get(x.week);
      if (!cell) season.set(x.week, (cell = { points: 0, races: new Map() }));
      cell.points = Math.round((cell.points + x.points) * 100) / 100;
      cell.races.set(x.race, Math.round(((cell.races.get(x.race) ?? 0) + x.points) * 100) / 100);
    }
    out.set(year, season);
  }
  return out;
}

/**
 * Points per team and ISO week, for the last three years with results, counted as teamRows says. `best` limits each
 * year to that many of the team's highest-scoring riders; without it every rider counts.
 */
export function weeklyPoints(cube: Cube, category: Category, merges: Merge[] = [], best = Infinity): { seasons: number[]; teams: TeamWeeks[] } {
  const teams = new Map<string, { key: string; name: string; newest: string; scoredOutside: boolean; scores: Score[] }>();
  const years = new Set<number>();
  for (const { result: r, classification: c, row: w, team } of teamRows(cube, category, merges)) {
    const day = c.date ?? r.start;
    if (!day || !team) continue; // an old capture without dates cannot be placed in a week
    let t = teams.get(team.key);
    if (!t) teams.set(team.key, (t = { key: team.key, name: team.name, newest: day, scoredOutside: false, scores: [] }));
    else if (day > t.newest) Object.assign(t, { name: team.name, newest: day });
    if (!NATIONAL_TEAMS.has(r.class ?? "")) t.scoredOutside = true;
    t.scores.push({ day, race: r.name, rider: w.nation + "|" + w.rider, points: w.points });
    years.add(isoWeek(day)[0]);
  }
  const seasons = [...years].sort((a, b) => a - b).slice(-3);
  // a name seen only at the championships of countries is a country the table writes differently, not a team
  const list = [...teams.values()]
    .filter((t) => t.scoredOutside)
    .map((t): TeamWeeks => ({ key: t.key, name: t.name, seasons: weeksByYear(t.scores, best) }))
    .filter((t) => seasons.some((y) => t.seasons.has(y)));
  return { seasons, teams: list.sort((a, b) => a.name.localeCompare(b.name)) };
}

/** A team's points in one year. */
export function seasonPoints(team: TeamWeeks, year: number): number {
  return Math.round([...(team.seasons.get(year)?.values() ?? [])].reduce((s, w) => s + w.points, 0) * 100) / 100;
}

/** The weeks in which the team scored in any of the years, one line each, as a Markdown table. */
export function weeklyMarkdown(team: TeamWeeks, seasons: number[]): string {
  const NL = String.fromCharCode(10);
  const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const latest = seasons[seasons.length - 1]!;
  const weeks = [...new Set(seasons.flatMap((y) => [...(team.seasons.get(y)?.keys() ?? [])]))].sort((a, b) => a - b);
  const cell = (y: number, w: number) => (team.seasons.get(y)?.has(w) ? num(team.seasons.get(y)!.get(w)!.points) : "-");
  return [
    "|Week (days in " + latest + ")|" + seasons.join("|") + "|",
    "|:-|" + seasons.map(() => "-:").join("|") + "|",
    ...weeks.map((w) => "|" + w + " (" + weekDays(latest, w) + ")|" + seasons.map((y) => cell(y, w)).join("|") + "|"),
    "|**Total**|" + seasons.map((y) => "**" + num(seasonPoints(team, y)) + "**").join("|") + "|",
  ].join(NL);
}
