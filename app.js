/* ============================================================
   chinmay@chinmay — terminal-only portfolio runtime
   Interactive shell rendered from data/portfolio.json.
   No build step. ES6+ vanilla JS.
   ============================================================ */
"use strict";

const DATA_URL = "data/portfolio.json";
const PROMPT = "visitor@chinmay:~$ ";
const BOOT_TIME = Date.now();
const REDUCED_MOTION =
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  data: null,
  history: [],
  histIdx: -1,
  draft: "",
};

const live = { matrix: null, timer: null, stopwatch: null };

/* ---------------- dom + helpers ---------------- */

const $ = (sel, root = document) => root.querySelector(sel);
const out = () => $("#term-output");

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/* Append an inline text span with an optional tone class. */
function t(node, text, cls) {
  const s = document.createElement("span");
  if (cls) s.className = cls;
  s.textContent = text;
  node.appendChild(s);
  return s;
}

/* Append a clickable link (always opens in a new tab). */
function link(node, text, href, download) {
  const a = document.createElement("a");
  a.className = "t-link";
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  if (download) a.download = download;
  a.textContent = text;
  node.appendChild(a);
  return a;
}

/* Split a command line, respecting quoted segments. */
function tokenize(line) {
  const toks = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(line)) !== null) {
    toks.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]);
  }
  return toks;
}

function trunc(text, max) {
  text = String(text);
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

function urlOf(u) {
  u = String(u || "");
  if (!/^https?:\/\//i.test(u)) return "";
  return u.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

/* Print a raw-HTML line (trusted: always built with esc()). */
function print(html) {
  const div = document.createElement("div");
  div.innerHTML = String(html);
  out().appendChild(div);
  scrollBottom();
  return div;
}

/* Print a styled line. parts = string | [text, class] pairs. */
function line(parts, cls) {
  const d = document.createElement("div");
  if (cls) d.className = cls;
  for (const p of parts) {
    if (typeof p === "string") t(d, p);
    else t(d, p[0], p[1]);
  }
  out().appendChild(d);
  scrollBottom();
  return d;
}

function scrollBottom() {
  const sc = $("#term-scroll");
  sc.scrollTop = sc.scrollHeight;
}

/* Deterministic 7-char hex "hash" (for git log). */
function fakeHash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, "0").slice(0, 7);
}

/* Levenshtein distance (did-you-mean). */
function levd(a, b) {
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const m = [];
  for (let i = 0; i <= b.length; i++) m[i] = [i];
  for (let j = 0; j <= a.length; j++) m[0][j] = j;
  for (let i = 1; i <= b.length; i++)
    for (let j = 1; j <= a.length; j++)
      m[i][j] = Math.min(
        m[i - 1][j] + 1,
        m[i][j - 1] + 1,
        m[i - 1][j - 1] + (a[j - 1] === b[i - 1] ? 0 : 1)
      );
  return m[b.length][a.length];
}

/* fetch with 5s timeout → {ok:true,data} | {ok:false,error} */
async function fetchT(url, ms = 5000) {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    const data = await r.json();
    return { ok: true, data };
  } catch (e) {
    return {
      ok: false,
      error: e && e.name === "AbortError" ? "timed out after 5s" : "offline or unreachable",
    };
  } finally {
    clearTimeout(to);
  }
}

/* fetch (text) with 5s timeout → {ok,data} | {ok:false,error} */
async function fetchTxt(url, ms = 5000) {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    const data = await r.text();
    return { ok: r.ok, data };
  } catch (e) {
    return {
      ok: false,
      error: e && e.name === "AbortError" ? "timed out after 5s" : "offline or unreachable",
    };
  } finally {
    clearTimeout(to);
  }
}

/* Stop a live job (timer/stopwatch): kill interval, remove its line. */
function stopLive(job) {
  if (!job) return;
  if (job.iv) clearInterval(job.iv);
  if (job.el && job.el.parentNode) job.el.remove();
}

/* ---------------- prompt & input ---------------- */

function focusInput() {
  const inp = $("#term-input");
  if (document.activeElement !== inp) inp.focus();
}

function echoCommand(raw) {
  const d = document.createElement("div");
  t(d, PROMPT, "term-prompt");
  t(d, esc(raw) || " ");
  out().appendChild(d);
}

function clearTerm() {
  out().innerHTML = "";
  focusInput();
}

/* Ctrl+C: cancel matrix / timer / stopwatch, print ^C. */
function cancelLive() {
  if (matrixRunning) stopMatrix();
  if (live.timer) { clearInterval(live.timer); live.timer = null; }
  if (live.stopwatch) { clearInterval(live.stopwatch); live.stopwatch = null; }
  if (state.swKey) { document.removeEventListener("keydown", state.swKey); state.swKey = null; }
  line([["^C", "t-dim"]]);
  scrollBottom();
}

function submit() {
  const inp = $("#term-input");
  const raw = inp.value;
  inp.value = "";
  state.histIdx = -1;
  echoCommand(raw);
  const toks = tokenize(raw.trim());
  if (toks.length) {
    state.history.push(raw);
    run(toks);
  }
}

function commonPrefix(arr) {
  let p = arr[0];
  for (const s of arr) while (p && !s.startsWith(p)) p = p.slice(0, -1);
  return p;
}

function tabComplete() {
  const inp = $("#term-input");
  const v = inp.value;
  if (!v) return;
  const toks = v.split(/\s+/).filter(Boolean);
  const endsSpace = /\s$/.test(v);
  let pool, prefix;
  if (endsSpace) {
    pool = toks.length === 1 && toks[0] === "git" ? ["log"] : Object.keys(REGISTRY);
    prefix = "";
  } else if (toks.length === 1) {
    pool = Object.keys(REGISTRY);
    prefix = toks[0];
  } else if (toks[0] === "git") {
    pool = ["log"];
    prefix = toks[1] || "";
  } else if (toks[0] === "theme") {
    pool = ["amber", "green", "ice"];
    prefix = toks[1] || "";
  } else if (toks[0] === "base64") {
    pool = ["encode", "decode"];
    prefix = toks[1] || "";
  } else {
    return;
  }
  const matches = pool.filter((c) => c.startsWith(prefix));
  if (!matches.length) return;
  const best = matches.length === 1 ? matches[0] : commonPrefix(matches);
  if (!best || best === prefix) return;
  if (endsSpace) inp.value = v + best + " ";
  else if (toks.length === 1) inp.value = best + " ";
  else inp.value = v.slice(0, v.length - prefix.length) + best;
  inp.focus();
}

function histNav(dir) {
  const inp = $("#term-input");
  if (!state.history.length) return;
  if (dir === -1) {
    if (state.histIdx === -1) {
      state.draft = inp.value;
      state.histIdx = state.history.length - 1;
    } else if (state.histIdx > 0) state.histIdx--;
  } else {
    if (state.histIdx === -1) return;
    state.histIdx++;
    if (state.histIdx >= state.history.length) {
      state.histIdx = -1;
      inp.value = state.draft;
      return;
    }
  }
  inp.value = state.history[state.histIdx] || "";
  inp.setSelectionRange(inp.value.length, inp.value.length);
}

