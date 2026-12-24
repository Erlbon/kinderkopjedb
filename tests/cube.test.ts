import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CaptureFile,
  Cube,
  addCapture,
  beatenByLowerLevel,
  beatenMarkdown,
  combineMerged,
  compareToLastYear,
  comparisonMarkdown,
  emptyCube,
  levelOf,
  matchListed,
  monthlyMarkdown,
  monthlyOverview,
  namesInOtherSeasons,
  ofCategory,
  onlyWorldAndPro,
  parseLineage,
  parseOpenSeasons,
  parseTeamList,
  parseWikidataTeams,
  sameDayInYear,
  seasonLevels,
  seasonTable,
  seasonTableMarkdown,
  setLevels,
  snapshotAsOf,
  teamNameFromTemplate,
  wikidataTeamList,
  withoutSeasons,
} from "../src/core";

const read = (p: string) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

describe("importing a capture file (real sample values)", () => {
  const cube = emptyCube();
  const report = addCapture(cube, JSON.parse(read("tests/fixtures/dataride-capture-sample.json")) as CaptureFile);

  it("adds the two team-ranking snapshots in date order", () => {
    expect(report).toEqual({ added: 2, replaced: 0, races: 0, skipped: [] });
    expect(cube.teamSnapshots.map((s) => s.date)).toEqual(["2025-10-19", "2026-10-13"]);
  });
  it("keeps the same team across a code change (UAD in 2025, UEX in 2026)", () => {
    // as of 19 Oct: the 2026 ranking of 13 Oct against the 2025 ranking of 19 Oct
    const c = compareToLastYear(cube, 2026, "2026-10-19");
    const uae = c.lines.find((l) => l.teamId === 595)!;
    expect(uae).toMatchObject({ code: "UEX", now: 30329.1, before: 40637.65, diff: -10308.55 });
  });
  it("never uses a later ranking as 'the same date last year'", () => {
    // 13 Oct 2026 needs a 2025 ranking dated on or before 13 Oct 2025; the sample only has 19 Oct 2025
    const c = compareToLastYear(cube, 2026, "2026-10-13");
    expect(c.now?.date).toBe("2026-10-13");
    expect(c.before).toBeUndefined();
    expect(comparisonMarkdown(c, 2026, "2026-10-13")).toContain("compared with no ranking");
  });
});

describe("men's and women's rankings", () => {
  // real values of the final 2026 rankings: both are dated 18 Oct 2026, and UAD was the men's UAE code until 2025
  const file = (categoryId: number, objectId: number, code: string, name: string, points: number): CaptureFile => ({
    format: "racethreads-capture/1",
    snapshots: [{ key: "2:" + categoryId, rankingTypeId: 2, categoryId, season: "2026", date: "2026-10-18", momentId: categoryId, total: 1, complete: true, rows: [{ rank: 1, name, code, nation: "UAE", points, objectId, momentId: categoryId }] }],
  });
  const men = file(22, 595, "UEX", "UAE TEAM EMIRATES XRG", 30982.1);
  const women = file(23, 1390, "UAD", "UAE TEAM L'IMAD", 22262.99);

  it("keeps both when they have the same date, and gives each on its own", () => {
    const cube = emptyCube();
    expect(addCapture(cube, men)).toMatchObject({ added: 1, replaced: 0 });
    expect(addCapture(cube, women)).toMatchObject({ added: 1, replaced: 0 });
    expect(addCapture(cube, women)).toMatchObject({ added: 0, replaced: 1 });
    setLevels(cube, 2026, { WT: [595], PT: [] });
    const codes = (c: Cube) => c.teamSnapshots.map((s) => s.teams.map((t) => t.code));
    expect(codes(ofCategory(cube, "ME"))).toEqual([["UEX"]]);
    expect(codes(ofCategory(cube, "WE"))).toEqual([["UAD"]]);
    // the levels are the men's: applied to the women's ranking they would empty it
    expect(codes(onlyWorldAndPro(ofCategory(cube, "WE")))).toEqual([["UAD"]]);
    setLevels(cube, 2026, { WT: [1390], PT: [] });
    expect(ofCategory(cube, "ME").levels).toEqual({ 2026: { WT: [595], PT: [] } });
    expect(ofCategory(cube, "WE").levels).toEqual({ 2026: { WT: [1390], PT: [] } });
  });
  it("leaves out the ranking of another category", () => {
    const cube = emptyCube();
    const r = addCapture(cube, file(26, 1, "XXX", "Some under-23 team", 10));
    expect(cube.teamSnapshots).toEqual([]);
    expect(r.skipped).toEqual(["2026 2026-10-18: not the men's or women's elite ranking"]);
  });
});

