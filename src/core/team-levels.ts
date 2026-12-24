import { Cube, TeamPoint, TeamSnapshot, markdownCell } from "./cube";

/**
 * Team levels (WorldTeam = WT, ProTeam = PT; every other team is "other", mostly Continental).
 * The lists come from Wikipedia. Men: the WorldTeams of each season in the "UCI WorldTeam" article, and
 * "List of <year> UCI ProTeams and Continental teams". Women: the WorldTeams in "<year> UCI Women's World Tour".
 * Where Wikipedia has no list for a season (men's ProTeams of 2023 and 2024, women's WorldTeams of 2021, all
 * women's ProTeams), Wikidata's team statuses are used instead. Both are secondary sources: unmatched teams
 * are shown for a person to check, never guessed.
 */

export type Level = "WT" | "PT";

export interface ListedTeam {
  code: string; // empty when the list only names the team
  name?: string;
  template?: string; // what the list gives {{UCI team code}}: "FUT|2022b", "UAD women|2026b"
}

export interface LevelsOfSeason {
  WT: number[]; // UCI team ids
  PT: number[];
}

const NL = String.fromCharCode(10);

function cleanWiki(s: string): string {
  return s
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, "")
    .replace(/\{\{[^}]*\}\}/g, "")
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1")
    .replace(/\[\[([^\]]*)\]\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Read a Wikipedia team list: a table with "| CODE / ! scope=row | name" rows or "|| CODE || ... ||" rows,
 * or (men's WorldTeams of 2023 and 2024, women's WorldTeams) bullets of "{{UCI team code|ADC|2024}}", where a word such as
 * "men" may follow the code. A bullet can also be a plain link (FDJ-Suez in 2025), and the first one can stand on the line
 * that opens the columns (women's 2026).
 */
export function parseTeamList(wikitext: string): ListedTeam[] {
  const bullets = wikitext
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(NL)
    .map((l) => /^(?:\{\{columns-list\|)?\*\s*(.+)$/.exec(l.trim())?.[1])
    .filter((b): b is string => !!b)
    .map((b): ListedTeam => {
      const m = /^\{\{UCI team code\|(([A-Z0-9]{2,4})(?:\s[^|}]*)?\|[^|}]*)/.exec(b);
      return m ? { code: m[2]!, template: m[1]! } : { code: "", name: cleanWiki(b) };
    });
  if (bullets.some((b) => b.code)) return bullets;
  const out: ListedTeam[] = [];
  for (const row of wikitext.split(NL + "|-")) {
    const lines = row.split(NL).map((l) => l.trim());
    const wide = lines.find((l) => l.startsWith("||"));
    if (wide) {
      const cells = wide.split("||").map((c) => c.trim()).filter(Boolean);
      if (cells[0] && /^[A-Z0-9]{2,4}$/.test(cells[0])) out.push({ code: cells[0] });
      continue;
    }
    const codeLine = lines.find((l) => /^\|\s*[A-Z0-9]{2,4}\s*$/.test(l));
    if (!codeLine) continue;
    const nameLine = lines.find((l) => l.startsWith("!") && l.includes('scope="row"'));
    const name = nameLine ? cleanWiki(nameLine.replace(/^!.*?scope="row"\s*\|/, "")) : undefined;
    out.push({ code: codeLine.replace(/^\|\s*/, "").trim(), name: name || undefined });
  }
  return out;
}

/** One status statement of a team on Wikidata, with a code the team carried; years are inclusive, a missing year is open. */
export interface WikidataTeamStatus {
  level: Level;
  team: string;
  code: string;
  from?: number;
  to?: number;
  codeFrom?: number;
  codeTo?: number;
}

/**
 * The team name in what Wikipedia's {{UCI team code|CODE|YEAR}} template expands to ("[[Page|Name]]"), which is
 * what a list that only carries codes leaves out. Wikipedia marks a code the template does not know with "template problem".
 */
export function teamNameFromTemplate(expanded: string): string | undefined {
  if (expanded.includes("template problem")) return undefined;
  return /^\[\[(?:[^\]|]*\|)?([^\]|]+)\]\]$/.exec(expanded.trim())?.[1];
}

type SparqlRow = Record<string, { value: string } | undefined>;

/** The rows of the Wikidata team query (see fetchWikidataTeams). Dates are read as years: Wikidata gives most of them to the year only. */
export function parseWikidataTeams(rows: SparqlRow[]): WikidataTeamStatus[] {
  const year = (r: SparqlRow, k: string) => (r[k] ? parseInt(r[k]!.value.slice(0, 4), 10) : undefined);
  return rows.map((r) => ({
    level: r.level!.value === "PT" ? "PT" : "WT",
    team: r.team!.value,
    code: r.code!.value,
    from: year(r, "start"),
    to: year(r, "end"),
    codeFrom: year(r, "cstart"),
    codeTo: year(r, "cend"),
  }));
}

/**
 * The teams of one level in one season according to Wikidata, as codes only: its labels are today's
 * names, not the season's. A team that changed code during the year is listed under its newest code.
 */
export function wikidataTeamList(rows: WikidataTeamStatus[], level: Level, year: number): ListedTeam[] {
  const within = (from?: number, to?: number) => (from === undefined || from <= year) && (to === undefined || to >= year);
  const newest = new Map<string, WikidataTeamStatus>();
  for (const r of rows) {
    if (r.level !== level || !within(r.from, r.to) || !within(r.codeFrom, r.codeTo)) continue;
    const have = newest.get(r.team);
    if (!have || (r.codeFrom ?? -Infinity) > (have.codeFrom ?? -Infinity)) newest.set(r.team, r);
  }
  return [...newest.values()].map((r) => ({ code: r.code })).sort((a, b) => a.code.localeCompare(b.code));
}

function norm(name: string): string {
  return name
    .normalize("NFD")
    .replace(new RegExp("[" + String.fromCharCode(0x300) + "-" + String.fromCharCode(0x36f) + "]", "g"), "")
    .toLowerCase()
    .replace(/\b(team|cycling|pro|the|men's)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function findTeam(pool: TeamPoint[], l: ListedTeam): TeamPoint | undefined {
  const byCode = pool.find((t) => t.code.toLowerCase() === l.code.toLowerCase());
  if (byCode || !l.name) return byCode;
  const n = norm(l.name);
  return pool.find((t) => {
    const m = norm(t.name);
    return m === n || (n.length >= 8 && m.length >= 8 && (m.includes(n) || n.includes(m)));
  });
}

/**
 * Find the captured teams that a Wikipedia list names. Code first (UCI codes), then the name.
 * Listed teams that are not found are returned for review: they may be outside the captured part of
 * the ranking, or spelled differently. What the season's own teams do not explain is tried against the
 * codes and names the same teams carry in other seasons (otherSeasons), but only for teams not matched yet:
 * a code is reused over the years (APT was Astana's in 2021 and is Alpecin's in 2026).
 */
export function matchListed(listed: ListedTeam[], teams: TeamPoint[], otherSeasons: TeamPoint[] = []): { ids: number[]; unmatched: ListedTeam[] } {
  const ids: number[] = [];
  const left: ListedTeam[] = [];
  for (const l of listed) {
    const hit = findTeam(teams, l);
    if (!hit) left.push(l);
    else if (!ids.includes(hit.teamId)) ids.push(hit.teamId);
  }
  const unmatched: ListedTeam[] = [];
  for (const l of left) {
    const hit = findTeam(otherSeasons.filter((t) => !ids.includes(t.teamId)), l);
    if (hit) ids.push(hit.teamId);
    else unmatched.push(l);
  }
  return { ids, unmatched };
}

/**
 * The codes and names that the season's teams (same UCI id) carry in other captured seasons, the nearest
 * season first. Wikipedia lists a renamed team under its current code and name (Alpecin: ADC in 2025, APT now).
 */
export function namesInOtherSeasons(cube: Cube, snap: TeamSnapshot): TeamPoint[] {
  const ids = new Set(snap.teams.map((t) => t.teamId));
  return cube.teamSnapshots
    .filter((s) => s !== snap)
    .sort((a, b) => Math.abs(a.season - snap.season) - Math.abs(b.season - snap.season))
    .flatMap((s) => s.teams.filter((t) => ids.has(t.teamId)));
}

/**
 * The levels of one season from its two Wikipedia lists. An empty list is an error: teams missing from it
 * would count as lower-level, and every WorldTeam or ProTeam would show up as beaten by them. No ProTeam list
 * at all (undefined) means that the season had no ProTeams.
 */
export function seasonLevels(wtList: ListedTeam[], ptList: ListedTeam[] | undefined, teams: TeamPoint[], otherSeasons: TeamPoint[] = []): { levels: LevelsOfSeason; unmatched: ListedTeam[] } {
  if (!wtList.length) throw new Error("no WorldTeam list could be read");
  if (ptList && !ptList.length) throw new Error("no ProTeam list could be read");
  const wt = matchListed(wtList, teams, otherSeasons);
  const pt = matchListed(ptList ?? [], teams, otherSeasons);
  return { levels: { WT: wt.ids, PT: pt.ids }, unmatched: [...wt.unmatched, ...pt.unmatched] };
}

/** Adds the levels of one category's teams to the season; those of the other category stay (see ofCategory). */
export function setLevels(cube: Cube, season: number, levels: LevelsOfSeason): void {
  const all = (cube.levels ??= {});
  const have = all[String(season)];
  all[String(season)] = { WT: [...new Set([...(have?.WT ?? []), ...levels.WT])], PT: [...new Set([...(have?.PT ?? []), ...levels.PT])] };
}

export function levelOf(cube: Cube, season: number, teamId: number): Level | undefined {
  const l = cube.levels?.[String(season)];
  if (!l) return undefined;
  return l.WT.includes(teamId) ? "WT" : l.PT.includes(teamId) ? "PT" : undefined;
}

export function hasLevels(cube: Cube, season: number): boolean {
  return !!cube.levels?.[String(season)];
}

/** A copy of the cube with only the WorldTeams and ProTeams of each season that has levels. */
export function onlyWorldAndPro(cube: Cube): Cube {
  return {
    levels: cube.levels,
    teamSnapshots: cube.teamSnapshots.map((s) =>
      hasLevels(cube, s.season) ? { ...s, teams: s.teams.filter((t) => levelOf(cube, s.season, t.teamId)) } : s,
    ),
  };
}

export interface BeatenLine {
  team: TeamPoint;
  level: Level;
  beatenBy: TeamPoint[]; // teams that are neither WorldTeam nor ProTeam but have more points
}

/** WorldTeams and ProTeams that teams of a lower level finished above (latest ranking of the season). */
export function beatenByLowerLevel(cube: Cube, season: number): { date?: string; lines: BeatenLine[]; missing: number } {
  const snap = cube.teamSnapshots.filter((s) => s.season === season).sort((a, b) => b.date.localeCompare(a.date))[0];
  const lv = cube.levels?.[String(season)];
  if (!snap || !lv) return { lines: [], missing: 0 };
  const others = snap.teams.filter((t) => !levelOf(cube, season, t.teamId));
  const lines: BeatenLine[] = [];
  for (const t of snap.teams) {
    const level = levelOf(cube, season, t.teamId);
    if (!level) continue;
    const beatenBy = others.filter((o) => o.points > t.points).sort((a, b) => b.points - a.points);
    if (beatenBy.length) lines.push({ team: t, level, beatenBy });
  }
  const present = new Set(snap.teams.map((t) => t.teamId));
  const missing = [...lv.WT, ...lv.PT].filter((id) => !present.has(id)).length;
  return { date: snap.date, lines: lines.sort((a, b) => b.team.points - a.team.points), missing };
}

function num(n: number): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function beatenMarkdown(seasonResults: { season: number; res: ReturnType<typeof beatenByLowerLevel> }[]): string {
  const rows: string[] = [];
  const notes: string[] = [];
  for (const { season, res } of seasonResults) {
    if (!res.date) continue;
    for (const l of res.lines) {
      rows.push(
        "|" + season + "|" + markdownCell(l.team.name) + " (" + l.team.code + ")|" + l.level + "|" + num(l.team.points) + "|" +
          l.beatenBy.map((b) => markdownCell(b.name) + " (" + num(b.points) + ")").join(", ") + "|",
      );
    }
    if (!res.lines.length) notes.push(season + ": no WorldTeam or ProTeam was beaten by a lower-level team.");
    if (res.missing) notes.push(season + ": " + res.missing + " WorldTeam/ProTeam(s) are outside the captured part of the ranking, so a lower-level team ahead of them may be missing here.");
  }
  const head = "|Season|WorldTeam / ProTeam|Level|Points|Finished behind (points)|";
  const sep = "|-:|:-|:-|-:|:-|";
  return [head, sep, ...rows].join(NL) + NL + NL + "WT = WorldTeam, PT = ProTeam. Teams listed as 'behind' are Continental or other lower-level teams with more UCI points in the season's latest captured ranking." + (notes.length ? NL + NL + notes.join(NL) : "");
}