/* ---------------- wiring, boot, init ---------------- */

function wireInput() {
  const inp = $("#term-input");
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); submit(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); histNav(-1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); histNav(1); }
    else if (e.key === "Tab") { e.preventDefault(); tabComplete(); }
    else if (e.key === "c" && e.ctrlKey) { e.preventDefault(); cancelLive(); }
    else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); clearTerm(); }
  });
  /* Click anywhere in the scroll area → focus input (not links/chips/selections). */
  $("#term-scroll").addEventListener("mousedown", (e) => {
    if (e.target.closest("a, .chip, button")) return;
    const sel = window.getSelection && window.getSelection();
    if (sel && sel.toString()) return;
    e.preventDefault();
    focusInput();
  });
  /* Quick-command chips. */
  const chipBox = $("#term-chips");
  ["help", "whoami", "exp", "projects", "skills", "uuid", "jwt", "matrix", "clear"].forEach((c) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = c;
    b.addEventListener("click", () => {
      echoCommand(c);
      state.history.push(c);
      state.histIdx = -1;
      run([c]);
    });
    chipBox.appendChild(b);
  });
  /* Bottom-bar reset. */
  $("#reset-btn").addEventListener("click", () => {
    echoCommand("reset");
    run(["reset"]);
  });
}

function wireTopbar() {
  const clock = $("#term-clock");
  const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour12: false }); };
  tick();
  setInterval(tick, 1000);
  $("#fs-btn").addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch (e) { /* fullscreen blocked — ignore */ }
  });
}

/* ---------------- boot ---------------- */

const BOOT_SVG = `<svg viewBox="0 0 620 58" width="100%" style="max-width:560px" role="img" aria-label="CHINMAY SHINDE"><rect x="3" y="3" width="614" height="52" fill="none" stroke="var(--dim)" stroke-width="2"/><text x="310" y="40" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="30" font-weight="700" fill="var(--highlight)">CHINMAY SHINDE</text></svg>`;

async function boot() {
  const logo = document.createElement("div");
  logo.className = "t-pre";
  out().appendChild(logo);
  if (REDUCED_MOTION) {
    logo.innerHTML = BOOT_SVG;
  } else {
    let i = 0;
    await new Promise((res) => {
      const iv = setInterval(() => {
        i += 8;
        logo.innerHTML = BOOT_SVG.slice(0, i);
        scrollBottom();
        if (i >= BOOT_SVG.length) { clearInterval(iv); res(); }
      }, 10);
    });
  }
  print("");
  line([["chinmay091.github.io — Backend Software Engineer", "t-bright"]]);
  line([["Mumbai, IN · ", "t-dim"], ["● OPEN_TO_WORK", "t-green"]]);
  print("");
  line([["$ whoami", "t-green"]]);
  const p = state.data.profile;
  line([[p.name, "t-bright"]]);
  line([[p.role, "t-dim"]]);
  line([["● ", "t-green"], [p.availability, "t-green"], [" · " + p.location, "t-dim"]]);
  print("");
  line([["type ", "t-dim"], ["help", "t-bright"], [" for all commands · tap the chips above to get started", "t-dim"]]);
  focusInput();
}

function setTheme(name) {
  if (name === "amber") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", name);
  try { localStorage.setItem("crt-theme", name); } catch (e) { /* private mode */ }
}

async function init() {
  wireInput();
  wireTopbar();
  try {
    const th = localStorage.getItem("crt-theme");
    if (th) setTheme(th);
  } catch (e) { /* private mode */ }
  try {
    const r = await fetch(DATA_URL);
    if (!r.ok) throw new Error("HTTP " + r.status);
    state.data = await r.json();
    await boot();
  } catch (e) {
    line([["ERROR: could not load data/portfolio.json", "t-red"]]);
    line([["Serve over HTTP (file:// blocks fetch): python -m http.server", "t-dim"]]);
    focusInput();
  }
}

document.addEventListener("DOMContentLoaded", init);

/* ================= command registry =================
   Single source of truth: { desc, usage, fn } per command.
   help / help <cmd> / Tab completion all read from here. */

const REGISTRY = {};
function reg(name, desc, usage, fn) {
  REGISTRY[name] = { desc, usage: usage || "", fn };
}

/* ---------------- portfolio commands ---------------- */

function cmdHelp(args) {
  const names = Object.keys(REGISTRY);
  if (args && args[0]) {
    const c = REGISTRY[ALIAS[args[0]] || args[0]] || REGISTRY[args[0]];
    if (!c) {
      line([["no help for ", "t-dim"], [esc(args[0]), "t-red"], [" — try help <command>", "t-dim"]]);
      return;
    }
    line([[args[0], "t-bright"]]);
    line([[c.desc, "t-italic"]]);
    if (c.usage) line([["usage: ", "t-dim"], [c.usage, ""]]);
    return;
  }
  line([["available commands (", "t-dim"], [String(names.length)], [")", "t-dim"]]);
  const grid = document.createElement("div");
  grid.className = "help-grid";
  [...names].sort().forEach((n) => {
    const cell = document.createElement("div");
    cell.className = "help-cell";
    const nm = document.createElement("span");
    nm.className = "h-name";
    nm.textContent = n;
    const ds = document.createElement("span");
    ds.className = "h-desc";
    ds.textContent = REGISTRY[n].desc;
    cell.append(nm, ds);
    grid.appendChild(cell);
  });
  out().appendChild(grid);
  scrollBottom();
  line([["tip: use ", "t-dim"], ["help <command>", "t-bright"], [" for usage · Tab to autocomplete", "t-dim"]]);
}

function cmdWhoami() {
  const p = state.data.profile;
  const c = p.contact;
  line([[p.name, "t-bright"]]);
  line([[p.role, "t-dim"]]);
  line([["location:    ", "t-dim"], [p.location]]);
  line([["availability:", "t-dim"], [" ● " + p.availability, "t-green"]]);
  line([["phone:       ", "t-dim"], [c.phone]]);
  const d1 = line([["email:       ", "t-dim"]]);
  link(d1, c.email, "mailto:" + c.email);
  const d2 = line([["linkedin:    ", "t-dim"]]);
  link(d2, urlOf(c.linkedin), c.linkedin);
  const d3 = line([["github:      ", "t-dim"]]);
  link(d3, urlOf(c.github), c.github);
  print("");
  line([[p.summary, "t-dim"]]);
}

function cmdChinmay() {
  const p = state.data.profile;
  line([[p.name + " — " + p.role, "t-bright"]]);
  print("");
  line([[p.summary, ""]]);
  print("");
  line([["highlights:", "t-bright"]]);
  for (const m of state.data.metrics) line([["  •  ", "t-dim"], [m.value + " — " + m.label, ""]]);
  print("");
  line([["try ", "t-dim"], ["exp", "t-bright"], [" or ", "t-dim"], ["projects", "t-bright"], [" for the details", "t-dim"]]);
}

