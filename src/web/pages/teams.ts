import lineageYaml from "../../../data/cube/team-lineage.yaml";
import seasonsYaml from "../../../data/cube/seasons.yaml";
import {
  CATEGORY_NAMES,
  UCI_BEST_RIDERS,
  beatenByLowerLevel,
  beatenMarkdown,
  combineMerged,
  compareToLastYear,
  comparisonMarkdown,
  emptyCube,
  fetchSection,
  fetchSectionList,
  fetchTeamName,
  fetchWikidataTeams,
  hasLevels,
  monthlyMarkdown,
  monthlyOverview,
  namesInOtherSeasons,
  ofCategory,
  onlyWorldAndPro,
  parseLineage,
  parseOpenSeasons,
  parseTeamList,
  seasonLevels,
  seasonPoints,
  seasonTable,
  seasonTableMarkdown,
  setLevels,
  weeklyMarkdown,
  weeklyPoints,
  wikidataTeamList,
  withoutSeasons,
} from "../../core";
import type { Category, Cube, ListedTeam, TeamWeeks, WikidataTeamStatus } from "../../core";
import { importCaptureFiles } from "../capture-import";
import { weekCharts } from "../charts";
import { $, NL, copy, el, tick } from "../dom";
import type { Store } from "../store";

const lineage = parseLineage(lineageYaml);
const openSeasons = parseOpenSeasons(seasonsYaml);
const FIRST_WOMENS_PROTEAMS = 2025; // the season in which the UCI started the level

