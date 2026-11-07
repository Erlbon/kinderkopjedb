// The race threads post: the season's races, a draft of each thread with Copy buttons, and the yearly values form.
// The app never posts: a moderator copies the title and body into Reddit's own scheduler.
import { type ModValues, checkValues } from "../../../../src/core/mod-app.ts";
import { type DraftRsp, Endpoint, type ExportRsp, type RaceRow, type SeasonRsp } from "../shared/api.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const view = $<HTMLElement>("view");
const statusEl = $<HTMLSpanElement>("status");
const heading = $<HTMLElement>("heading");
const backBtn = $<HTMLButtonElement>("back");

async function call<T>(endpoint: string, body?: unknown): Promise<T> {
  const rsp = await fetch(endpoint, body === undefined ? { headers: { Accept: "application/json" } } : { method: "POST", body: JSON.stringify(body), headers: { Accept: "application/json", "Content-Type": "application/json" } });
  const json = (await rsp.json().catch(() => ({}))) as T & { error?: string };
  if (!rsp.ok || json.error) throw new Error(json.error ?? "HTTP " + rsp.status);
  return json;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

/** Copy to the clipboard; the post's frame may refuse it, then the text is selected for Ctrl+C. */
async function copy(text: string, box: HTMLTextAreaElement | HTMLPreElement, what: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    statusEl.textContent = what + " copied.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(box);
    const sel = getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    if (box instanceof HTMLTextAreaElement) box.select();
    statusEl.textContent = what + " selected: press Ctrl+C (or Copy) to copy it.";
  }
}

const STATUS_TEXT: Record<RaceRow["status"], string> = { needs: "needs values", ready: "ready", past: "race day passed" };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const day = (iso: string) => {
  const d = new Date(iso + "T12:00:00Z");
  return DAYS[d.getUTCDay()] + " " + d.getUTCDate() + " " + d.toLocaleString("en", { month: "short", timeZone: "UTC" });
};
const who = (r: RaceRow) => (r.category === "WE" ? "women" : "men");

async function showList(): Promise<void> {
  backBtn.hidden = true;
  statusEl.textContent = "Loading the season…";
  let s: SeasonRsp;
  try {
    s = await call<SeasonRsp>(Endpoint.Season);
  } catch (err) {
    view.replaceChildren(el("p", { className: "warn", textContent: err instanceof Error ? err.message : String(err) }));
    statusEl.textContent = "";
    return;
  }
  heading.textContent = "Monuments " + s.season;
  statusEl.textContent = s.races.length + " races";
  const list = s.races.map((r) =>
    el(
      "div",
      { className: "race", onclick: () => void showDraft(r.id) },
      el("div", {}, r.name, el("br"), el("small", { textContent: day(r.date) + " · " + who(r) + (r.status === "needs" ? " · " + r.missing + " to fill in" : "") })),
      el("span", { className: "pill " + r.status, textContent: STATUS_TEXT[r.status] }),
    ),
  );
  const exportBtn = el("button", { type: "button", textContent: "Export to KinderkopjeDB" });
  exportBtn.onclick = () => void showExport();
  view.replaceChildren(...list, el("div", { className: "row" }, exportBtn, el("span", { className: "mut", textContent: "The season with everyone's values, as YAML for the season file in git." })));
}

async function showExport(): Promise<void> {
  statusEl.textContent = "Making the export…";
  const { yaml } = await call<ExportRsp>(Endpoint.Export);
  const box = el("textarea", { className: "out", readOnly: true, value: yaml });
  const copyBtn = el("button", { type: "button", className: "pri", textContent: "Copy YAML" });
  copyBtn.onclick = () => void copy(yaml, box, "The season YAML");
  view.append(el("p", { textContent: "Copy this into data/peloton/" + /season: (\d+)/.exec(yaml)?.[1] + ".yaml in KinderkopjeDB (the master), then commit it." }), box, el("div", { className: "row" }, copyBtn));
  statusEl.textContent = "";
}