describe("rules of the comparison", () => {
  it("takes the latest ranking on or before the cut-off, never a later one", () => {
    const cube: Cube = {
      teamSnapshots: [
        { date: "2025-10-05", season: 2025, momentId: 1, complete: true, teams: [] },
        { date: "2025-10-19", season: 2025, momentId: 2, complete: true, teams: [] },
      ],
    };
    expect(snapshotAsOf(cube, 2025, "2025-10-13")?.date).toBe("2025-10-05");
    expect(snapshotAsOf(cube, 2025, "2025-10-19")?.date).toBe("2025-10-19");
    expect(snapshotAsOf(cube, 2025, "2025-10-01")).toBeUndefined();
  });
  it("same day in another year, with 29 February handled", () => {
    expect(sameDayInYear("2026-10-13", 2025)).toBe("2025-10-13");
    expect(sameDayInYear("2028-02-29", 2027)).toBe("2027-02-28");
  });
});

// Synthetic teams: these numbers are made up to test the arithmetic, they are not UCI data.
describe("monthly overview (synthetic teams)", () => {
  const snap = (date: string, a: number, b?: number) => ({
    date,
    season: Number(date.slice(0, 4)),
    momentId: null,
    complete: true,
    teams: [
      { teamId: 1, code: "AAA", name: "Test Team A", nation: "XXX", rank: 1, points: a },
      ...(b === undefined ? [] : [{ teamId: 2, code: "BBB", name: "Test Team B", nation: "XXX", rank: 2, points: b }]),
    ],
  });
  const cube: Cube = {
    teamSnapshots: [
      snap("2025-01-31", 100, 50),
      snap("2025-02-28", 300, 70),
      snap("2025-03-31", 450, 90),
      snap("2026-01-31", 150, 40),
      snap("2026-02-28", 260, 100),
      // no March snapshot in 2026 yet
    ],
  };
  const lines = monthlyOverview(cube, 2026);
  const a = lines.find((l) => l.teamId === 1)!;

  it("month-end totals and points gained per month", () => {
    expect(a.total.slice(0, 3)).toEqual([150, 260, undefined]);
    expect(a.gained[0]).toBe(150);
    expect(a.gained[1]).toBe(110);
    expect(a.gainedBefore.slice(0, 3)).toEqual([100, 200, 150]);
  });
  it("months without a ranking stay empty (no invented numbers)", () => {
    expect(a.total[2]).toBeUndefined();
    expect(a.gained[2]).toBeUndefined();
  });
  it("a month after a gap is not given several months' points", () => {
    const gap: Cube = {
      teamSnapshots: [
        { date: "2026-02-28", season: 2026, momentId: null, complete: true, teams: [{ teamId: 1, code: "AAA", name: "Test Team A", nation: "XXX", rank: 1, points: 260 }] },
        { date: "2026-10-13", season: 2026, momentId: null, complete: true, teams: [{ teamId: 1, code: "AAA", name: "Test Team A", nation: "XXX", rank: 1, points: 950 }] },
      ],
    };
    const l = monthlyOverview(gap, 2026)[0]!;
    expect(l.total[9]).toBe(950);
    expect(l.gained[9]).toBeUndefined(); // September's ranking is missing
    expect(l.gained[1]).toBeUndefined(); // January's is missing
  });
  it("sorts by the latest total and renders markdown with last year in brackets", () => {
    expect(lines[0]!.teamId).toBe(1);
    const md = monthlyMarkdown(lines, 2026);
    expect(md).toContain("|Test Team A (AAA)|150 (+50)|110 (-90)|");
    expect(md).toContain("UCI World Ranking points");
  });
  it("season to date against last year as a table", () => {
    const c = compareToLastYear(cube, 2026, "2026-02-28");
    const t = c.lines.find((l) => l.teamId === 2)!;
    expect(t).toMatchObject({ now: 100, before: 70, diff: 30 });
    expect(comparisonMarkdown(c, 2026, "2026-02-28")).toContain("|Test Team B (BBB)|XXX|100|70|+30|");
  });
});

