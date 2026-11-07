import { describe, expect, it } from "vitest";
import { type ListRace, NO_FILTER, chipCounts, classGroup, groupRaces, passes, raceType, readFilter } from "../src/core";

const R = (name: string, category: string, date: string, cls: string, status: ListRace["status"] = "needs"): ListRace => ({ id: name + category, name, category, date, class: cls, status });
const races = [
  R("Strade Bianche", "ME", "2027-03-06", "1.UWT", "past"),
  R("Milano-Sanremo Donne", "WE", "2027-03-20", "1.WWT", "ready"),
  R("Milano-Sanremo", "ME", "2027-03-20", "1.UWT"),
  R("Scheldeprijs", "ME", "2027-04-07", "1.Pro"),
  R("Liège-Bastogne-Liège Femmes", "WE", "2027-04-25", "1.WWT"),
  R("Giro d'Italia", "ME", "2027-05-08", "2.UWT"),
  R("Tour de Bretagne", "ME", "2027-04-26", "2.2"),
  R("Belgian Championships ITT", "WE", "2027-06-24", "CN"),
];

describe("the race list filters", () => {
  it("know the category and the type of a race", () => {
    expect(["1.UWT", "2.WWT", "1.Pro", "2.Pro", "1.1", "2.1", "2.2", "2.2U", "CN", "WC", undefined].map(classGroup)).toEqual(["WT", "WT", "PRO", "PRO", "1", "1", "2", "2", "CH", "CH", "CH"]);
    expect(raceType("2.UWT", "Giro d'Italia")).toBe("stage");
    expect(raceType("CN", "Belgian Championships ITT")).toBe("tt");
    expect(raceType("1.UWT", "Paris-Roubaix")).toBe("oneday");
  });

  it("widen the choice inside a row and narrow it between rows", () => {
    const names = (f: Partial<typeof NO_FILTER>) => races.filter((r) => passes(r, { ...NO_FILTER, ...f })).map((r) => r.name);
    expect(names({ classes: ["WT", "PRO"] })).toHaveLength(6);
    expect(names({ classes: ["WT"], types: ["stage"] })).toEqual(["Giro d'Italia"]);
    expect(names({ sex: "WE", statuses: ["needs"] })).toEqual(["Liège-Bastogne-Liège Femmes", "Belgian Championships ITT"]);
    expect(names({ q: "liege" })).toEqual(["Liège-Bastogne-Liège Femmes"]);
  });

  it("group by month, category or type, with the past races apart", () => {
    const byMonth = groupRaces(races, NO_FILTER);
    expect(byMonth.groups.map((g) => g.name + " " + g.races.length)).toEqual(["March 2", "April 3", "May 1", "June 1"]);
    expect(byMonth.groups[0]!.races.map((r) => r.category)).toEqual(["ME", "WE"]);
    expect(byMonth.past.map((r) => r.name)).toEqual(["Strade Bianche"]);
    expect(groupRaces(races, { ...NO_FILTER, groupBy: "class" }).groups.map((g) => g.name)).toEqual(["WorldTour", "ProSeries", "Class 2", "Championships"]);
    expect(groupRaces(races, { ...NO_FILTER, groupBy: "type", sex: "ME" }).groups.map((g) => g.name + " " + g.races.length)).toEqual(["One-day 2", "Stage races 2"]);
  });

  it("count the races each chip covers for the chosen sex", () => {
    expect(chipCounts(races, "WE")).toMatchObject({ WT: 2, CH: 1, oneday: 2, tt: 1, needs: 2, ready: 1 });
  });

  it("read a saved filter back safely", () => {
    expect(readFilter(JSON.stringify({ sex: "WE", classes: ["WT", "nonsense"], groupBy: "type" }))).toEqual({ ...NO_FILTER, sex: "WE", classes: ["WT"], groupBy: "type" });
    expect(readFilter("not json")).toEqual(NO_FILTER);
    expect(readFilter(null)).toEqual(NO_FILTER);
  });
});