async function showDraft(id: string, d?: DraftRsp): Promise<void> {
  backBtn.hidden = false;
  if (!d) {
    statusEl.textContent = "Making the draft and looking up last year's thread…";
    view.replaceChildren();
    try {
      d = await call<DraftRsp>(Endpoint.Draft, { race: id });
    } catch (err) {
      view.replaceChildren(el("p", { className: "warn", textContent: err instanceof Error ? err.message : String(err) }));
      return;
    }
  }
  const draft = d;
  heading.textContent = draft.race.name + " (" + who(draft.race) + ")";
  statusEl.textContent = draft.saved ? "Values saved by u/" + draft.saved.by + ", " + draft.saved.at.slice(0, 16).replace("T", " ") + " UTC" : "";
  const titleBox = el("pre", { textContent: draft.title });
  const bodyBox = el("pre", { textContent: draft.body });
  const copyTitle = el("button", { type: "button", className: "pri", textContent: "Copy title" });
  copyTitle.onclick = () => void copy(draft.title, titleBox, "The title");
  const copyBody = el("button", { type: "button", className: "pri", textContent: "Copy body" });
  copyBody.onclick = () => void copy(draft.body, bodyBox, "The body");
  const edit = el("button", { type: "button", textContent: "Edit values" });
  edit.onclick = () => showForm(draft);
  const parts: Node[] = [
    el("div", { className: "row" }, el("span", {}, "Schedule for ", el("b", { textContent: draft.schedule })), edit),
    el("label", { textContent: "Title" }),
    titleBox,
    el("label", { textContent: "Body" }),
    bodyBox,
  ];
  if (draft.warnings.length) parts.push(el("div", { className: "warn" }, el("b", { textContent: draft.warnings.length + " to check: " }), draft.warnings.join("; ")));
  const ly = draft.lastYear;
  if (ly && "error" in ly) parts.push(el("div", { className: "hint mut", textContent: ly.error }));
  else if (ly) {
    const hint = el("div", { className: "hint" }, "Last year: ", el("a", { href: ly.permalink, target: "_blank", rel: "noopener", textContent: ly.title }));
    if (ly.hints.length) hint.append(el("div", { className: "mut", textContent: "Only in that edition (replace or drop): " + ly.hints.join(" · ") }));
    parts.push(hint);
  }
  parts.push(el("div", { className: "row" }, copyTitle, copyBody));
  view.replaceChildren(...parts);
}

const FIELDS: { key: keyof ModValues; label: string; area?: boolean; placeholder?: string }[] = [
  { key: "from", label: "From" },
  { key: "to", label: "To" },
  { key: "length", label: "Length (km)" },
  { key: "type", label: "Type / profile", placeholder: "Cobbles, Hilly …" },
  { key: "finish", label: "Finish", placeholder: "Velodrome, Flat, Uphill …" },
  { key: "start", label: "Start", placeholder: "13:35" },
  { key: "end", label: "Finish time", placeholder: "17:00" },
  { key: "coverage", label: "TV coverage from", placeholder: "15:00" },
  { key: "previews", label: "Previews (one per line: [Name](https://…))", area: true },
  { key: "watch", label: "Where to watch (links or text)", area: true },
  { key: "notes", label: "Notes below the tables (markdown)", area: true },
];

function showForm(d: DraftRsp): void {
  heading.textContent = d.race.name + ": " + d.race.date.slice(0, 4) + " values";
  statusEl.textContent = "";
  const inputs = new Map<keyof ModValues, HTMLInputElement | HTMLTextAreaElement>();
  const notes = new Map<keyof ModValues, HTMLElement>();
  const short = el("div", { className: "grid" });
  const long = el("div");
  for (const f of FIELDS) {
    const input = f.area ? el("textarea", { value: d.values[f.key] ?? "" }) : el("input", { value: d.values[f.key] ?? "" });
    if (f.placeholder) input.placeholder = f.placeholder;
    inputs.set(f.key, input);
    const note = el("div", { className: "warn" });
    notes.set(f.key, note);
    (f.area ? long : short).append(el("div", {}, el("label", { textContent: f.label }), input, note));
  }
  const read = (): ModValues => Object.fromEntries([...inputs].map(([k, i]) => [k, i.value]));
  const check = () => {
    for (const n of notes.values()) n.replaceChildren();
    for (const c of checkValues(read(), d.race.date)) notes.get(c.field)?.append(el("div", { className: c.ok ? "okline" : "warn", textContent: c.text }));
  };
  for (const i of inputs.values()) i.addEventListener("input", check);
  check();
  const save = el("button", { type: "button", className: "pri", textContent: "Save and show the draft" });
  save.onclick = async () => {
    save.disabled = true;
    statusEl.textContent = "Saving…";
    try {
      await showDraft(d.race.id, await call<DraftRsp>(Endpoint.Values, { race: d.race.id, values: read() }));
    } catch (err) {
      statusEl.textContent = "Not saved: " + (err instanceof Error ? err.message : String(err));
      save.disabled = false;
    }
  };
  const cancel = el("button", { type: "button", textContent: "Cancel" });
  cancel.onclick = () => void showDraft(d.race.id, d);
  view.replaceChildren(short, long, el("div", { className: "row" }, save, cancel, el("span", { className: "mut", textContent: "Saved on Reddit for all moderators; Export takes it to KinderkopjeDB." })));
}

backBtn.onclick = () => void showList();
void showList();