describe("importing the same date twice", () => {
  it("the newer capture replaces the older one", () => {
    const file = JSON.parse(read("tests/fixtures/dataride-capture-sample.json")) as CaptureFile;
    const cube = emptyCube();
    addCapture(cube, file);
    const again = addCapture(cube, file);
    expect(again).toMatchObject({ added: 0, replaced: 2 });
    expect(cube.teamSnapshots).toHaveLength(2);
  });
  it("refuses files that are not captures, and snapshots without a date", () => {
    expect(addCapture(emptyCube(), {} as CaptureFile).skipped[0]).toContain("not a KinderkopjeDB capture file");
    const f = JSON.parse(read("tests/fixtures/dataride-capture-sample.json")) as CaptureFile;
    f.snapshots![0]!.date = "";
    expect(addCapture(emptyCube(), f).skipped[0]).toContain("no date");
  });
});

// Synthetic teams again: made-up numbers to test the arithmetic and layout, not UCI data.
describe("seasons side by side (synthetic teams)", () => {
  const team = (id: number, code: string, name: string, rank: number, points: number) => ({ teamId: id, code, name, nation: "XXX", rank, points });
  const cube: Cube = {
    teamSnapshots: [
      { date: "2024-10-20", season: 2024, momentId: null, complete: false, teams: [team(1, "OLD", "Old Name", 1, 500), team(2, "BBB", "Team B", 2, 300), team(3, "CCC", "Team C", 3, 100)] },
      { date: "2025-06-01", season: 2025, momentId: null, complete: false, teams: [team(1, "OLD", "Old Name", 1, 200)] },
      { date: "2025-10-19", season: 2025, momentId: null, complete: false, teams: [team(1, "NEW", "New Name", 2, 700), team(2, "BBB", "Team B", 1, 800)] },
    ],
  };
  const t = seasonTable(cube);
  it("uses the latest ranking of each season and keeps a renamed team on one line", () => {
    expect(t.columns).toEqual([{ season: 2024, date: "2024-10-20" }, { season: 2025, date: "2025-10-19" }]);
    const one = t.lines.find((l) => l.teamId === 1)!;
    expect(one).toMatchObject({ name: "New Name", code: "NEW", points: [500, 700], ranks: [1, 2] });
  });
  it("a team missing from a ranking has no number (not zero), and the newest season's teams come first", () => {
    const c = t.lines.find((l) => l.teamId === 3)!;
    expect(c.points).toEqual([100, undefined]);
    expect(t.lines.map((l) => l.teamId)).toEqual([2, 1, 3]); // 2 (800) and 1 (700) are in 2025; 3 is not
  });
  it("renders markdown with dates in the header", () => {
    const md = seasonTableMarkdown(t);
    expect(md).toContain("|Team|2024 (20 Oct)|2025 (19 Oct)|");
    expect(md).toContain("|New Name (NEW)|500 (#1)|700 (#2)|");
    expect(md).toContain("|Team C (CCC)|100 (#3)|-|");
  });
  it("escapes a pipe in a team name so it does not start a new column", () => {
    const piped: Cube = { teamSnapshots: [{ date: "2025-10-19", season: 2025, momentId: null, complete: true, teams: [team(7, "TVL", "TEAM VISMA | LEASE A BIKE", 1, 900)] }] };
    expect(seasonTableMarkdown(seasonTable(piped))).toContain("|TEAM VISMA \\| LEASE A BIKE (TVL)|900 (#1)|");
  });
});

