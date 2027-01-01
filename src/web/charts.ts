import { seasonPoints, weekDays } from "../core";
import type { TeamWeeks } from "../core";
import { el } from "./dom";

/** The points-per-week charts of one team, shown on the points comparison and on the team's own page. */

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

/** Both charts, each in a box: one column per week for every year, and the running totals. */
export function weekCharts(team: TeamWeeks, years: number[], weeks: number, lastWeek: number, tip: HTMLElement, note = ""): HTMLElement[] {
  const card = (title: string, ...kids: (Node | string)[]) => el("div", { class: "card" }, el("strong", { textContent: title }), ...kids);
  const chart = (svg: Element) => el("div", { class: "chart" }, svg);
  return [
    card("Points in each week", el("div", { class: "mut", textContent: "Point at a column to see the races of that week." + note }), chart(weekColumns(team, years, weeks, tip))),
    card("Points so far in the year", el("div", { class: "row mut" }, ...years.map((y, p) => el("span", {}, key(SERIES[p]!), String(y)))), chart(runningTotals(team, years, weeks, lastWeek, tip))),
  ];
}