function cmdContact() {
  const c = state.data.profile.contact;
  line([["phone:    ", "t-dim"], [c.phone]]);
  const d1 = line([["email:    ", "t-dim"]]);
  link(d1, c.email, "mailto:" + c.email);
  const d2 = line([["linkedin: ", "t-dim"]]);
  link(d2, urlOf(c.linkedin), c.linkedin);
  const d3 = line([["github:   ", "t-dim"]]);
  link(d3, urlOf(c.github), c.github);
  print("");
  line([["or ", "t-dim"], ["resume", "t-bright"], [" for the full CV", "t-dim"]]);
}

function cmdResume() {
  const p = state.data.profile;
  if (!p.resume) {
    line([["no resume attached", "t-dim"]]);
    return;
  }
  line([[p.name, "t-bright"], [" — " + p.role, "t-dim"]]);
  line([[p.location, "t-dim"], [" · ", "t-dim"], ["● " + p.availability, "t-green"]]);
  print("");
  line([["resume:  ", "t-bright"]]);
  const d = line(["  "]);
  link(d, "↓ " + p.resume, p.resume, "Chinmay_Shinde_Resume.pdf");
  print("");
  line([["summary: ", "t-dim"], [trunc(p.summary, 110), "t-dim"]]);
}

async function cmdGithub() {
  const gh = state.data.profile.contact.github;
  const login = urlOf(gh).split("/").pop() || "chinmay091";
  const r = await fetchT("https://api.github.com/users/" + login);
  if (r.ok && r.data && r.data.login) {
    const u = r.data;
    line([[u.login, "t-bright"], ["  (live from api.github.com)", "t-dim"]]);
    if (u.bio) line([[u.bio, ""]]);
    line([["public repos:  ", "t-dim"], [String(u.public_repos)]]);
    line([["followers:     ", "t-dim"], [String(u.followers)]]);
    line([["following:     ", "t-dim"], [String(u.following)]]);
    if (u.location) line([["location:      ", "t-dim"], [u.location]]);
    const d = line([["profile:       ", "t-dim"]]);
    link(d, urlOf(u.html_url || gh), u.html_url || gh);
  } else {
    line([["live lookup failed (" + r.error + ") — offline fallback:", "t-dim"]]);
    line([["github:  ", "t-dim"]]);
    const d = line([" "]);
    link(d, urlOf(gh), gh);
    line([["4 production projects · backend + applied AI", "t-dim"]]);
  }
}

function cmdExp() {
  for (const e of state.data.experience) {
    line([[e.company, "t-bright"], [" — " + e.role, ""]]);
    line([["  ", "t-dim"], [e.dates + " · " + e.location, "t-dim"]]);
    for (const pt of e.points) line([["  •  ", "t-dim"], [pt, ""]]);
    print("");
  }
  for (const x of state.data.extracurriculars) {
    line([[x.org, "t-bright"], [" — " + x.role, ""]]);
    line([["  ", "t-dim"], [x.dates + " · " + x.location, "t-dim"]]);
    print("");
  }
  line([["for the whole timeline in one line: ", "t-dim"], ["git log", "t-bright"]]);
}

function cmdProjects(args) {
  let list = state.data.projects;
  let filter = "";
  for (const a of args || []) {
    if (a.startsWith("--stack=")) filter = a.slice(8).toLowerCase();
  }
  if (filter) list = list.filter((p) => p.stack.some((s) => s.toLowerCase().includes(filter)));
  if (filter && !list.length) {
    const stacks = [...new Set(state.data.projects.flatMap((p) => p.stack))].map((s) => s.toLowerCase());
    line([["no projects match --stack=" + esc(filter), "t-red"]]);
    line([["available: ", "t-dim"], [stacks.join(", ")]]);
    return;
  }
  list.forEach((p, i) => {
    line([[String(i + 1) + ". ", "t-dim"], [p.slug, "t-bright"], ["  " + trunc(p.name, 46), ""]]);
    line([["     ", "t-dim"], [trunc(p.description, 72), "t-dim"]]);
    line([["     ", "t-dim"], ["[" + p.stack.join(", ") + "]", ""]]);
  });
  print("");
  line([["project <slug> for architecture + metrics · filter: ", "t-dim"], ["projects --stack=go", "t-bright"]]);
}

function cmdProject(args) {
  const slug = (args && args[0] || "").toLowerCase();
  if (!slug) {
    line([["usage: project <slug>", "t-red"]]);
    line([["slugs: ", "t-dim"], [state.data.projects.map((p) => p.slug).join(" · ")]]);
    return;
  }
  const p = state.data.projects.find((x) => x.slug === slug || x.name.toLowerCase().includes(slug));
  if (!p) {
    line([["unknown project: " + esc(slug), "t-red"]]);
    line([["slugs: ", "t-dim"], [state.data.projects.map((x) => x.slug).join(" · ")]]);
    return;
  }
  line([[p.name, "t-bright"]]);
  line([[p.description, ""]]);
  print("");
  line([["stack:  ", "t-dim"], [p.stack.join(" · ")]]);
  line([["metrics:", "t-bright"]]);
  for (const m of p.metrics) line([["  •  ", "t-dim"], [m, ""]]);
  print("");
  line([["architecture:", "t-bright"]]);
  const pre = document.createElement("span");
  pre.className = "t-pre";
  pre.textContent = p.architecture.join("\n");
  out().appendChild(pre);
  scrollBottom();
  print("");
  const d = line([["repo:  ", "t-dim"]]);
  link(d, urlOf(p.repo), p.repo);
}

function cmdSkills() {
  for (const g of state.data.skills) line([[g.group + ":", "t-bright"], [" " + g.items.join(", "), ""]]);
  print("");
  line([["htop renders the same data as a table", "t-dim"]]);
}

function cmdHtop() {
  line([["  PID  ", "t-dim"], ["GROUP".padEnd(26), "t-dim"], ["%SK  ITEMS", "t-dim"]]);
  state.data.skills.forEach((g, i) => {
    line([
      ["  " + String(1000 + i).padStart(4, "0"), "t-dim"],
      [" " + g.group.padEnd(25), "t-bright"],
      ["  " + String(g.items.length).padStart(2, " ") + "  " + g.items.join(", "), ""],
    ]);
  });
  print("");
  line([["skills grouped by resource — ", "t-dim"], ["skills", "t-bright"], [" prints the same, plain", "t-dim"]]);
}

function cmdMetrics() {
  for (const m of state.data.metrics) line([[m.value, "t-bright"], ["  " + m.label, "t-dim"]]);
}

function cmdGit(args) {
  const full = (args || []).includes("--full");
  const entries = [];
  state.data.experience.forEach((e) =>
    entries.push({ title: e.company, sub: e.role, when: e.dates, body: e.points[0] || "" })
  );
  state.data.extracurriculars.forEach((x) =>
    entries.push({ title: x.org, sub: x.role, when: x.dates, body: "" })
  );
  state.data.education.forEach((e) =>
    entries.push({ title: e.school, sub: e.degree, when: e.dates, body: "" })
  );
  entries.forEach((en, i) => {
    const tag = i === 0 ? " (HEAD -> main)" : i === entries.length - 1 ? " (root)" : "";
    line([[fakeHash(en.title), "t-bright"], [tag, "t-dim"], ["  ", "t-dim"], [en.title + " — " + en.sub, ""]]);
    if (full) {
      line([["    ", "t-dim"], [en.when, "t-dim"]]);
      if (en.body) line([["    ", "t-dim"], [trunc(en.body, 110), "t-dim"]]);
    }
  });
  print("");
  line([["git log --full for dates + body", "t-dim"]]);
}

