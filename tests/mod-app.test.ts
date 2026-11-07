import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { checkValues, linkLines, lookupLinks, parseOldThread, valuesFromThread, withLastYear, parseProfile, parseRegistry, parseSeason, renderSeason, scheduleHint, seasonWithValues, seasonYaml, valuesOf, withValues } from "../src/core";

const read = (p: string) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const profile = parseProfile(read("data/profiles/peloton.yaml"));
const registry = parseRegistry(read("data/peloton/races.yaml"));
const season = parseSeason(read("data/peloton/2027.yaml"), registry);
const NL = String.fromCharCode(10);

describe("the 2027 season for the moderator app", () => {
  it("has the nine monuments, each in the registry, with the titles r/peloton uses", () => {
    const threads = renderSeason(profile, registry, season);
    expect(threads.map((t) => t.title)).toEqual([
      "[Race Thread] 2027 Milano-Sanremo (1.UWT)",
      "[Race Thread] 2027 Milano-Sanremo Donne (1.WWT)",
      "[Race Thread] 2027 Ronde van Vlaanderen ME (1.UWT)",
      "[Race Thread] 2027 Ronde van Vlaanderen WE (1.WWT)",
      "[Race Thread] 2027 Paris-Roubaix Femmes (1.WWT)",
      "[Race Thread] 2027 Paris-Roubaix (1.UWT)",
      "[Race Thread] 2027 Liège-Bastogne-Liège ME (1.UWT)",
      "[Race Thread] 2027 Liège-Bastogne-Liège Femmes (1.WWT)",
      "[Race Thread] 2027 Il Lombardia (1.UWT)",
    ]);
    for (const r of season.races) expect(registry[r.race]!.searchNames?.length, r.race).toBeGreaterThan(0);
  });
});

describe("the yearly values form", () => {
  const roubaix = season.races.find((r) => r.race === "paris-roubaix-we")!;
  const filled = {
    from: "Denain",
    to: "Roubaix",
    length: "148.5km",
    type: "Cobbles",
    finish: "Velodrome",
    start: "14:45",
    end: "18:20",
    previews: "[ProCyclingUK](https://procyclinguk.com/2027-roubaix/) / [Rouleur](https://www.rouleur.cc/roubaix-2027)" + NL + "https://escapecollective.com/x-2027/",
    watch: "Regionally on Eurosport / TNT Sport",
  };

  it("lays the values over the race, and the thread is complete", () => {
    const race = withValues(roubaix, filled);
    expect(race).toMatchObject({ from: "Denain", to: "Roubaix", length: 148.5, start: "14:45", end: "18:20" });
    expect(race.info!.previews).toEqual([
      { text: "ProCyclingUK", url: "https://procyclinguk.com/2027-roubaix/" },
      { text: "Rouleur", url: "https://www.rouleur.cc/roubaix-2027" },
      { text: "escapecollective.com", url: "https://escapecollective.com/x-2027/" },
    ]);
    expect(race.info!.watch).toEqual([{ text: "Regionally on Eurosport / TNT Sport" }]);
    const t = renderSeason(profile, registry, { season: 2027, races: [race] })[0]!;
    expect(t.body).toContain("|11.04|Denain > Roubaix|148.5km|Cobbles|Velodrome|");
    expect(t.body).toContain("14:45 – 18:20 [CEST](https://www.timeanddate.com/worldclock/fixedtime.html?iso=20270411T1245&p1=1440)");
    expect(t.warnings).toEqual([]);
  });

  it("reads the race back into the form, and an emptied field clears the value", () => {
    const race = withValues(roubaix, filled);
    expect(valuesOf(race)).toMatchObject({ from: "Denain", length: "148.5", start: "14:45" });
    expect(withValues(race, { ...valuesOf(race), from: "", previews: "" })).not.toHaveProperty("from");
    expect(withValues(race, { ...valuesOf(race), previews: "" }).info?.previews).toBeUndefined();
    expect(linkLines(valuesOf(race).previews!)).toEqual(race.info!.previews);
  });

  it("checks times, the length, and links that still carry last year", () => {
    const checks = checkValues({ start: "1445", length: "far", previews: "[Rouleur](https://www.rouleur.cc/roubaix-2026-preview)", end: "18:20" }, "2027-04-11");
    expect(checks.map((c) => c.field + ": " + c.text)).toEqual([
      "start: Write the time as 13:35.",
      "start: Times are CEST on 2027-04-11.",
      "length: Write the length in km, as 148.5.",
      "previews: Rouleur has 2026 in its address: last year's?",
    ]);
    expect(checkValues(filled, "2027-04-11").filter((c) => !c.ok)).toEqual([]);
  });

  it("suggests when to schedule the thread", () => {
    expect(scheduleHint(roubaix)).toBe("Sun 11 Apr 2027, before the start");
    expect(scheduleHint(withValues(roubaix, filled))).toBe("Sun 11 Apr 2027, 12:45 CEST (two hours before the start)");
    expect(scheduleHint({ ...roubaix, date: "2027-03-20", start: "10:10" })).toBe("Sat 20 Mar 2027, 08:10 CET (two hours before the start)");
  });

  it("exports the season with the saved values as YAML that reads back the same", () => {
    const withSaved = seasonWithValues(season, { "paris-roubaix-we": filled });
    const yaml = seasonYaml(withSaved);
    const again = parseSeason(yaml, registry);
    expect(again.races).toHaveLength(9);
    expect(again.races.find((r) => r.race === "paris-roubaix-we")).toMatchObject({ from: "Denain", length: 148.5 });
    expect(parse(yaml).races[0]).toEqual({ race: "milano-sanremo-me", class: "1.UWT", date: "2027-03-20" });
  });
});

describe("last year's values", () => {
  const strade = valuesFromThread(parseOldThread(read("tests/fixtures/old-strade-2026-me.md")));

  it("are read from the route table and the link rows of an old thread", () => {
    expect(strade).toMatchObject({ from: "Siena", to: "Siena", length: "203", type: "punchy", finish: "uphill", start: "11:45", end: "16:43" });
    expect(strade.previews).toContain("[Escape Collective](https://escapecollective.com/");
    expect(strade.watch).toContain("HBO Max");
  });

  it("fill the empty fields that stay the same and only hint the ones that change", () => {
    const { values, filled, hints } = withLastYear({ to: "Siena (Piazza del Campo)" }, strade);
    expect(filled).toEqual(["from", "type", "finish", "watch"]);
    expect(values).toMatchObject({ from: "Siena", to: "Siena (Piazza del Campo)", type: "punchy" });
    expect(values.length).toBeUndefined();
    expect(values.previews).toBeUndefined();
    expect(hints).toMatchObject({ length: "203", start: "11:45", end: "16:43" });
    expect(withLastYear({}, undefined)).toEqual({ values: {}, filled: [], hints: {} });
  });

  it("come with links to look up the new edition", () => {
    expect(lookupLinks(registry["paris-roubaix-we"]!, 2027)).toEqual([
      { text: "Official site", url: "https://www.paris-roubaix-femmes.fr/en/" },
      { text: "ProCyclingStats", url: "https://www.procyclingstats.com/race/paris-roubaix-we/2027" },
      { text: "FirstCycling", url: "https://firstcycling.com/race.php?r=13853&y=2027" },
    ]);
  });
});
