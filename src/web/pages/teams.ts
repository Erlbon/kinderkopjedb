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
  weekDays,
  weeklyMarkdown,
  weeklyPoints,
  wikidataTeamList,
  withoutSeasons,
} from "../../core";
import type { Category, Cube, ListedTeam, TeamWeeks, WikidataTeamStatus } from "../../core";
import { importCaptureFiles } from "../capture-import";
import { $, NL, copy, el, tick } from "../dom";
import type { Store } from "../store";

const lineage = parseLineage(lineageYaml);
const openSeasons = parseOpenSeasons(seasonsYaml);
const FIRST_WOMENS_PROTEAMS = 2025; // the season in which the UCI started the level

// ---------- points per week: the charts of one team ----------
const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)"]; // oldest year first
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 86400000;
const WIDTH = 960;
const LEFT = 48;
const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

function draw(name: string, attrs: Record<string, string | number>, parent?: Element, text?: string): Element {
  const e = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
}

/** The first round number at or above v, for the top of a scale. */
function roundUp(v: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
  return p * [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((m) => m * p >= v)!;
}

/** Month names along an axis, at the 1st of each month of `year`; x(0) is the start of week 1. */
function months(parent: Element, year: number, y: number, x: (weeks: number) => number): void {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week1 = jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * DAY;
  MONTHS.forEach((m, i) => {
    const at = x((Date.UTC(year, i, 1) - week1) / (7 * DAY));
    draw("line", { x1: at, x2: at, y1: y, y2: y + 4 }, parent);
    draw("text", { x: at + 3, y: y + 15 }, parent, m);
  });
}

function showTip(tip: HTMLElement, ev: MouseEvent, head: string, lines: (Node | string)[][]): void {
  tip.replaceChildren(el("div", { class: "mut", textContent: head }), ...lines.map((l) => el("div", {}, ...l)));
  tip.style.display = "block";
  const box = tip.getBoundingClientRect();
  const x = ev.clientX + 14 + box.width > window.innerWidth - 8 ? ev.clientX - box.width - 14 : ev.clientX + 14;
  const y = ev.clientY + 14 + box.height > window.innerHeight - 8 ? ev.clientY - box.height - 14 : ev.clientY + 14;
  tip.style.left = Math.max(8, x) + "px";
  tip.style.top = Math.max(8, y) + "px";
}

function key(color: string): HTMLElement {
  const k = el("span", { class: "key" });
  k.setAttribute("style", "border-top-color:" + color);
  return k;
}

/** One panel of columns per year, the same scale in all. */
function weekColumns(team: TeamWeeks, years: number[], weeks: number, tip: HTMLElement): Element {
  const slot = (WIDTH - LEFT - 12) / weeks;
  const titleH = 24;
  const plotH = 100;
  const panelH = titleH + plotH + 28;
  const max = roundUp(Math.max(...years.flatMap((y) => [...(team.seasons.get(y)?.values() ?? [])].map((w) => w.points))));
  const svg = draw("svg", { viewBox: "0 0 " + WIDTH + " " + panelH * years.length, role: "img", "aria-label": "Points of " + team.name + " in each week, one panel per year" });
  years.forEach((year, p) => {
    const panel = draw("g", { transform: "translate(0," + p * panelH + ")" }, svg);
    draw("rect", { x: LEFT, y: 4, width: 14, height: 8, rx: 2, style: "fill:" + SERIES[p] }, panel);
    draw("text", { x: LEFT + 20, y: 12, class: "big" }, panel, String(year));
    draw("text", { x: LEFT + 62, y: 12 }, panel, num(seasonPoints(team, year)) + " points");
    const plot = draw("g", { transform: "translate(0," + titleH + ")" }, panel);
    const yOf = (v: number) => plotH - (v / max) * plotH;
    for (const v of [0, max / 2, max]) {
      draw("line", { x1: LEFT, x2: WIDTH - 12, y1: yOf(v), y2: yOf(v) }, plot);
      draw("text", { x: LEFT - 8, y: yOf(v) + 4, "text-anchor": "end" }, plot, num(v));
    }
    const cells = team.seasons.get(year);
    const best = [...(cells ?? [])].sort((a, b) => b[1].points - a[1].points).slice(0, 2).map(([w]) => w);
    for (let week = 1; week <= weeks; week++) {
      const cell = cells?.get(week);
      const x = LEFT + (week - 1) * slot;
      let bar: Element | undefined;
      if (cell) {
        const w = Math.min(24, slot - 2);
        const at = x + (slot - w) / 2;
        const top = yOf(cell.points);
        const r = Math.min(4, (plotH - top) / 2);
        bar = draw("path", { style: "fill:" + SERIES[p], d: "M" + at + "," + plotH + "V" + (top + r) + "Q" + at + "," + top + " " + (at + r) + "," + top + "H" + (at + w - r) + "Q" + (at + w) + "," + top + " " + (at + w) + "," + (top + r) + "V" + plotH + "Z" }, plot);
        if (best.includes(week)) draw("text", { x: at + w / 2, y: top - 4, "text-anchor": "middle", class: "ink" }, plot, num(cell.points));
      }
      const hit = draw("rect", { class: "hit", x, y: 0, width: slot, height: plotH }, plot) as SVGElement;
      hit.onpointermove = (ev) => {
        bar?.classList.add("hot");
        const races = [...(cell?.races ?? [])].sort((a, b) => b[1] - a[1]).slice(0, 5);
        showTip(tip, ev, "Week " + week + ", " + weekDays(year, week) + " " + year, [[key(SERIES[p]!), el("b", { textContent: num(cell?.points ?? 0) + " points" })], ...races.map(([name, points]) => [num(points) + "  " + name])]);
      };
      hit.onpointerleave = () => {
        bar?.classList.remove("hot");
        tip.style.display = "none";
      };
    }
    months(plot, year, plotH, (w) => LEFT + w * slot);
  });
  return svg;
}

/** The running totals of the years as lines. The newest year stops at `lastWeek`, the last week with any result. */
function runningTotals(team: TeamWeeks, years: number[], weeks: number, lastWeek: number, tip: HTMLElement): Element {
  const height = 300;
  const plotH = height - 40;
  const plotW = WIDTH - LEFT - 130;
  const step = plotW / (weeks - 1);
  const latest = years[years.length - 1]!;
  const totals = years.map((year) => {
    let sum = 0;
    return Array.from({ length: year === latest ? lastWeek : weeks }, (_, i) => (sum = Math.round((sum + (team.seasons.get(year)?.get(i + 1)?.points ?? 0)) * 100) / 100));
  });
  const max = roundUp(Math.max(...totals.map((t) => t[t.length - 1]!)));
  const xOf = (week: number) => LEFT + (week - 1) * step;
  const yOf = (v: number) => 12 + plotH - (v / max) * plotH;
  const svg = draw("svg", { viewBox: "0 0 " + WIDTH + " " + height, role: "img", "aria-label": "Running total of the points of " + team.name + ", one line per year" }) as SVGElement;
  for (const v of [0, max / 2, max]) {
    draw("line", { x1: LEFT, x2: LEFT + plotW, y1: yOf(v), y2: yOf(v) }, svg);
    draw("text", { x: LEFT - 8, y: yOf(v) + 4, "text-anchor": "end" }, svg, num(v));
  }
  months(svg, latest, 12 + plotH, (w) => LEFT + Math.max(0, w - 0.5) * step);
  totals.forEach((t, p) => {
    draw("path", { class: "line", style: "stroke:" + SERIES[p], d: "M" + t.map((v, i) => xOf(i + 1) + "," + yOf(v)).join("L") }, svg);
    draw("circle", { cx: xOf(t.length), cy: yOf(t[t.length - 1]!), r: 4, style: "fill:" + SERIES[p] }, svg);
  });
  // the labels at the line ends, pushed apart where two totals are close
  const ends = totals.map((t, p) => ({ x: xOf(t.length) + 10, y: yOf(t[t.length - 1]!) + 4, text: years[p] + "  " + num(t[t.length - 1]!) })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => {
    if (i) e.y = Math.max(e.y, ends[i - 1]!.y + 15);
    draw("text", { x: e.x, y: e.y, class: "ink" }, svg, e.text);
  });
  const cross = draw("line", { y1: 12, y2: 12 + plotH, style: "display:none" }, svg) as SVGElement;
  const hit = draw("rect", { class: "hit", x: LEFT, y: 12, width: plotW, height: plotH }, svg) as SVGElement;
  hit.onpointermove = (ev) => {
    const box = svg.getBoundingClientRect();
    const week = Math.max(1, Math.min(weeks, Math.round((((ev.clientX - box.left) / box.width) * WIDTH - LEFT) / step) + 1));
    cross.setAttribute("x1", String(xOf(week)));
    cross.setAttribute("x2", String(xOf(week)));
    cross.style.display = "";
    const lines = years.flatMap((year, p) => {
      const total = totals[p]![week - 1];
      const got = team.seasons.get(year)?.get(week)?.points;
      return total === undefined ? [] : [[key(SERIES[p]!), el("b", { textContent: num(total) }), "  " + year + (got ? "  +" + num(got) + " this week" : "")]];
    });
    showTip(tip, ev, "Week " + week + " (" + weekDays(latest, week) + " in " + latest + ")", lines);
  };
  hit.onpointerleave = () => {
    cross.style.display = "none";
    tip.style.display = "none";
  };
  return svg;
}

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
    const card = (title: string, ...kids: (Node | string)[]) => el("div", { class: "card" }, el("strong", { textContent: title }), ...kids);
    const chart = (svg: Element) => el("div", { class: "chart" }, svg);
    out.replaceChildren(
      card("Points in each week", el("div", { class: "mut", textContent: "Point at a column to see the races of that week." + joined }), chart(weekColumns(team, years, weeks, tip))),
      card("Points so far in the year", el("div", { class: "row mut" }, ...years.map((y, p) => el("span", {}, key(SERIES[p]!), String(y)))), chart(runningTotals(team, years, weeks, Math.max(...weeksOf(latest)), tip))),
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