function cmdAsk(args) {
  const q = ((args || []).join(" ")).trim();
  if (!q) {
    line([['usage: ask "<query>"', "t-red"], ["   e.g. ask \"rag retrieval\"", "t-dim"]]);
    return;
  }
  const t0 = performance.now();
  const toks = q.toLowerCase().split(/\s+/).filter(Boolean);
  const D = state.data;
  const sections = [];
  for (const p of D.projects) {
    const hay = (p.name + " " + p.description + " " + p.metrics.join(" ") + " " + p.stack.join(" ")).toLowerCase();
    const score = toks.filter((x) => hay.includes(x)).length;
    if (score) sections.push({ name: "projects/" + p.slug, score, blurb: p.metrics[0] || p.description });
  }
  D.experience.forEach((e) => {
    const hay = (e.company + " " + e.role + " " + e.points.join(" ")).toLowerCase();
    const hits = toks.filter((x) => hay.includes(x));
    if (hits.length) {
      const pt = e.points.find((x) => hits.some((h) => x.toLowerCase().includes(h))) || e.points[0];
      sections.push({ name: "experience/" + e.company.toLowerCase(), score: hits.length, blurb: pt });
    }
  });
  const skillHay = D.skills.flatMap((g) => g.items).join(" ").toLowerCase();
  const skillHits = toks.filter((x) => skillHay.includes(x));
  if (skillHits.length)
    sections.push({ name: "skills", score: skillHits.length, blurb: skillHits.map((h) => h[0].toUpperCase() + h.slice(1)).join(", ") });
  const eduHay = (D.education.map((e) => e.school + " " + e.degree).join(" ") + " " +
    D.extracurriculars.map((x) => x.org + " " + x.role).join(" ")).toLowerCase();
  if (toks.some((x) => eduHay.includes(x)))
    sections.push({ name: "education", score: 1, blurb: D.education[0].degree + " — " + D.education[0].school });
  const ms = Math.max(1, Math.round(performance.now() - t0));
  line([
    ["[matched " + sections.length + " section" + (sections.length === 1 ? "" : "s") + " in " + ms + "ms]  ", "t-dim"],
    ["pipeline: tokenize → section index → rank", "t-dim"],
  ]);
  sections.sort((a, b) => b.score - a.score).slice(0, 3).forEach((s) => {
    line([[s.name, "t-bright"]]);
    line([["  " + trunc(s.blurb, 100), ""]]);
  });
  if (!sections.length)
    line([["no strong matches for: " + esc(q), "t-red"], ["   try ask \"rag\" or ask \"dynamodb\"", "t-dim"]]);
}

/* ---------------- developer utilities (client-side) ---------------- */

function cmdUuid(args) {
  let n = 1;
  if (args && args[0]) {
    n = parseInt(args[0], 10);
    if (!Number.isFinite(n) || n < 1) {
      line([["usage: uuid [count] — count must be a number ≥ 1", "t-red"]]);
      return;
    }
    n = Math.min(n, 50);
  }
  for (let i = 0; i < n; i++) line([["  " + (crypto.randomUUID ? crypto.randomUUID() : genUuidFallback()), ""]]);
}

function genUuidFallback() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0"));
  return h.slice(0, 4).join("") + "-" + h.slice(4, 6).join("") + "-" + h.slice(6, 8).join("") + "-" + h.slice(8, 10).join("") + "-" + h.slice(10).join("");
}

function cmdBase64(args) {
  const [mode, ...rest] = args || [];
  const text = rest.join(" ");
  if (!mode || (mode !== "encode" && mode !== "decode") || !text) {
    line([["usage: base64 <encode|decode> <text>", "t-red"], ["   e.g. base64 encode \"hello backend\"", "t-dim"]]);
    return;
  }
  try {
    if (mode === "encode") {
      const bytes = new TextEncoder().encode(text);
      let bin = "";
      bytes.forEach((b) => { bin += String.fromCharCode(b); });
      line([["  " + btoa(bin), ""]]);
    } else {
      const norm = text.replace(/\s/g, "");
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(norm) || norm.length % 4 === 1)
        throw new Error("not valid base64");
      const bin = atob(norm);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      line([["  " + new TextDecoder().decode(bytes), ""]]);
    }
  } catch (e) {
    line([["error: " + e.message, "t-red"]]);
  }
}

async function cmdHash(args) {
  const [algo, ...rest] = args || [];
  const text = rest.join(" ");
  const algos = ["sha256", "sha1", "sha512"];
  if (!algo || !algos.includes(algo.toLowerCase()) || !text) {
    line([["usage: hash <sha256|sha1|sha512> <text>", "t-red"], ["   e.g. hash sha256 \"chinmay\"", "t-dim"]]);
    return;
  }
  if (!window.crypto || !crypto.subtle) {
    line([["crypto.subtle unavailable — serve over HTTPS or localhost", "t-red"]]);
    return;
  }
  const WCA = { sha1: "SHA-1", sha256: "SHA-256", sha512: "SHA-512" };
  try {
    const buf = await crypto.subtle.digest(WCA[algo.toLowerCase()], new TextEncoder().encode(text));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    line([["  " + algo + ": " + hex, ""]]);
  } catch (e) {
    line([["error: " + e.message, "t-red"]]);
  }
}

function cmdJson(args) {
  const minify = args.includes("--min");
  const str = (args || []).filter((a) => a !== "--min").join(" ");
  if (!str) {
    line([["usage: json <string>  [--min]", "t-red"], ["   validates and pretty-prints (or minifies) JSON", "t-dim"]]);
    return;
  }
  try {
    const v = JSON.parse(str);
    line([["  " + (minify ? JSON.stringify(v) : JSON.stringify(v, null, 2)), ""]]);
  } catch (e) {
    line([["invalid json: " + e.message, "t-red"]]);
  }
}

function b64urlDecode(seg) {
  const b64 = seg.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(seg.length / 4) * 4, "=");
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function cmdJwt(args) {
  const tok = (args && args[0] || "").trim();
  if (!tok) {
    line([["usage: jwt <token>", "t-red"], ["   decodes header + payload (signature NOT verified)", "t-dim"]]);
    return;
  }
  const parts = tok.split(".");
  if (parts.length !== 3) {
    line([["not a valid JWT — expected 3 dot-separated segments", "t-red"]]);
    return;
  }
  try {
    const header = JSON.parse(b64urlDecode(parts[0]));
    const payload = JSON.parse(b64urlDecode(parts[1]));
    line([["header:", "t-bright"]]);
    line([["  " + JSON.stringify(header, null, 2).replace(/\n/g, "\n  "), ""]]);
    line([["payload:", "t-bright"]]);
    line([["  " + JSON.stringify(payload, null, 2).replace(/\n/g, "\n  "), ""]]);
    if (payload.exp) {
      const expMs = payload.exp * 1000;
      const d = new Date(expMs);
      line(payload.exp * 1000 > Date.now()
        ? [["  exp: ", "t-dim"], ["valid until " + d.toISOString().replace("T", " ").slice(0, 19) + " UTC", "t-green"]]
        : [["  exp: ", "t-dim"], ["EXPIRED on " + d.toISOString().replace("T", " ").slice(0, 19) + " UTC", "t-red"]]);
    }
    line([["note: client-side decode only — signature is not verified", "t-italic"]]);
  } catch (e) {
    line([["decode failed: " + e.message, "t-red"]]);
  }
}

