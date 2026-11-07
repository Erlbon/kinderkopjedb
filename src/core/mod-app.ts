import { stringify } from "yaml";
import { zoneFor } from "./timezone";
import type { ParsedThread } from "./thread-import";
import type { InfoLink, InfoValue, RegistryRace, Season, SeasonRace } from "./types";

/**
 * The yearly values of a one-day race as the moderator app's form holds them (all text, as typed): the route,
 * the times and the links that change every year. They are laid over the season's race (withValues) to make the
 * thread, and written back into the season YAML on export. Links: one per line, "[text](url)", a bare address,
 * or plain text.
 */
export interface ModValues {
  from?: string;
  to?: string;
  length?: string; // "148.5" or "148.5km"
  type?: string;
  finish?: string;
  start?: string; // "13:35"
  end?: string;
  coverage?: string; // when the TV coverage starts
  previews?: string;
  watch?: string;
  notes?: string;
}

export const VALUE_FIELDS = ["from", "to", "length", "type", "finish", "start", "end", "coverage", "previews", "watch", "notes"] as const;

const NL = String.fromCharCode(10);
const LINK = /\[([^\]]*)\]\(([^)\s]+)\)/g;

/** Form lines -> info-row links. "[ProCyclingUK](https://...)" (several per line too), a bare address, or plain text. */
export function linkLines(text: string): InfoLink[] {
  const out: InfoLink[] = [];
  for (const raw of text.split(NL)) {
    const line = raw.trim();
    if (!line) continue;
    const links = [...line.matchAll(LINK)];
    if (links.length) for (const m of links) out.push({ text: m[1]!.trim(), url: m[2]! });
    else if (/^https?:\/\/\S+$/i.test(line)) out.push({ text: new URL(line).hostname.replace(/^www\./, ""), url: line });
    else out.push({ text: line });
  }
  return out;
}

/** Info-row links -> form lines (the reverse of linkLines). */
export function linesOf(v: InfoValue | undefined): string {
  if (!v) return "";
  if (!Array.isArray(v)) return v.md;
  return v.map((l) => (l.url ? "[" + l.text + "](" + l.url + ")" : l.text)).join(NL);
}

/** What the form shows for a race of the season. */
export function valuesOf(r: SeasonRace): ModValues {
  const v: ModValues = {};
  const put = (k: keyof ModValues, s: string | number | undefined) => {
    if (s !== undefined && String(s).trim() !== "") v[k] = String(s);
  };
  put("from", r.from);
  put("to", r.to);
  put("length", r.length);
  put("type", r.type);
  put("finish", r.finish);
  put("start", r.start);
  put("end", r.end);
  put("coverage", r.coverage);
  put("previews", linesOf(r.info?.previews));
  put("watch", linesOf(r.info?.watch));
  put("notes", r.notes);
  return v;
}

/** The race with the form's values laid over it. An empty field clears the value. */
export function withValues(r: SeasonRace, v: ModValues): SeasonRace {
  const out: SeasonRace = { ...r, info: { ...(r.info ?? {}) } };
  const text = (k: "from" | "to" | "type" | "finish" | "start" | "end" | "coverage" | "notes") => {
    const s = v[k]?.trim();
    if (s) out[k] = s;
    else delete out[k];
  };
  for (const k of ["from", "to", "type", "finish", "start", "end", "coverage", "notes"] as const) text(k);
  const km = Number.parseFloat((v.length ?? "").replace(",", "."));
  if (Number.isFinite(km)) out.length = km;
  else delete out.length;
  for (const row of ["previews", "watch"] as const) {
    const links = linkLines(v[row] ?? "");
    if (links.length) out.info![row] = links;
    else delete out.info![row];
  }
  if (!Object.keys(out.info!).length) delete out.info;
  return out;
}

export interface ValueCheck {
  field: keyof ModValues;
  text: string;
  ok?: boolean; // a confirmation rather than a problem ("CEST on 11 April")
}