export function initTeams(store: Store): void {
  const category = () => $<HTMLSelectElement>("cubecat").value as Category;
  const seasonsOf = (cube: Cube): number[] => [...new Set(cube.teamSnapshots.map((s) => s.season))].sort((a, b) => b - a);

  function summary(): string {
    const races = store.cube.raceResults?.length ?? 0;
    if (!store.cube.teamSnapshots.length) return races ? races + " race results, no team rankings yet." : "No rankings yet. Capture them on UCI DataRide and open the file here.";
    return (["ME", "WE"] as const)
      .map((c) => {
        const cube = ofCategory(store.cube, c);
        const bySeason = seasonsOf(cube).map((y) => y + ": " + cube.teamSnapshots.filter((s) => s.season === y).length);
        const partial = cube.teamSnapshots.filter((s) => !s.complete).length;
        return CATEGORY_NAMES[c] + ": " + (bySeason.length ? cube.teamSnapshots.length + " team rankings (" + bySeason.join(", ") + ")" : "no team rankings") + (partial ? ", " + partial + " not complete (not every page was captured)" : "");
      })
      .join("; ");
  }

  const tip = el("div", { class: "tip" });
  document.body.append(tip);
  const remembered = () => "weekteam-" + category();

  function weekly(): void {
    const merges = category() === "ME" && $<HTMLInputElement>("cubecombine").checked ? lineage.merges : [];
    const limit = UCI_BEST_RIDERS[category()];
    $("weekucin").textContent = String(limit);
    const { seasons: years, teams } = weeklyPoints(store.cube, category(), merges, $<HTMLInputElement>("weekuci").checked ? limit : undefined);
    const select = $<HTMLSelectElement>("weekteam");
    const out = $("weekout");
    const shown = select.value; // ticking the box must not jump to another team
    select.replaceChildren(...teams.map((t) => el("option", { value: t.key, textContent: t.name })));
    if (!teams.length) {
      out.replaceChildren(el("p", { class: "mut", textContent: "No race results yet. Capture them on the Collect page, or open your captured files here." }));
      return;
    }
    const latest = years[years.length - 1]!;
    const wanted = tick(remembered()) ?? shown;
    const team = teams.find((t) => t.key === wanted) ?? teams.reduce((a, b) => (seasonPoints(b, latest) > seasonPoints(a, latest) ? b : a));
    select.value = team.key;
    const weeksOf = (y: number) => teams.flatMap((t) => [...(t.seasons.get(y)?.keys() ?? [])]);
    const weeks = Math.max(52, ...years.flatMap(weeksOf)); // some years have a week 53
    const joined = merges.filter((m) => team.key === "#" + m.into).map((m) => " " + (m.note ?? "Team " + m.from + " is counted in this team.")).join("");
    const md = weeklyMarkdown(team, years);
    const button = el("button", { textContent: "Copy markdown" });
    button.onclick = () => copy(md, button);
    out.replaceChildren(
      ...weekCharts(team, years, weeks, Math.max(...weeksOf(latest)), tip, joined),
      el("div", { class: "card" }, el("div", { class: "row" }, el("strong", { textContent: "Points per week as a table" }), button), el("details", {}, el("summary", { textContent: "Show the table" }), el("pre", { textContent: md }))),
    );
  }
  $("weekteam").onchange = () => {
    tick(remembered(), $<HTMLSelectElement>("weekteam").value);
    weekly();
  };
  $("weekuci").onchange = weekly;

  function refresh(): void {
    $("cubemsg").textContent = summary();
    weekly();
    const cube = ofCategory(store.cube, category());
    const showOpen = $<HTMLInputElement>("cubeopen").checked;
    const ys = seasonsOf(cube).filter((y) => showOpen || !openSeasons.includes(y));
    if (!ys.length) {
      $("cubeout").replaceChildren();
      return;
    }
    const yearInput = $<HTMLInputElement>("cubeyear");
    if (!yearInput.value || !ys.includes(Number(yearInput.value))) yearInput.value = String(ys[0]);
    const year = Number(yearInput.value);
    const dates = cube.teamSnapshots.filter((s) => s.season === year).map((s) => s.date);
    const cutoffInput = $<HTMLInputElement>("cubecutoff");
    if (!cutoffInput.value || cutoffInput.value.slice(0, 4) !== String(year)) cutoffInput.value = dates[dates.length - 1] ?? year + "-12-31";
    const top = Number($<HTMLInputElement>("cubetop").value) || 20;

    // Merged teams (Lotto + Intermarché-Wanty before 2026) are added together when the box is ticked.
    const base = showOpen ? cube : withoutSeasons(cube, openSeasons);
    const combine = category() === "ME" && $<HTMLInputElement>("cubecombine").checked;
    const merged = combine ? combineMerged(base, lineage) : base;
    const anyLevels = ys.some((y) => hasLevels(cube, y));
    const view = anyLevels && $<HTMLInputElement>("cubelevelonly").checked ? onlyWorldAndPro(merged) : merged;
    const cmp = compareToLastYear(view, year, cutoffInput.value, { top });
    const monthly = monthlyOverview(view, year, { top });
    const mergeNote =
      combine && lineage.merges.length
        ? NL + NL + "Merged teams: " + lineage.merges.map((m) => (m.note ?? "team " + m.from + " merged into team " + m.into) + " (" + m.effective + ")").join("; ") +
          ". Earlier seasons add the two teams' points together; a rank in those seasons is where the combined total would stand among the captured teams."
        : "";
    const blocks: [string, string][] = [
      ["Seasons side by side (latest ranking of each season)", seasonTableMarkdown(seasonTable(view, { top })) + mergeNote],
      ["Season to date against the same date last year", comparisonMarkdown(cmp, year, cutoffInput.value)],
      ["Points earned per month against last year", monthlyMarkdown(monthly, year)],
    ];
    if (anyLevels) {
      const results = ys.slice().sort((a, b) => a - b).filter((y) => hasLevels(cube, y)).map((y) => ({ season: y, res: beatenByLowerLevel(base, y) }));
      blocks.unshift(["WorldTeams and ProTeams beaten by lower-level teams", beatenMarkdown(results)]);
    }
    const out = $("cubeout");
    out.replaceChildren();
    for (const [title, md] of blocks) {
      const b = el("button", { textContent: "Copy markdown" });
      b.onclick = () => copy(md, b);
      out.append(el("div", { class: "card" }, el("div", { class: "row" }, el("strong", { textContent: title }), b), el("pre", { textContent: md })));
    }
  }

  $<HTMLInputElement>("capturefile").onchange = async (e) => {
    const files = [...((e.target as HTMLInputElement).files ?? [])];
    const lines = await importCaptureFiles(store, files);
    refresh();
    $("cubemsg").textContent = lines.join(" | ") + " | " + summary();
  };
  $("cubeclear").onclick = async () => {
    if (!confirm("Delete all captured team rankings and team levels, all race results and the queue of races from this browser? You cannot undo this. Only a saved database file or your captured files bring the data back. To save the database, press Cancel and open the Data page. Your season, race registry, race names, joins and links stay.")) return;
    store.cube = emptyCube();
    await store.saveCube();
    refresh();
  };
  for (const id of ["cubecat", "cubeyear", "cubecutoff", "cubetop", "cubecombine", "cubeopen", "cubelevelonly"]) $(id).onchange = refresh;

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  $("cubelevels").onclick = async () => {
    const msg = $("cubemsg");
    const chosen = category();
    const men = chosen === "ME";
    const cube = ofCategory(store.cube, chosen);
    const years = seasonsOf(cube).filter((y) => !hasLevels(cube, y));
    if (!years.length) {
      msg.textContent = CATEGORY_NAMES[chosen] + ": the team levels of every captured season are already here.";
      return;
    }
    const lines: string[] = [];
    let wikidata: WikidataTeamStatus[] | undefined;
    try {
      msg.textContent = "Fetching the WorldTeam list structure from Wikipedia ...";
      // men: one article with a section per year; women: a section of each season's own page
      const menSections = men ? await fetchSectionList("UCI WorldTeam") : [];
      for (const y of years) {
        await sleep(1200); // one request at a time, with a pause: Wikipedia limits bursts
        msg.textContent = "Fetching " + y + " ...";
        try {
          const snap = cube.teamSnapshots.filter((s) => s.season === y).sort((a, b) => b.date.localeCompare(a.date))[0]!;
          const wtPage = men ? "UCI WorldTeam" : y + " UCI Women's World Tour";
          const wtIdx = men
            ? menSections.find((s) => s.line === String(y))?.index
            : (await fetchSectionList(wtPage)).find((s) => s.line === "Teams" || s.line.endsWith("WorldTeams"))?.index;
          if (!men) await sleep(1200);
          let wtList = wtIdx ? parseTeamList(await fetchSection(wtPage, wtIdx)) : [];
          await sleep(1200);
          let ptList: ListedTeam[] | undefined;
          let ptWhy = "its list could not be read";
          if (men) {
            try {
              ptList = parseTeamList(await fetchSection("List of " + y + " UCI ProTeams and Continental teams", "1"));
            } catch (e) {
              ptWhy = e instanceof Error ? e.message : String(e); // no such page for 2023 and 2024: Wikidata fills the gap below, and the reason is shown
            }
          } else ptWhy = "it lists only the present women's ProTeams";
          const fromWikidata: string[] = [];
          if (!wtList.length) {
            wikidata ??= await fetchWikidataTeams(chosen);
            wtList = wikidataTeamList(wikidata, "WT", y);
            fromWikidata.push("WorldTeams from Wikidata (" + (wtIdx ? "Wikipedia's list could not be read" : "Wikipedia has no section for the year") + ")");
          }
          if (!ptList?.length && (men || y >= FIRST_WOMENS_PROTEAMS)) {
            wikidata ??= await fetchWikidataTeams(chosen);
            ptList = wikidataTeamList(wikidata, "PT", y);
            fromWikidata.push("ProTeams from Wikidata (Wikipedia: " + ptWhy + ")");
          }
          const others = namesInOtherSeasons(cube, snap);
          let { levels, unmatched } = seasonLevels(wtList, ptList, snap.teams, others);
          // a list may still carry a team's old code (FOR for Euskaltel–Euskadi): ask Wikipedia for the name behind each code not found and match that
          const named = new Map<string, string>();
          for (const u of unmatched) {
            if (u.name) continue;
            await sleep(1200);
            const name = await fetchTeamName(u.template ?? u.code + "|" + y);
            if (name) named.set(u.code, name);
          }
          if (named.size) {
            const withName = (l: ListedTeam): ListedTeam => (named.has(l.code) ? { ...l, name: named.get(l.code) } : l);
            ({ levels, unmatched } = seasonLevels(wtList.map(withName), ptList?.map(withName), snap.teams, others));
          }
          setLevels(store.cube, y, levels);
          const byName = [...named].filter(([code]) => !unmatched.some((u) => u.code === code)).map(([code, name]) => code + " = " + name);
          const lost = unmatched.map((t) => t.name ?? t.code);
          lines.push(
            y + ": " + levels.WT.length + " of " + wtList.length + " WorldTeams" + (ptList ? ", " + levels.PT.length + " of " + ptList.length + " ProTeams" : "") + " found in the captured ranking" +
              (ptList ? "" : " (no women's ProTeams before " + FIRST_WOMENS_PROTEAMS + ")") +
              (fromWikidata.length ? " - " + fromWikidata.join("; ") : "") +
              (byName.length ? " (matched by name: " + byName.join(", ") + ")" : "") +
              (lost.length ? " (not found: " + lost.join(", ") + ")" : ""),
          );
        } catch (e) {
          lines.push(y + ": no levels loaded (" + (e instanceof Error ? e.message : String(e)) + ")");
        }
      }
    } catch (e) {
      lines.push("Stopped: " + (e instanceof Error ? e.message : String(e)) + ". What was fetched so far is kept; try again later for the rest.");
    }
    await store.saveCube();
    refresh();
    $("cubemsg").textContent = lines.join(" | ");
  };

  store.onChange(refresh);
  refresh();
}