const HTTP_CODES = {
  "200": ["OK", "standard success response"],
  "201": ["Created", "resource created (POST)"],
  "202": ["Accepted", "request queued for async processing"],
  "204": ["No Content", "success, empty body"],
  "301": ["Moved Permanently", "resource moved — cache this redirect"],
  "302": ["Found", "temporary redirect"],
  "304": ["Not Modified", "ETag/If-Modified-Since hit — use cache"],
  "307": ["Temporary Redirect", "same-method temporary redirect"],
  "308": ["Permanent Redirect", "same-method permanent redirect"],
  "400": ["Bad Request", "malformed syntax or invalid body"],
  "401": ["Unauthorized", "missing/invalid credentials (auth, not access)"],
  "403": ["Forbidden", "authenticated but not allowed"],
  "404": ["Not Found", "no such resource on this server"],
  "405": ["Method Not Allowed", "route exists, verb doesn't"],
  "409": ["Conflict", "state clash (e.g. duplicate create)"],
  "418": ["I'm a teapot", "RFC 2324 — this server refuses to brew coffee"],
  "422": ["Unprocessable Entity", "semantically invalid payload"],
  "429": ["Too Many Requests", "rate limited — back off and retry"],
  "500": ["Internal Server Error", "unhandled exception — check server logs"],
  "502": ["Bad Gateway", "upstream sent an invalid response"],
  "503": ["Service Unavailable", "down for maintenance or overload"],
  "504": ["Gateway Timeout", "upstream took too long"],
};

function cmdHttp(args) {
  const code = (args && args[0] || "").trim();
  const known = Object.keys(HTTP_CODES).sort();
  if (!code || !known.includes(code)) {
    line([["usage: http <code>   e.g. http 429", "t-red"]]);
    line([["known: ", "t-dim"], [known.join(" "), ""]]);
    return;
  }
  const [name, desc] = HTTP_CODES[code];
  line([[code + " ", "t-bright"], [name, "t-bright"], ["  —  " + desc, ""]]);
}

function cmdEpoch(args) {
  const ts = (args && args[0] || "").trim();
  if (!ts) {
    const now = Date.now();
    line([["seconds:  ", "t-dim"], [String(Math.floor(now / 1000))]]);
    line([["ms:       ", "t-dim"], [String(now)]]);
    line([["iso:      ", "t-dim"], [new Date(now).toISOString()]]);
    return;
  }
  const n = Number(ts);
  if (!Number.isFinite(n)) {
    line([["usage: epoch [timestamp] — expected a number", "t-red"]]);
    return;
  }
  const ms = ts.length >= 12 || n > 1e12 ? n : n * 1000;
  const d = new Date(ms);
  line([["local: ", "t-dim"], [d.toLocaleString()]]);
  line([["utc:   ", "t-dim"], [d.toISOString()]]);
}

function fmtDur(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  const parts = [];
  if (d) parts.push(d + "d");
  if (h || d) parts.push(h + "h");
  parts.push(m + "m");
  parts.push((s % 60) + "s");
  return parts.slice(0, 3).join(" ");
}

function cmdUptime() {
  line([["up ", "t-dim"], [fmtDur(Date.now() - BOOT_TIME), "t-bright"], [" this session (since page load)", "t-dim"]]);
}

function cmdDate() {
  const now = new Date();
  line([[now.toLocaleString([], { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }), ""]]);
}

function cmdTime() {
  line([[new Date().toLocaleTimeString([], { hour12: false }), "t-bright"]]);
}

function cmdCalendar() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const first = new Date(y, m, 1);
  const days = new Date(y, m + 1, 0).getDate();
  const startDay = (first.getDay() + 6) % 7; /* Monday-first */
  line([[first.toLocaleString([], { month: "long", year: "numeric" }).toUpperCase(), "t-bright"]]);
  line([["Mo Tu We Th Fr Sa Su", "t-dim"]]);
  for (let week = 0; week * 7 + startDay < days + 7; week++) {
    const cells = [];
    for (let wd = 0; wd < 7; wd++) {
      const d = week * 7 + wd - startDay + 1;
      cells.push(d >= 1 && d <= days ? String(d).padStart(2, " ") : "   ");
    }
    line([[cells.join(" ")]]);
  }
  const today = String(now.getDate()).padStart(2, " ");
  line([["today: ", "t-dim"], [now.toLocaleDateString(), ""]]);
}