/** Checks while the moderator types: time formats, the length, and links that still carry another year. */
export function checkValues(v: ModValues, date: string, tz = "CET"): ValueCheck[] {
  const out: ValueCheck[] = [];
  const year = date.slice(0, 4);
  for (const k of ["start", "end", "coverage"] as const) {
    const s = v[k]?.trim();
    if (s && !/^\d{1,2}[:.]\d{2}$/.test(s)) out.push({ field: k, text: "Write the time as 13:35." });
  }
  if (v.start?.trim()) out.push({ field: "start", text: "Times are " + zoneFor(date, tz) + " on " + date + ".", ok: true });
  if (v.length?.trim() && !Number.isFinite(Number.parseFloat(v.length.replace(",", ".")))) out.push({ field: "length", text: "Write the length in km, as 148.5." });
  for (const k of ["previews", "watch"] as const) {
    for (const l of linkLines(v[k] ?? "")) {
      if (!l.url) continue;
      if (!/^https?:\/\//i.test(l.url)) out.push({ field: k, text: l.text + ": the address does not start with https://" });
      const other = (l.url.match(/20\d\d/g) ?? []).find((y) => y !== year);
      if (other) out.push({ field: k, text: l.text + " has " + other + " in its address: last year's?" });
    }
  }
  return out;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** When to schedule the thread: race day, two hours before the start when the start is known. */
export function scheduleHint(r: SeasonRace, tz = "CET"): string {
  if (!r.date) return "";
  const d = new Date(r.date + "T12:00:00Z");
  const day = DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(r.start ?? "");
  if (!m) return day + ", before the start";
  const minutes = Math.max(0, +m[1]! * 60 + +m[2]! - 120);
  return day + ", " + String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0") + " " + zoneFor(r.date, tz) + " (two hours before the start)";
}

const plain = (cell: string) => cell.replace(LINK, "$1").replace(/\*+/g, "").replace(/\s+/g, " ").trim();

/** The values an old thread had: the first row of its route table, and its previews and where-to-watch rows. */
export function valuesFromThread(p: ParsedThread): ModValues {
  const v: ModValues = {};
  p.tableHeader.forEach((h, i) => {
    const cell = plain(p.tableRow[i] ?? "");
    if (!cell) return;
    const head = h.toLowerCase();
    if (/>|route|from/.test(head)) {
      const parts = cell.split(/\s*(?:>|→)\s*/);
      const [from, to] = parts.length > 1 ? parts : cell.split(/\s+[-–]\s+/);
      if (from) v.from = from;
      if (to) v.to = to;
    } else if (/length|distance/.test(head)) {
      const km = Number.parseFloat(cell.replace(",", "."));
      if (Number.isFinite(km)) v.length = String(km);
    } else if (/type|profile/.test(head)) v.type = cell;
    else if (/finish/.test(head)) v.finish = cell;
    else if (/time/.test(head)) {
      const times = cell.match(/\d{1,2}[:.]\d{2}/g) ?? [];
      if (times[0]) v.start = times[0];
      if (times[1]) v.end = times[1];
    }
  });
  const previews = linesOf(p.rows.previews);
  if (previews) v.previews = previews;
  const watch = linesOf(p.rows.watch);
  if (watch) v.watch = watch;
  const coverage = linesOf(p.rows.coverage).match(/\d{1,2}[:.]\d{2}/)?.[0];
  if (coverage) v.coverage = coverage;
  return v;
}

/** Fields that are mostly the same every year: last year's value fills an empty field. The rest are only shown. */
const CARRY_OVER = ["from", "to", "type", "finish", "watch"] as const;

/**
 * The form with last year's values: an empty field that is mostly the same every year gets last year's value
 * (listed in `filled`, for the moderator to check); a field that changes every year (the length, the times, the
 * previews) gets last year's value as a hint only.
 */
export function withLastYear(current: ModValues, last: ModValues | undefined): { values: ModValues; filled: (keyof ModValues)[]; hints: ModValues } {
  const values = { ...current };
  const filled: (keyof ModValues)[] = [];
  const hints: ModValues = {};
  if (!last) return { values, filled, hints };
  for (const k of VALUE_FIELDS) {
    const was = last[k]?.trim();
    if (!was) continue;
    if ((CARRY_OVER as readonly string[]).includes(k) && !current[k]?.trim()) {
      values[k] = was;
      filled.push(k);
    } else if (!(CARRY_OVER as readonly string[]).includes(k)) hints[k] = was;
  }
  return { values, filled, hints };
}

/** Where to look up the new edition's route and times: the official site, ProCyclingStats and FirstCycling. */
export function lookupLinks(reg: RegistryRace, year: number): InfoLink[] {
  const out: InfoLink[] = [];
  if (reg.officialSite) out.push({ text: "Official site", url: reg.officialSite });
  if (reg.pcs) out.push({ text: "ProCyclingStats", url: "https://www.procyclingstats.com/race/" + reg.pcs + "/" + year });
  if (reg.firstcycling !== undefined && String(reg.firstcycling).trim()) out.push({ text: "FirstCycling", url: "https://firstcycling.com/race.php?r=" + String(reg.firstcycling).trim() + "&y=" + year });
  return out;
}

/** The season with the saved values laid over its races, by race id. */
export function seasonWithValues(season: Season, values: Record<string, ModValues>): Season {
  return { ...season, races: season.races.map((r) => (values[r.race] ? withValues(r, values[r.race]!) : r)) };
}

/** The season as YAML, to copy into the season file in git (the master). */
export function seasonYaml(season: Season): string {
  return stringify(season, { lineWidth: 0 });
}
