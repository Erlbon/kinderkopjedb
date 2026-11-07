import type { ModValues } from "../../../../src/core/mod-app.ts";
import type { Edition, EditionMatch, FoundPost } from "../../../../src/core/thread-match.ts";

/** An edition as the finder lists it (from editions.json, written by scripts/thread-editions.mjs). */
export type EditionEntry = Edition & { key: string };

export type ErrorRsp = { error: string; status: number };

export type EditionsRsp = { editions: EditionEntry[] };

/** Search one edition (by its place in the list) in one subreddit. */
export type SearchReq = { index: number; subreddit: string };
export type SearchRsp = {
  edition: EditionEntry;
  queries: { query: string; posts: number }[];
  match: EditionMatch;
};

/** Fetch posts by id (the second pass finds threads in other races' searches, without their text). */
export type PostsReq = { ids: string[] };
export type PostsRsp = { posts: FoundPost[] };

// ---- the race threads post (moderator app v1: the monuments) ----

/** A race of the season in the list. needs = values still TBC, ready = complete, past = race day has gone. */
export type RaceRow = { id: string; name: string; category: string; date: string; class?: string; status: "needs" | "ready" | "past"; missing: number };

export type SeasonRsp = { season: number; races: RaceRow[] };

export type DraftReq = { race: string };
export type DraftRsp = {
  race: RaceRow;
  title: string;
  body: string;
  warnings: string[];
  schedule: string;
  values: ModValues;
  saved?: { by: string; at: string };
  /** Where to look up the new edition: the official site, ProCyclingStats, FirstCycling. */
  lookup: { text: string; url?: string }[];
  /** Last year's thread, what was special to it, and the values read from it (for the form). */
  lastYear?: { title: string; permalink: string; hints: string[]; values?: ModValues } | { error: string };
};

export type ValuesReq = { race: string; values: ModValues };

export type ExportRsp = { yaml: string };

export const Endpoint = {
  Editions: "api/editions",
  Search: "api/search",
  Posts: "api/posts",
  OnMenuNewPost: "internal/on/menu/new-post",
  Season: "api/threads/season",
  Draft: "api/threads/draft",
  Values: "api/threads/values",
  Export: "api/threads/export",
  OnMenuNewThreadsPost: "internal/on/menu/new-threads-post",
} as const;
export type Endpoint = (typeof Endpoint)[keyof typeof Endpoint];

export const EndpointMethod = {
  [Endpoint.Editions]: "GET",
  [Endpoint.Search]: "POST",
  [Endpoint.Posts]: "POST",
  [Endpoint.OnMenuNewPost]: "POST",
  [Endpoint.Season]: "GET",
  [Endpoint.Draft]: "POST",
  [Endpoint.Values]: "POST",
  [Endpoint.Export]: "GET",
  [Endpoint.OnMenuNewThreadsPost]: "POST",
} as const satisfies { [endpoint: string]: "GET" | "POST" };