function cmdCountdays(args) {
  const arg = (args && args[0] || "").trim();
  if (!arg || !/^\d{4}-\d{2}-\d{2}$/.test(arg)) {
    line([["usage: countdays <YYYY-MM-DD>", "t-red"], ["   e.g. countdays 2026-12-25", "t-dim"]]);
    return;
  }
  const [Y, M, D] = arg.split("-").map(Number);
  const target = new Date(Y, M - 1, D);
  if (isNaN(target)) {
    line([["invalid date", "t-red"]]);
    return;
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((target - today) / 86400000);
  if (diff === 0) line([["that's today ", "t-dim"], ["(2026 " + arg + ")", ""]]);
  else if (diff > 0) line([["in ", "t-dim"], [String(diff) + " days", "t-bright"], ["  —  " + arg, ""]]);
  else line([["", "t-dim"], [String(-diff) + " days ago", "t-bright"], ["  —  " + arg, ""]]);
}

function cmdString(args) {
  const [op, ...rest] = args || [];
  const text = rest.join(" ");
  const ops = {
    uppercase: (s) => s.toUpperCase(),
    lowercase: (s) => s.toLowerCase(),
    capitalize: (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
    reverse: (s) => [...s].reverse().join(""),
  };
  if (!op || !ops[op] || !text) {
    line([["usage: <uppercase|lowercase|capitalize|reverse> <text>", "t-red"], ["   e.g. uppercase \"backend engineer\"", "t-dim"]]);
    return;
  }
  line([["  " + ops[op](text), ""]]);
}

function cmdSysinfo() {
  const nav = navigator;
  const ua = (nav.userAgent || "").length > 90 ? nav.userAgent.slice(0, 90) + "…" : nav.userAgent || "";
  line([["platform:  ", "t-dim"], [nav.platform || "unknown", ""]]);
  line([["cores:     ", "t-dim"], [String(nav.hardwareConcurrency || "?"), ""]]);
  line([["screen:    ", "t-dim"], [screen.width + "×" + screen.height + " @ " + (window.devicePixelRatio || 1) + "x", ""]]);
  line([["language:  ", "t-dim"], [nav.language || "?", ""]]);
  line([["online:    ", "t-dim"], [navigator.onLine ? "● yes" : "○ no", navigator.onLine ? "t-green" : "t-red"]]);
  line([["browser:   ", "t-dim"], [ua, "t-dim"]]);
}

function cmdHistory() {
  const h = state.history.slice(-20);
  if (!h.length) {
    line([["history is empty", "t-dim"]]);
    return;
  }
  h.forEach((c, i) => {
    line([[String(h.length - 20 + i).padStart(3), "t-dim"], ["  " + c, ""]]);
  });
  if (state.history.length > 20) line([["(showing last 20 of " + state.history.length + ")", "t-dim"]]);
}

function cmdTheme(args) {
  const name = (args && args[0] || "").trim().toLowerCase();
  const themes = ["amber", "green", "ice"];
  if (!name || !themes.includes(name)) {
    const current = document.documentElement.getAttribute("data-theme") || "amber";
    line([["current: ", "t-dim"], [current, "t-bright"]]);
    line([["usage: theme <amber|green|ice>", "t-red"], ["   (persisted in localStorage)", "t-dim"]]);
    return;
  }
  setTheme(name);
  line([["phosphor → ", "t-dim"], [name, "t-bright"]]);
}

/* ---------------- live network lookups (5s timeout, clean fallback) ---------------- */

async function cmdIp() {
  line([["querying api.ipify.org …", "t-dim"]]);
  const r = await fetchT("https://api.ipify.org?format=json");
  if (r.ok && r.data && r.data.ip) line([["public ip: ", "t-dim"], [r.data.ip, "t-bright"]]);
  else line([["lookup failed (" + r.error + ")", "t-red"]]);
}

async function cmdDns(args) {
  const domain = (args && args[0] || "").trim();
  if (!domain) {
    line([["usage: dns <domain>", "t-red"], ["   e.g. dns github.com", "t-dim"]]);
    return;
  }
  line([["resolving " + domain + " via dns.google …", "t-dim"]]);
  const r = await fetchT("https://dns.google/resolve?name=" + encodeURIComponent(domain));
  if (!r.ok) {
    line([["lookup failed (" + r.error + ")", "t-red"]]);
    return;
  }
  const an = (r.data && r.data.Answer) || [];
  if (!an.length) {
    line([["no records returned", "t-red"]]);
    return;
  }
  const groups = {};
  an.forEach((a) => {
    const type = String(a.type);
    (groups[type] = groups[type] || []).push(a.data);
  });
  const ORDER = { 1: "A", 28: "AAAA", 15: "MX", 16: "TXT", 5: "CNAME", 2: "NS" };
  Object.keys(groups).forEach((t) => {
    line([[ (ORDER[t] || "TYPE" + t) + "  ", "t-bright"], [groups[t].join("  "), ""]]);
  });
  line([["(" + an.length + " records)", "t-dim"]]);
}

async function cmdWeather(args) {
  const city = (args && args[0] || "Mumbai").trim();
  line([["wttr.in · " + city + " …", "t-dim"]]);
  const r = await fetchTxt("https://wttr.in/" + encodeURIComponent(city) + "?format=3");
  if (r.ok && r.data) line([["  " + String(r.data).trim(), ""]]);
  else line([["lookup failed (" + r.error + ") — try: weather Pune", "t-red"]]);
}

async function cmdDefine(args) {
  const word = ((args || []).join(" ")).trim();
  if (!word) {
    line([["usage: define <word>", "t-red"], ["   e.g. define idempotent", "t-dim"]]);
    return;
  }
  line([["dictionaryapi.dev · " + word + " …", "t-dim"]]);
  const r = await fetchT("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word));
  if (!r.ok || !Array.isArray(r.data) || !r.data.length) {
    line([["definition not found (or offline)", "t-red"]]);
    return;
  }
  const entry = r.data[0];
  const meaning = entry.meanings && entry.meanings[0];
  const def = meaning && meaning.definitions && meaning.definitions[0];
  line([["" + (entry.word.toLowerCase() !== word.toLowerCase() ? entry.word.toLowerCase() + " — " : "") + (def ? def.definition : "(no definition)"), ""]]);
  const syns = (meaning && meaning.synonyms || []).slice(0, 5);
  if (syns.length) line([["synonyms: ", "t-dim"], [syns.join(", "), ""]]);
}

async function cmdPing(args) {
  let host = (args && args[0] || "").trim();
  if (!host) {
    line([["usage: ping <url-or-host>", "t-red"], ["   e.g. ping https://github.com", "t-dim"]]);
    return;
  }
  if (!/^https?:\/\//.test(host)) host = "https://" + host;
  const times = [];
  for (let i = 1; i <= 4; i++) {
    const t0 = performance.now();
    try {
      await fetch(host, { mode: "no-cors", cache: "no-store" });
      const ms = performance.now() - t0;
      times.push(ms);
      line([[String(i) + "  ", "t-dim"], ["time=" + ms.toFixed(1) + "ms", ""]]);
    } catch (e) {
      line([[String(i) + "  ", "t-dim"], ["timeout", "t-red"]]);
    }
  }
  if (!times.length) line([["4/4 requests failed — host unreachable from browser", "t-red"]]);
  else {
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    line([["min/avg/max: ", "t-dim"], [Math.min(...times).toFixed(1) + " / " + avg.toFixed(1) + " / " + Math.max(...times).toFixed(1) + " ms", "t-bright"]]);
    line([["note: browser round-trip (headers only via no-cors), not ICMP", "t-italic"]]);
  }
}

/* ---------------- fun / interactive ---------------- */

let matrixRunning = false;
function stopMatrix() {
  if (!matrixRunning) return;
  matrixRunning = false;
  live.matrix = null;
  const c = $("#matrix-canvas");
  if (c) {
    c.hidden = true;
    const ctx = c.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, c.width, c.height);
  }
  print("");
  line([["[matrix off]", "t-dim"]]);
}

function cmdMatrix() {
  if (matrixRunning) {
    stopMatrix();
    return;
  }
  matrixRunning = true;
  live.matrix = true;
  print("");
  line([["[matrix on]  ", "t-green"], ["press Esc or Ctrl+C to exit", "t-dim"]]);
  const c = $("#matrix-canvas");
  if (!c) return;
  c.hidden = false;
  const ctx = c.getContext("2d");
  const css = getComputedStyle(document.documentElement);
  const color = css.getPropertyValue("--phosphor").trim() || "#ff9e1b";
  let W, H, cols, drops;
  const CH = "アイウエオカキクケコサシスセソタチツテト0123456789<>/\\{}[]$#@%&*+=;:~^";
  function resize() {
    W = c.width = window.innerWidth;
    H = c.height = window.innerHeight;
    cols = Math.floor(W / 14);
    drops = Array.from({ length: cols }, () => Math.floor(Math.random() * -50));
  }
  resize();
  window.addEventListener("resize", resize);
  const onKey = (e) => {
    if (e.key === "Escape" || (e.key === "c" && e.ctrlKey)) stopMatrix();
  };
  const onClick = () => stopMatrix();
  document.addEventListener("keydown", onKey);
  c.addEventListener("click", onClick);
  (function frame() {
    if (!matrixRunning) {
      document.removeEventListener("keydown", onKey);
      c.removeEventListener("click", onClick);
      window.removeEventListener("resize", resize);
      c.hidden = true;
      return;
    }
    ctx.fillStyle = "rgba(12, 10, 8, 0.08)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = color;
    ctx.font = "14px 'JetBrains Mono', monospace";
    for (let i = 0; i < drops.length; i++) {
      const ch = CH[Math.floor(Math.random() * CH.length)];
      ctx.globalAlpha = 0.35 + Math.random() * 0.6;
      ctx.fillText(ch, i * 14, drops[i] * 14);
      drops[i] *= Math.random() > 0.975 ? -1 : 1;
      if (drops[i] * 14 > H && Math.random() > 0.975) drops[i] = 0;
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  })();
}

function cmdCoin() {
  const r = Math.random() < 0.5 ? "HEADS" : "TAILS";
  line([["flipping … ", "t-dim"], [r, "t-bright"]]);
}

function cmdDice(args) {
  let sides = 6;
  if (args && args[0]) {
    sides = parseInt(args[0], 10);
    if (!Number.isFinite(sides) || sides < 2 || sides > 1000) {
      line([["usage: dice [sides] — sides must be 2..1000", "t-red"]]);
      return;
    }
  }
  const roll = 1 + Math.floor(Math.random() * sides);
  line([["d" + sides + ": ", "t-dim"], [String(roll), "t-bright"]]);
}

function cmdRps(args) {
  const mine = (args && args[0] || "").trim().toLowerCase();
  const opts = ["rock", "paper", "scissors"];
  if (!opts.includes(mine)) {
    line([["usage: rps <rock|paper|scissors>", "t-red"]]);
    return;
  }
  const bot = opts[Math.floor(Math.random() * 3)];
  const beats = { rock: "scissors", paper: "rock", scissors: "paper" };
  const result = mine === bot ? "draw" : beats[mine] === bot ? "you win" : "you lose";
  line([["you: " + mine + "   ", "t-dim"], ["cpu: " + bot, "t-dim"], ["   →  " + result, result === "you win" ? "t-green" : result === "you lose" ? "t-red" : ""]]);
}

function cmdTimer(args) {
  const secs = parseInt(args && args[0], 10);
  if (!Number.isFinite(secs) || secs < 1) {
    line([["usage: timer <seconds>", "t-red"], ["   e.g. timer 5   (Ctrl+C to cancel)", "t-dim"]]);
    return;
  }
  if (live.timer) clearInterval(live.timer);
  print("");
  const el = line([["  ⏱  " + String(secs).padStart(3, "0"), "t-bright"], ["  starting…", "t-dim"]]);
  let left = secs;
  const t0 = Date.now();
  live.timer = setInterval(() => {
    left = Math.max(0, secs - Math.floor((Date.now() - t0) / 1000));
    if (left <= 0) {
      clearInterval(live.timer);
      live.timer = null;
      el.innerHTML = '<span class="t-green">  ⏱  000</span> <span class="t-bright">time is up</span>';
      return;
    }
    el.innerHTML = '<span class="' + (left <= 3 ? "t-red" : "t-bright") + '">  ⏱  ' + String(left).padStart(3, "0") + "</span>";
  }, 200);
}

function cmdStopwatch() {
  if (live.stopwatch) {
    clearInterval(live.stopwatch);
    live.stopwatch = null;
    line([["[stopwatch stopped]", "t-dim"]]);
    return;
  }
  print("");
  const el = line([["  ⏱  00:00.0", "t-bright"], ["  running — Enter or Ctrl+C to stop", "t-dim"]]);
  const t0 = performance.now();
  live.stopwatch = setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    const mm = String(Math.floor(t / 60)).padStart(2, "0");
    const ss = String(Math.floor(t % 60)).padStart(2, "0");
    const d = Math.floor((t % 1) * 10);
    el.innerHTML = '<span class="t-bright">  ⏱  ' + mm + ":" + ss + "." + d + "</span>";
  }, 100);
  /* Enter also stops the stopwatch.
     Attached via setTimeout(0): the Enter press that started the stopwatch
     still bubbles to document before this lands, so it can't stop itself. */
  state.swKey = (e) => {
    if (e.key === "Enter" && live.stopwatch) {
      e.preventDefault();
      clearInterval(live.stopwatch);
      live.stopwatch = null;
      document.removeEventListener("keydown", state.swKey);
      state.swKey = null;
      line([["[stopwatch stopped]", "t-dim"]]);
    }
  };
  setTimeout(() => {
    if (live.stopwatch) document.addEventListener("keydown", state.swKey);
  }, 0);
}

/* 5-line block font: A-Z, 0-9 (each glyph = 5 rows of 5-char strings) */
const ASCII_FONT = {
  A: [" ██ ", "█   █", "█████", "█   █", "█   █"],
  B: ["████ ", "█   █", "████ ", "█   █", "████ "],
  C: [" ███", "█   ", "█   ", "█   ", " ███"],
  D: ["████ ", "█   █", "█   █", "█   █", "████ "],
  E: ["█████", "█    ", "████ ", "█    ", "█████"],
  F: ["█████", "█    ", "████ ", "█    ", "█    "],
  G: [" ███", "█   ", "█  ██", "█   █", " ███ "],
  H: ["█   █", "█   █", "█████", "█   █", "█   █"],
  I: ["███", " █ ", " █ ", " █ ", "███"],
  J: ["  ██", "   █", "   █", "█  █", " ██"],
  K: ["█   █", "█  █ ", "████ ", "█  █ ", "█   █"],
  L: ["█    ", "█    ", "█    ", "█    ", "█████"],
  M: ["█   █", "██ ██", "█ █ █", "█   █", "█   █"],
  N: ["█   █", "██  █", "█ ██ ", "█  ██", "█   █"],
  O: [" ██ ", "█   █", "█   █", "█   █", " ██ "],
  P: ["████ ", "█   █", "████ ", "█    ", "█    "],
  Q: [" ██ ", "█   █", "█ █ █", "█  █ ", " ███"],
  R: ["████ ", "█   █", "████ ", "█  █ ", "█   █"],
  S: [" ███", "█   ", " ██ ", "   █", "███ "],
  T: ["█████", " ███ ", " ███ ", " ███ ", " ███ "],
  U: ["█   █", "█   █", "█   █", "█   █", " ██ "],
  V: ["█   █", "█   █", "█   █", " █ █ ", "  █  "],
  W: ["█   █", "█   █", "█ █ █", "██ ██", "█   █"],
  X: ["█   █", " █ █ ", "  █  ", " █ █ ", "█   █"],
  Y: ["█   █", " █ █ ", "  █  ", "  █  ", "  █  "],
  Z: ["█████", "   █ ", "  █  ", " █   ", "█████"],
  "0": [" ██ ", "█  █", "█ █ █", "██  █", " ██ "],
  "1": [" █ ", "██ ", " █ ", " █ ", "███"],
  "2": ["███ ", "   █", " ██ ", "█    ", "█████"],
  "3": ["███ ", "   █", " ██ ", "   █", "███ "],
  "4": ["█  █", "█  █", "█████", "   █", "   █"],
  "5": ["█████", "█    ", "████ ", "   █", "████ "],
  "6": [" ██ ", "█    ", "████ ", "█   █", " ██ "],
  "7": ["█████", "   █ ", "  █  ", " █   ", " █   "],
  "8": [" ██ ", "█   █", " ██ ", "█   █", " ██ "],
  "9": [" ██ ", "█   █", " ███", "   █", " ██"],
};

function cmdAscii(args) {
  const text = ((args || []).join(" ")).toUpperCase().trim();
  if (!text) {
    line([["usage: ascii <text>  (A–Z, 0–9)", "t-red"], ["   e.g. ascii BE", "t-dim"]]);
    return;
  }
  const clean = text.replace(/[^A-Z0-9]/g, "").slice(0, 10);
  if (!clean) {
    line([["only A–Z and 0–9 are supported (max 10 chars)", "t-red"]]);
    return;
  }
  const rows = [];
  for (let r = 0; r < 5; r++) {
    rows.push([...clean].map((ch) => (ASCII_FONT[ch] || ["     "])[r]).join(" "));
  }
  const pre = document.createElement("span");
  pre.className = "t-pre";
  pre.textContent = rows.join("\n");
  out().appendChild(pre);
  scrollBottom();
  print("");
}

function cmdReset() {
  clearTerm();
  boot();
}

function cmdShutdown() {
  line([["[poweroff] ", "t-red"], ["shutting down…", "t-dim"]]);
  print("");
  setTimeout(() => {
    line([["goodbye — reload the page to boot again", "t-dim"]]);
  }, 900);
}

function cmdClear() {
  clearTerm();
  line([["cleared", "t-dim"]]);
}

/* ---------------- aliases ---------------- */
const ALIAS = {
  about: "chinmay",
  social: "contact",
  experience: "exp",
  cls: "clear",
  dnslookup: "dns",
  "?": "help",
  commands: "help",
};

/* ---------------- register every command ---------------- */
reg("help", "list all commands · help <cmd> for usage", "help [command]", cmdHelp);
reg("whoami", "bio, location, contact, availability", null, cmdWhoami);
reg("chinmay", "intro + impact highlights", null, cmdChinmay);
reg("contact", "phone, email, LinkedIn, GitHub", null, cmdContact);
reg("resume", "resume summary + download link", null, cmdResume);
reg("github", "live GitHub profile stats", null, cmdGithub);
reg("exp", "work experience + leadership", null, cmdExp);
reg("projects", "list projects · --stack=<tech> filter", "projects [--stack=<tech>]", cmdProjects);
reg("project", "full spec: architecture + metrics", "project <slug>", cmdProject);
reg("skills", "skills grouped by category", null, cmdSkills);
reg("htop", "skills as a process table", null, cmdHtop);
reg("metrics", "impact metrics strip", null, cmdMetrics);
reg("git", "career & education timeline", "git log [--full]", cmdGit);
reg("ask", "search portfolio, prints pipeline trace", 'ask "<query>"', cmdAsk);
reg("uuid", "generate v4 UUIDs", "uuid [count]", cmdUuid);
reg("base64", "base64 encode/decode (UTF-8)", "base64 <encode|decode> <text>", cmdBase64);
reg("hash", "sha1 / sha256 / sha512 digest", "hash <sha256|sha1|sha512> <text>", cmdHash);
reg("json", "validate + pretty-print JSON", "json <string> [--min]", cmdJson);
reg("jwt", "decode JWT header + payload", "jwt <token>", cmdJwt);
reg("http", "explain an HTTP status code", "http <code>", cmdHttp);
reg("epoch", "unix timestamp now / convert one", "epoch [ts]", cmdEpoch);
reg("date", "current date", null, cmdDate);
reg("time", "current time", null, cmdTime);
reg("calendar", "current month calendar", null, cmdCalendar);
reg("countdays", "days until / since a date", "countdays <YYYY-MM-DD>", cmdCountdays);
reg("uppercase", "transform text to UPPER CASE", "uppercase <text>", (a) => cmdString(["uppercase", ...(a || [])]));
reg("lowercase", "transform text to lower case", "lowercase <text>", (a) => cmdString(["lowercase", ...(a || [])]));
reg("capitalize", "Title Case the text", "capitalize <text>", (a) => cmdString(["capitalize", ...(a || [])]));
reg("reverse", "reverse the text", "reverse <text>", (a) => cmdString(["reverse", ...(a || [])]));
reg("sysinfo", "browser, screen, cores, online", null, cmdSysinfo);
reg("uptime", "time since this session booted", null, cmdUptime);
reg("history", "recent command history", null, cmdHistory);
reg("theme", "phosphor: amber | green | ice", "theme <amber|green|ice>", cmdTheme);
reg("ip", "public IP (api.ipify.org)", null, cmdIp);
reg("dns", "resolve DNS records (dns.google)", "dns <domain>", cmdDns);
reg("weather", "current weather (wttr.in)", "weather [city]", cmdWeather);
reg("define", "word definition (dictionaryapi.dev)", "define <word>", cmdDefine);
reg("ping", "browser round-trip latency", "ping <url-or-host>", cmdPing);
reg("matrix", "matrix digital rain overlay", null, cmdMatrix);
reg("coin", "flip a coin", null, cmdCoin);
reg("dice", "roll a die", "dice [sides]", cmdDice);
reg("rps", "rock / paper / scissors vs cpu", "rps <rock|paper|scissors>", cmdRps);
reg("timer", "countdown timer (Ctrl+C cancels)", "timer <seconds>", cmdTimer);
reg("stopwatch", "start / stop a stopwatch", null, cmdStopwatch);
reg("ascii", "render text as ASCII art", "ascii <text>", cmdAscii);
reg("clear", "clear the terminal", null, cmdClear);
reg("reset", "reset + reprint boot banner", null, cmdReset);
reg("shutdown", "power off (simulated)", null, cmdShutdown);

/* ---------------- dispatcher ---------------- */

function suggest(input, pool) {
  let best = null, bd = 3;
  for (const p of pool) {
    const d = levd(input.toLowerCase(), p);
    if (d < bd) { bd = d; best = p; }
  }
  return bd <= 2 ? best : null;
}

async function run(toks) {
  let cmd = toks[0].toLowerCase();
  const args = toks.slice(1);
  try {
    if (cmd === "git") {
      if (!args.length) {
        line([["usage: git log [--full]", "t-red"]]);
        line([["career & education timeline, one line per role", "t-dim"]]);
        return;
      }
      if (args[0].toLowerCase() === "log") await cmdGit(args.slice(1));
      else {
        line([["fatal: '" + esc(args[0]) + "' is not a git command in this repository", "t-red"]]);
        line([["available: git log [--full]", "t-dim"]]);
      }
      return;
    }
    const key = ALIAS[cmd] || cmd;
    const c = REGISTRY[key];
    if (!c) {
      line([["command not found: " + esc(cmd), "t-red"]]);
      const sug = suggest(cmd, Object.keys(REGISTRY));
      if (sug) line([["did you mean: ", "t-dim"], ["'" + sug + "'", "t-bright"]]);
      line([["type ", "t-dim"], ["help", "t-bright"], [" to see all commands", "t-dim"]]);
      return;
    }
    await c.fn(args);
  } catch (e) {
    line([["error: " + esc((e && e.message) || String(e)), "t-red"]]);
  }
}
