// The race threads post (moderator app v1): the season's races, a draft of each thread, the yearly values the
// moderators fill in, and the export back to KinderkopjeDB. The profile, the registry and the season are built
// into the app (decision 2A); the values the moderators save are kept on Reddit and laid over the season (1A).
import { context, reddit, redis } from "@devvit/web/server";
import { lastYearHints, type Learned } from "../../../../src/core/learn.ts";
import { parseProfile, parseRegistry, parseSeason } from "../../../../src/core/load.ts";
import { type ModValues, VALUE_FIELDS, lookupLinks, scheduleHint, seasonWithValues, seasonYaml, valuesFromThread, valuesOf } from "../../../../src/core/mod-app.ts";
import { renderSeason } from "../../../../src/core/render.ts";
import { parseOldThread } from "../../../../src/core/thread-import.ts";
import { type FoundPost, editionQueries, matchEdition } from "../../../../src/core/thread-match.ts";
import type { Season, Thread } from "../../../../src/core/types.ts";
import profileYaml from "../../../../data/profiles/peloton.yaml";
import registryYaml from "../../../../data/peloton/races.yaml";
import seasonYamlText from "../../../../data/peloton/2027.yaml";
import type { DraftRsp, ErrorRsp, ExportRsp, RaceRow, SeasonRsp } from "../shared/api.ts";

const profile = parseProfile(profileYaml);
const registry = parseRegistry(registryYaml);
const bundled = parseSeason(seasonYamlText, registry);
const year = Number(bundled.season);

/** Last year's threads are on r/peloton, also when the post is tried out on a playtest subreddit. */
const THREADS_SUB = "peloton";

const valuesKey = () => "values:" + year;
// v2: the cached entry carries the values read from the thread
const lastYearKey = (race: string) => "lastyear2:" + year + ":" + race;

type Saved = { values: ModValues; by: string; at: string };

/** Only the subreddit's moderators see the season and save values. */
async function moderator(): Promise<ErrorRsp | undefined> {
  const username = context.username;
  if (!username) return { error: "Log in to use this post.", status: 403 };
  const mods = await reddit.getModerators({ subredditName: context.subredditName, username }).all();
  return mods.length ? undefined : { error: "This post is for the moderators of r/" + context.subredditName + ".", status: 403 };
}

async function savedValues(): Promise<Record<string, Saved>> {
  const all = await redis.hGetAll(valuesKey());
  const out: Record<string, Saved> = {};
  for (const [race, json] of Object.entries(all)) {
    try {
      out[race] = JSON.parse(json) as Saved;
    } catch {
      // a damaged entry is left out rather than breaking the season
    }
  }
  return out;
}

async function season(): Promise<{ season: Season; saved: Record<string, Saved> }> {
  const saved = await savedValues();
  return { season: seasonWithValues(bundled, Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, v.values]))), saved };
}

function row(id: string, s: Season, threads: Thread[]): RaceRow {
  const r = s.races.find((x) => x.race === id)!;
  const reg = registry[id]!;
  const t = threads.find((x) => x.id === id)!;
  const missing = t.warnings.length;
  const past = (r.date ?? "") < new Date().toISOString().slice(0, 10);
  return { id, name: r.name ?? reg.name, category: r.category ?? reg.category, date: r.date ?? "", ...(r.class ? { class: r.class } : {}), status: past ? "past" : missing ? "needs" : "ready", missing };
}

export async function routeSeason(): Promise<SeasonRsp | ErrorRsp> {
  const denied = await moderator();
  if (denied) return denied;
  const { season: s } = await season();
  const threads = renderSeason(profile, registry, s);
  return { season: year, races: s.races.map((r) => row(r.race, s, threads)) };
}

export async function routeDraft(race: string): Promise<DraftRsp | ErrorRsp> {
  const denied = await moderator();
  if (denied) return denied;
  const { season: s, saved } = await season();
  const r = s.races.find((x) => x.race === race);
  if (!r) return { error: "no race " + race + " in " + year, status: 404 };
  const threads = renderSeason(profile, registry, s);
  const t = threads.find((x) => x.id === race)!;
  const mine = saved[race];
  return {
    race: row(race, s, threads),
    title: t.title,
    body: t.body,
    warnings: t.warnings,
    schedule: scheduleHint(r),
    values: valuesOf(r),
    lookup: lookupLinks(registry[race]!, year),
    ...(mine ? { saved: { by: mine.by, at: mine.at } } : {}),
    lastYear: await lastYear(race, r.date ?? ""),
  };
}

