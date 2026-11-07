import { raceKind } from "./dataride";

/**
 * The race list of the moderator app: a men/women switch, a search box, chips by category (the UCI class), by type
 * and by status, and grouping by month, category or type. Chips in one row widen the choice (WorldTour or
 * ProSeries); the rows narrow each other (WorldTour and stage races). Past races are kept apart, folded away.
 */
export type ClassGroup = "WT" | "PRO" | "1" | "2" | "CH";
export type RaceType = "oneday" | "stage" | "tt";
export type RaceStatus = "needs" | "ready" | "past";

export const CLASS_GROUPS: [ClassGroup, string][] = [["WT", "WorldTour"], ["PRO", "ProSeries"], ["1", "Class 1"], ["2", "Class 2"], ["CH", "Championships"]];
export const RACE_TYPES: [RaceType, string][] = [["oneday", "One-day"], ["stage", "Stage races"], ["tt", "Time trials"]];
export const STATUSES: [Exclude<RaceStatus, "past">, string][] = [["needs", "Needs values"], ["ready", "Ready"]];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 1.UWT / 2.WWT -> WorldTour, 1.Pro -> ProSeries, 1.1 / 2.2 -> Class 1 / 2, CN / WC / CC -> championships. */
export function classGroup(cls: string | undefined): ClassGroup {
  const c = (cls ?? "").toUpperCase();
  if (/WT$/.test(c)) return "WT";
  if (/PRO$/.test(c)) return "PRO";
  if (/^[12]\.1$/.test(c)) return "1";
  if (/^[12]\.2/.test(c)) return "2";
  return "CH";
}

/** A stage race by its class (2.x), a time trial by its name, else a one-day race. */
export function raceType(cls: string | undefined, name: string): RaceType {
  if (/^2\./.test(cls ?? "")) return "stage";
  return raceKind(name) === "road" ? "oneday" : "tt";
}

export interface ListRace {
  id: string;
  name: string;
  category: string; // ME / WE
  date: string;
  class?: string;
  status: RaceStatus;
}

export interface ListFilter {
  sex: "" | "ME" | "WE";
  q: string;
  classes: ClassGroup[];
  types: RaceType[];
  statuses: RaceStatus[];
  groupBy: "month" | "class" | "type";
}

export const NO_FILTER: ListFilter = { sex: "", q: "", classes: [], types: [], statuses: [], groupBy: "month" };

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Does the race pass the switch, the search and every chip row? */
export function passes(r: ListRace, f: ListFilter): boolean {
  if (f.sex && r.category !== f.sex) return false;
  if (f.q.trim() && !fold(r.name).includes(fold(f.q.trim()))) return false;
  if (f.classes.length && !f.classes.includes(classGroup(r.class))) return false;
  if (f.types.length && !f.types.includes(raceType(r.class, r.name))) return false;
  if (f.statuses.length && !f.statuses.includes(r.status)) return false;
  return true;
}

/** How many races of the chosen sex each chip covers, by chip value. */
export function chipCounts(races: ListRace[], sex: ListFilter["sex"]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of races) {
    if (sex && r.category !== sex) continue;
    for (const k of [classGroup(r.class), raceType(r.class, r.name), r.status]) out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/** The races that pass, grouped (in calendar or chip order, by date inside a group), and the past ones apart. */
export function groupRaces<R extends ListRace>(races: R[], f: ListFilter): { groups: { name: string; races: R[] }[]; past: R[] } {
  const shown = races.filter((r) => passes(r, f)).sort((a, b) => a.date.localeCompare(b.date) || a.category.localeCompare(b.category));
  const groupOf = (r: R) => (f.groupBy === "class" ? CLASS_GROUPS.find((c) => c[0] === classGroup(r.class))![1] : f.groupBy === "type" ? RACE_TYPES.find((t) => t[0] === raceType(r.class, r.name))![1] : MONTHS[Number(r.date.slice(5, 7)) - 1] ?? "No date");
  const order = f.groupBy === "class" ? CLASS_GROUPS.map((c) => c[1]) : f.groupBy === "type" ? RACE_TYPES.map((t) => t[1]) : [...MONTHS, "No date"];
  const by = new Map<string, R[]>(order.map((g) => [g, []]));
  for (const r of shown) if (r.status !== "past") by.get(groupOf(r))!.push(r);
  return { groups: [...by].filter(([, rs]) => rs.length).map(([name, rs]) => ({ name, races: rs })), past: shown.filter((r) => r.status === "past") };
}

/** A saved filter read back: anything unknown is dropped, so an old or damaged one cannot break the list. */
export function readFilter(json: string | null | undefined): ListFilter {
  try {
    const v = JSON.parse(json ?? "") as Partial<ListFilter>;
    const pick = <T extends string>(xs: unknown, ok: readonly T[]): T[] => (Array.isArray(xs) ? xs.filter((x): x is T => ok.includes(x as T)) : []);
    return {
      sex: v.sex === "ME" || v.sex === "WE" ? v.sex : "",
      q: typeof v.q === "string" ? v.q : "",
      classes: pick(v.classes, CLASS_GROUPS.map((c) => c[0])),
      types: pick(v.types, RACE_TYPES.map((t) => t[0])),
      statuses: pick(v.statuses, ["needs", "ready", "past"] as const),
      groupBy: v.groupBy === "class" || v.groupBy === "type" ? v.groupBy : "month",
    };
  } catch {
    return { ...NO_FILTER };
  }
}
