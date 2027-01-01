import { initBrowse } from "./pages/browse";
import { initData } from "./pages/data";
import { initCollect } from "./pages/collect";
import { initTeams } from "./pages/teams";
import { initThreads } from "./pages/threads";
import { openStore } from "./store";

/** Entry of every page: open the shared database, then start the page. */
export async function start(page: "browse" | "threads" | "teams" | "collect" | "data"): Promise<void> {
  const status = document.getElementById("appstatus");
  try {
    const store = await openStore();
    if (!store.persistent && status) {
      status.textContent = "This browser does not allow saving data between visits. Use the Data page to save a copy.";
    }
    if (page === "threads") initThreads(store);
    else if (page === "teams") initTeams(store);
    else if (page === "browse") await initBrowse(store);
    else if (page === "collect") initCollect(store);
    else initData(store);
  } catch (e) {
    if (status) {
      status.className = "err";
      status.textContent = "Could not start: " + (e instanceof Error ? e.message : String(e));
    }
    throw e;
  }
}