export async function routeValues(race: string, values: ModValues): Promise<DraftRsp | ErrorRsp> {
  const denied = await moderator();
  if (denied) return denied;
  if (!bundled.races.some((r) => r.race === race)) return { error: "no race " + race + " in " + year, status: 404 };
  const clean: ModValues = {};
  for (const k of VALUE_FIELDS) {
    const v = values?.[k];
    if (typeof v === "string" && v.trim() !== "") clean[k] = v.slice(0, 4000);
  }
  const saved: Saved = { values: clean, by: context.username ?? "?", at: new Date().toISOString() };
  await redis.hSet(valuesKey(), { [race]: JSON.stringify(saved) });
  return routeDraft(race);
}

export async function routeExport(): Promise<ExportRsp | ErrorRsp> {
  const denied = await moderator();
  if (denied) return denied;
  const { season: s, saved } = await season();
  const who = [...new Set(Object.values(saved).map((v) => v.by))].join(", ");
  const head = "# Exported from the r/" + context.subredditName + " race threads post on " + new Date().toISOString().slice(0, 10) + (who ? " (values by " + who + ")" : "") + ".";
  return { yaml: head + String.fromCharCode(10) + seasonYaml(s) };
}

/**
 * Last year's thread for a race, found on the spot (one search per name), with what was special to that edition:
 * the links the registry does not carry over. Kept for a day, so opening a draft again does not search again.
 */
async function lastYear(race: string, date: string): Promise<DraftRsp["lastYear"]> {
  const cached = await redis.get(lastYearKey(race));
  if (cached) return JSON.parse(cached) as DraftRsp["lastYear"];
  const reg = registry[race]!;
  const r = bundled.races.find((x) => x.race === race)!;
  // about the same day a year earlier: a title without a year is matched by its date
  const before = new Date(Date.parse(date + "T12:00:00Z") - 364 * 86400000).toISOString().slice(0, 10);
  const edition = { name: reg.name, ...(reg.searchNames ? { aliases: reg.searchNames } : {}), year: year - 1, class: r.class, category: reg.category, start: before, end: before };
  let out: DraftRsp["lastYear"];
  try {
    const posts: FoundPost[] = [];
    for (const query of editionQueries(edition)) {
      const found = await reddit.searchPosts({ query, subredditName: THREADS_SUB, sort: "relevance", timeframe: "all", limit: 100, pageSize: 100 }).all();
      for (const p of found) posts.push({ id: p.id, title: p.title, createdAt: p.createdAt.toISOString(), permalink: p.permalink, author: p.authorName, body: p.body });
    }
    const thread = matchEdition(edition, posts).threads.find((x) => x.kind === "race");
    if (!thread) out = { error: "No " + (year - 1) + " thread found for " + reg.name + "." };
    else {
      const parsed = parseOldThread(thread.post.title + String.fromCharCode(10) + (thread.post.body ?? ""));
      parsed.year = year - 1;
      const lasting: Learned = { links: (reg.links ?? []).map((l) => ({ ...l, years: [], kind: "stable" })), cells: [] };
      const label = (id: string) => reg.labels?.[id] ?? profile.infoRows.find((x) => x.id === id)?.label ?? id;
      const hints = (lastYearHints([parsed], lasting)?.rows ?? []).filter((h) => h.row !== "information" || h.links.length).map((h) => label(h.row) + ": " + (h.links.map((l) => l.text).join(" / ") || (h.md ?? "").slice(0, 160)));
      out = { title: thread.post.title, permalink: "https://www.reddit.com" + thread.post.permalink, hints, values: valuesFromThread(parsed) };
    }
  } catch (err) {
    return { error: "The search for last year's thread failed: " + (err instanceof Error ? err.message : String(err)) };
  }
  await redis.set(lastYearKey(race), JSON.stringify(out), { expiration: new Date(Date.now() + 86400000) });
  return out;
}

export async function routeMenuNewThreadsPost() {
  const post = await reddit.submitCustomPost({ title: "Race threads " + year + " (moderators)", entry: "threads" });
  return {
    showToast: { text: "Post " + post.id + " created.", appearance: "success" as const },
    navigateTo: post.url,
  };
}
