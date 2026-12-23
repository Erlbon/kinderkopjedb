import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { parseHTML } from "linkedom";
import { describe, expect, it } from "vitest";

// the team-ranking bookmark as shipped, pressed on a fake DataRide page (the race bookmark has its own test)
const bookmark = readFileSync(new URL("../tools/capture-dataride.js", import.meta.url), "utf8");

const row = (rank: number, momentId: number, teamId: number, name: string, points: string) =>
  `<tr data-uid="u${teamId}"><td><span class="uci-margin-right">${rank}</span></td><td>${momentId}</td><td></td><td><a href="/iframe/TeamRankingDetails/${teamId}">${name}</a></td><td>BEL</td><td>${points}</td></tr>`;

function press(storage: Record<string, string>, rows: string, shown: string) {
  const body = `<input id="fixedRankingTypeId" value="2"><input id="fixedRankingId" value="238"><input id="fixedCategoryId" value="22">
    <div>SEASON 2026 Team Ranking Ranking Date 18/10/2026 ${shown}</div><div id="object-rankings"><table><tbody>${rows}</tbody></table></div>`;
  const { document } = parseHTML("<!doctype html><html><body>" + body + "</body></html>");
  const localStorage = {
    getItem: (k: string) => storage[k] ?? null,
    setItem: (k: string, v: string) => void (storage[k] = v),
    removeItem: (k: string) => void delete storage[k],
  };
  runInNewContext(bookmark, { document, localStorage, Blob: class {}, URL: {}, confirm: () => false });
}

describe("the team-ranking bookmark", () => {
  it("keeps teams that are tied on points, across two pages", () => {
    const storage: Record<string, string> = {};
    // DataRide gives tied teams the same rank: ranks 1, 2, 2 on the first page, 4 on the second
    press(storage, row(1, 77, 10, "TEAM A (TMA)", "900") + row(2, 77, 11, "TEAM B (TMB)", "500") + row(2, 77, 12, "TEAM C (TMC)", "500"), "1 - 3 of 4 items");
    press(storage, row(4, 77, 13, "TEAM D (TMD)", "100"), "4 - 4 of 4 items");
    const snap = JSON.parse(storage["racethreads-capture"]!).snapshots[0];
    expect(snap.rows.map((r: { objectId: number }) => r.objectId)).toEqual([10, 11, 12, 13]);
    expect(snap.complete).toBe(true);
  });
});