// Synthetic teams: made-up numbers for the merge arithmetic (the real ids 929 and 1372 appear in data/cube/team-lineage.yaml).
describe("merged teams (lineage)", () => {
  const team = (id: number, name: string, rank: number, points: number) => ({ teamId: id, code: "X" + id, name, nation: "XXX", rank, points });
  const lineage = parseLineage("merges:\n  - { into: 1, from: 2, effective: 2026 }\n");
  const cube: Cube = {
    teamSnapshots: [
      { date: "2025-10-19", season: 2025, momentId: null, complete: false, teams: [team(3, "Big", 1, 500), team(1, "Continues", 2, 200), team(2, "Stops", 3, 150), team(4, "Small", 4, 100)] },
      { date: "2026-10-13", season: 2026, momentId: null, complete: false, teams: [team(3, "Big", 1, 450), team(1, "Merged", 2, 380), team(4, "Small", 3, 90)] },
    ],
  };
  it("adds the stopping team to the continuing one before the merge, and not from the merge season on", () => {
    const c = combineMerged(cube, lineage);
    const s25 = c.teamSnapshots[0]!.teams;
    expect(s25.find((t) => t.teamId === 1)!.points).toBe(350);
    expect(s25.find((t) => t.teamId === 2)).toBeUndefined();
    expect(c.teamSnapshots[1]!.teams).toEqual(cube.teamSnapshots[1]!.teams); // 2026 untouched
  });
  it("recomputes ranks among the captured teams", () => {
    const c = combineMerged(cube, lineage);
    expect(c.teamSnapshots[0]!.teams.map((t) => [t.teamId, t.rank])).toEqual([[3, 1], [1, 2], [4, 3]]);
  });
  it("does not change the original cube", () => {
    combineMerged(cube, lineage);
    expect(cube.teamSnapshots[0]!.teams.find((t) => t.teamId === 2)!.points).toBe(150);
  });
  it("the real lineage file parses and names the Lotto and Intermarché-Wanty ids", () => {
    const real = parseLineage(read("data/cube/team-lineage.yaml"));
    expect(real.merges).toEqual([expect.objectContaining({ into: 929, from: 1372, effective: 2026 })]);
  });
  it("a team outside the captured part of the continuing side takes the stopping team's place", () => {
    const only: Cube = { teamSnapshots: [{ date: "2025-10-19", season: 2025, momentId: null, complete: false, teams: [team(2, "Stops", 1, 150)] }] };
    expect(combineMerged(only, lineage).teamSnapshots[0]!.teams[0]).toMatchObject({ teamId: 1, points: 150 });
  });
});

describe("unfinished seasons", () => {
  const snap = (date: string, season: number) => ({ date, season, momentId: null, complete: false, teams: [] });
  it("reads the list of open seasons", () => {
    expect(parseOpenSeasons("open: [2026]")).toEqual([2026]);
    expect(parseOpenSeasons("open: []")).toEqual([]);
    expect(parseOpenSeasons("")).toEqual([]);
  });
  it("leaves open seasons out of a copy of the cube", () => {
    const cube: Cube = { teamSnapshots: [snap("2025-10-19", 2025), snap("2026-10-13", 2026), snap("2024-10-20", 2024)] };
    const done = withoutSeasons(cube, [2026]);
    expect(done.teamSnapshots.map((s) => s.season)).toEqual([2025, 2024]);
    expect(cube.teamSnapshots).toHaveLength(3); // the original is untouched
  });
});

describe("team levels (Wikipedia lists)", () => {
  const wt = parseTeamList(read("tests/fixtures/wiki-worldteams-2026.wikitext"));
  const pt = parseTeamList(read("tests/fixtures/wiki-proteams-2026.wikitext"));
  // Names, codes and UCI ids as captured from DataRide; the points are made up for these tests.
  const t = (teamId: number, code: string, name: string, points: number, rank: number) => ({ teamId, code, name, nation: "XXX", rank, points });
  const captured = [
    t(1552, "NCI", "NETCOMPANY INEOS", 5000, 1),
    t(1488, "APT", "ALPECIN-PREMIER TECH", 4000, 2),
    t(3440, "LNS", "LI NING STAR", 3000, 3), // a lower-level team in these lists
    t(1377, "PQT", "PINARELLO-Q36.5 PRO CYCLING TEAM", 2500, 4),
    t(3768, "URR", "UNIBET ROSE ROCKETS", 2000, 5),
    t(4086, "MBH", "MBH BANK CSB TELECOM FORT", 1000, 6),
  ];

  it("reads both table layouts (18 WorldTeams with names, ProTeams with codes)", () => {
    expect(wt).toHaveLength(18);
    expect(wt[0]).toEqual({ code: "APC", name: "Alpecin–Premier Tech" });
    expect(pt.map((x) => x.code)).toEqual(["BCS", "BBH", "CJR", "COF", "EKP", "EUS", "MBH", "MAP", "PQT", "TFT", "PTV", "TEN", "TUD", "URR"]);
  });
  it("matches by code, then by name where the codes differ (IGD / NCI, APC / APT)", () => {
    const m = matchListed(wt, captured);
    expect(m.ids.sort()).toEqual([1488, 1552]);
    expect(m.unmatched.length).toBe(16); // the other WorldTeams are not in this small captured list
  });
  it("matches ProTeams by code", () => {
    expect(matchListed(pt, captured).ids.sort((a, b) => a - b)).toEqual([1377, 3768, 4086]);
  });

  const cube: Cube = { teamSnapshots: [{ date: "2026-10-13", season: 2026, momentId: null, complete: false, teams: captured }] };
  setLevels(cube, 2026, { WT: matchListed(wt, captured).ids, PT: matchListed(pt, captured).ids });

  it("knows each team's level", () => {
    expect(levelOf(cube, 2026, 1552)).toBe("WT");
    expect(levelOf(cube, 2026, 1377)).toBe("PT");
    expect(levelOf(cube, 2026, 3440)).toBeUndefined();
    expect(levelOf(cube, 2025, 1552)).toBeUndefined(); // no levels loaded for 2025
  });
  it("finds the WorldTeams and ProTeams that a lower-level team finished above", () => {
    const r = beatenByLowerLevel(cube, 2026);
    expect(r.lines.map((l) => [l.team.code, l.beatenBy.map((b) => b.code)])).toEqual([
      ["PQT", ["LNS"]],
      ["URR", ["LNS"]],
      ["MBH", ["LNS"]],
    ]);
    expect(beatenMarkdown([{ season: 2026, res: r }])).toContain("|2026|PINARELLO-Q36.5 PRO CYCLING TEAM (PQT)|PT|2,500|LI NING STAR (3,000)|");
  });
  it("keeps only WorldTeams and ProTeams for the main tables", () => {
    const only = onlyWorldAndPro(cube);
    expect(only.teamSnapshots[0]!.teams.map((x) => x.code)).toEqual(["NCI", "APT", "PQT", "URR", "MBH"]);
    expect(cube.teamSnapshots[0]!.teams).toHaveLength(6);
  });
  it("seasons without levels are left as they are", () => {
    const c2: Cube = { teamSnapshots: [{ date: "2025-10-19", season: 2025, momentId: null, complete: false, teams: captured }] };
    expect(onlyWorldAndPro(c2).teamSnapshots[0]!.teams).toHaveLength(6);
    expect(beatenByLowerLevel(c2, 2025)).toEqual({ lines: [], missing: 0 });
  });

  it("reads the bullet list of the 2023 and 2024 WorldTeams, with or without a word after the code", () => {
    const list = parseTeamList(read("tests/fixtures/wiki-worldteams-2024.wikitext"));
    expect(list).toHaveLength(18);
    expect(list.slice(0, 3).map((x) => x.code)).toEqual(["ADC", "ARK", "AST"]);
    expect(list.map((x) => x.code)).toContain("UAD");
  });
  it("loses no team of the women's lists: a plain link without a code (2025), a first team on the line that opens the columns (2026)", () => {
    const y2025 = ["{{columns-list|", "* {{UCI team code|CTC|2025}}", "* [[FDJ-Suez]]<!--await template change {{UCI team code|TFS|2025}} -->", "* {{UCI team code|TVL women|2025}}|colwidth=width}}"];
    const list = parseTeamList(y2025.join("\n"));
    expect(list).toEqual([{ code: "CTC", template: "CTC|2025" }, { code: "", name: "FDJ-Suez" }, { code: "TVL", template: "TVL women|2025" }]);
    expect(matchListed(list, [t(1112, "TFS", "FDJ-SUEZ", 12490.51, 1), t(3284, "LTK", "LIDL - TREK", 10139.56, 4)]).ids).toEqual([1112]);
    const y2026 = ["{{columns-list|* {{UCI team code|AGS|2026}}", "* {{UCI team code|CSR|2026b}}"];
    expect(parseTeamList(y2026.join("\n"))).toEqual([{ code: "AGS", template: "AGS|2026" }, { code: "CSR", template: "CSR|2026b" }]);
  });
  it("finds a renamed team through its UCI id in another season (Alpecin: ADC in 2025, APT on Wikipedia)", () => {
    const alpecin = (code: string, name: string) => t(1488, code, name, 4000, 2);
    const c2025 = { date: "2025-10-19", season: 2025, momentId: null, complete: true, teams: [alpecin("ADC", "ALPECIN-DECEUNINCK"), t(3440, "LNS", "LI NING STAR", 3000, 3)] };
    const c2026 = { date: "2026-10-18", season: 2026, momentId: null, complete: true, teams: [alpecin("APT", "ALPECIN-PREMIER TECH"), t(1552, "NCI", "NETCOMPANY INEOS", 5000, 1)] };
    const others = namesInOtherSeasons({ teamSnapshots: [c2025, c2026] }, c2025);
    const listed = [{ code: "APT", name: "Alpecin-Premier Tech" }];
    expect(matchListed(listed, c2025.teams).ids).toEqual([]);
    expect(matchListed(listed, c2025.teams, others).ids).toEqual([1488]);
    expect(others.some((x) => x.teamId === 1552)).toBe(false); // a team that is not in the season is not borrowed from another
  });
  it("does not give a code to the team that carried it years ago (APT was Astana's in 2021, Alpecin's from 2026)", () => {
    const snap = (season: number, teams: ReturnType<typeof t>[]) => ({ date: season + "-10-18", season, momentId: null, complete: true, teams });
    const c2021 = snap(2021, [t(1249, "APT", "ASTANA - PREMIER TECH", 3000, 3)]);
    const c2025 = snap(2025, [t(1249, "XAT", "XDS ASTANA TEAM", 3000, 3), t(1488, "ADC", "ALPECIN-DECEUNINCK", 4000, 2)]);
    const c2026 = snap(2026, [t(1488, "APT", "ALPECIN-PREMIER TECH", 4000, 2)]);
    const others = namesInOtherSeasons({ teamSnapshots: [c2021, c2025, c2026] }, c2025);
    const r = matchListed([{ code: "APT" }, { code: "XAT" }], c2025.teams, others);
    expect(r.ids.sort()).toEqual([1249, 1488]);
    expect(r.unmatched).toEqual([]);
  });
  it("matches a team that a list still carries under its old code through the name Wikipedia gives that code (FOR is Euskaltel–Euskadi, EUS on DataRide)", () => {
    // what {{UCI team code|FOR|2021}} and {{UCI team code|TDE|2021}} expand to on Wikipedia
    expect(teamNameFromTemplate("[[Euskaltel–Euskadi|Euskaltel–Euskadi]]")).toBe("Euskaltel–Euskadi");
    expect(teamNameFromTemplate("[[Team TotalEnergies|Team TotalEnergies]][[Category:Cycling team data problems]]<sup>template problem</sup>")).toBeUndefined();
    const season = [t(3102, "EUS", "EUSKALTEL - EUSKADI", 1028, 37), t(1277, "ARK", "TEAM ARKEA - SAMSIC", 5000, 17)];
    expect(matchListed([{ code: "FOR" }, { code: "ARK" }], season).ids).toEqual([1277]);
    expect(matchListed([{ code: "FOR", name: "Euskaltel–Euskadi" }, { code: "ARK" }], season).ids.sort()).toEqual([1277, 3102]);
  });
  it("refuses to make levels from an empty list, which would turn every WorldTeam into a lower-level team", () => {
    expect(() => seasonLevels([], pt, captured)).toThrow("no WorldTeam list");
    expect(() => seasonLevels(wt, [], captured)).toThrow("no ProTeam list");
    expect(seasonLevels(wt, undefined, captured).levels.PT).toEqual([]); // a women's season before 2025 had no ProTeams
    const ok = seasonLevels(wt, pt, captured);
    expect(ok.levels.WT.sort()).toEqual([1488, 1552]);
    expect(ok.unmatched.length).toBeGreaterThan(0);
  });

  // Real Wikidata rows of four teams (the shape of the query in fetchWikidataTeams).
  const wd = parseWikidataTeams(JSON.parse(read("tests/fixtures/wikidata-team-levels.json")).results.bindings);
  it("takes a season's teams from Wikidata by the code each carried that year, never by label", () => {
    expect(wikidataTeamList(wd, "PT", 2024)).toEqual([{ code: "Q36" }, { code: "TDT" }, { code: "TUD" }]);
    expect(wikidataTeamList(wd, "PT", 2026)).toEqual([{ code: "PQT" }, { code: "RKT" }, { code: "TUD" }]); // codes of 2026; Wikidata's RKT is URR on DataRide, so it is shown as not found
    expect(wikidataTeamList(wd, "PT", 2022)).toEqual([]); // none of them was a ProTeam yet
    expect(wikidataTeamList(wd, "WT", 2023)).toEqual([{ code: "ACT" }]);
    expect(wikidataTeamList(wd, "WT", 2024)).toEqual([{ code: "DAT" }]);
  });
  it("lists a team once, under its newest code, in the year it changed code", () => {
    const row = (code: string, codeFrom: number, codeTo?: number) => ({ level: "PT" as const, team: "Q1", code, from: 2020, codeFrom, codeTo });
    expect(wikidataTeamList([row("SRA", 2019, 2022), row("TUD", 2022)], "PT", 2022)).toEqual([{ code: "TUD" }]);
  });
  it("makes the levels of 2024 from the Wikipedia WorldTeams and the Wikidata ProTeams", () => {
    const wt24 = parseTeamList(read("tests/fixtures/wiki-worldteams-2024.wikitext"));
    const teams = [t(595, "UAD", "UAE TEAM EMIRATES", 9000, 1), t(901, "TUD", "TUDOR PRO CYCLING TEAM", 5000, 2), t(902, "Q36", "Q36.5 PRO CYCLING TEAM", 4000, 3), t(903, "LNS", "LI NING STAR", 3000, 4)];
    const { levels, unmatched } = seasonLevels(wt24, wikidataTeamList(wd, "PT", 2024), teams);
    expect(levels.WT).toEqual([595]);
    expect(levels.PT.sort()).toEqual([901, 902]);
    expect(unmatched.map((x) => x.code)).toContain("TDT"); // a ProTeam that is not in the captured ranking is reported
  });
});
