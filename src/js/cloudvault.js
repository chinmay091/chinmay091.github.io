// Dots: a 12 MB file of 4,000 dots, the three places it can be, and the ways between them.
import { N, chance, put, refresh, rgb } from "./dots.js";
import { PALETTE } from "./palette.js";
import { calm } from "./calm.js";
import { label } from "./label.js";

const FILE = 4000;
const MB = 12; // CloudVault reads the contents of PDFs up to 20 MB
const NOTE = 60; // the small request
const ROUTES = {
  server: ["You send the whole file to the server.", "The server sends all of it on to storage."],
  direct: ["You send the file’s name, type and size.", "The server saves them and returns a signed link.", "The file goes straight to storage.", "You confirm. A worker reads the file and saves what it finds."],
};
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const curve = ([a, b, c], t) => [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k]);

export default function cloudvault(step, over, field) {
  const { dot, mark } = PALETTE.cloudvault;
  const [ink, hot] = [rgb(dot), rgb(mark)];
  const names = ["You", "Server", "Storage"].map((name) => label(over, name, "middle"));
  const [details, found] = [0, 1].map(() => label(over, "", "middle"));
  const [steps, go, load] = [".steps", ".go", ".load b"].map((s) => step.querySelector(s));
  const buttons = [...step.querySelectorAll("[data-route]")];
  let route = "direct";
  let clock = -1; // seconds since the file was sent; negative while it waits
  let seen = false;
  let sent = 0;
  let size, u, you, server, store, wires;

  /** Dots i0 to i1 along a line of points, slightly off it so that it looks drawn by hand. */
  function draw(i0, i1, points, alpha = 1) {
    const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    const total = lengths.reduce((a, b) => a + b, 0);
    for (let i = i0; i < i1; i++) {
      let far = ((i - i0 + 0.5) / (i1 - i0)) * total;
      let k = 0;
      while (k < lengths.length - 1 && far > lengths[k]) far -= lengths[k++];
      const t = far / lengths[k];
      const [a, b] = [points[k], points[k + 1]];
      put(i, a[0] + (b[0] - a[0]) * t + (chance[0][i] - 0.5) * 2.4, a[1] + (b[1] - a[1]) * t + (chance[1][i] - 0.5) * 2.4, ink, size.small ? 1.4 : 2, alpha);
    }
  }
  const box = ([x, y], w, h) => [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h], [x - w, y - h]];
  const ring = ([x, y], w, h, from = 0, to = 1) => Array.from({ length: 41 }, (_, i) => {
    const turn = (from + ((to - from) * i) / 40) * Math.PI * 2;
    return [x + Math.cos(turn) * w, y + Math.sin(turn) * h];
  });

  function layout(next) {
    size = next;
    const { w, h } = size;
    u = Math.min(w / 7, h / 6);
    const low = h / 2 + u * 1.5;
    you = [w / 2 - u * 2.3, low];
    server = [w / 2, h / 2 - u * 1.75];
    store = [w / 2 + u * 2.3, low];
    wires = {
      up: [[you[0], you[1] - u * 0.85], [you[0], server[1]], [server[0] - u * 1.05, server[1]]],
      down: [[server[0] + u * 1.05, server[1]], [store[0], server[1]], [store[0], store[1] - u * 1.1]],
      across: [[you[0] + u * 1, low], [w / 2, low], [store[0] - u * 1, low]],
    };
    names[0].at(you[0], low + u * 1.1);
    names[1].at(server[0], server[1] - u * 0.95 - 26);
    names[2].at(store[0], low + u * 1.1);
    details.at(server[0], server[1] + u * 0.95);
    found.at(server[0], server[1] + u * 0.95 + 20);

    let i = FILE;
    const next_ = (count, points, alpha) => { draw(i, i + count, points, alpha); i += count; };
    next_(1050, box(you, u * 0.86, u * 0.6));
    next_(520, [[you[0] - u * 1.15, low + u * 0.78], [you[0] + u * 1.15, low + u * 0.78]]);
    for (const by of [-0.42, 0.42]) {
      const at = [server[0], server[1] + by * u];
      next_(720, box(at, u * 0.9, u * 0.33));
      next_(80, [[at[0] - u * 0.65, at[1]], [at[0] - u * 0.35, at[1]]]);
    }
    next_(620, ring([store[0], low - u * 0.75], u * 0.8, u * 0.24));
    next_(330, ring([store[0], low + u * 0.75], u * 0.8, u * 0.24, 0, 0.5));
    for (const side of [-0.8, 0.8]) next_(270, [[store[0] + side * u, low - u * 0.75], [store[0] + side * u, low + u * 0.75]]);
    const track = (path) => Array.from({ length: 31 }, (_, k) => curve(path, k / 30));
    const left = N - NOTE - i;
    for (const path of [wires.up, wires.down]) next_((left / 3) | 0, track(path), 0.42);
    next_(N - NOTE - i, track(wires.across), 0.42);
    flow();
  }

  /** Where the file and the request are at this moment. Returns the number of dots that went through the server. */
  function flow() {
    const pitch = Math.sqrt((u * 1.5 * u * 0.98) / FILE);
    const across = Math.round((u * 1.5) / pitch);
    const big = size.small ? 1.3 : 2;
    let through = 0;
    const began = route === "direct" ? 1.5 : 0;
    const length = route === "direct" ? 1.25 : 2.6;
    for (let i = 0; i < FILE; i++) {
      const home = [you[0] - u * 0.75 + ((i % across) + 0.5) * pitch, you[1] + u * 0.49 - (((i / across) | 0) + 0.5) * pitch];
      // At rest in storage: a level that rises as dots arrive.
      const end = [store[0] + (chance[1][i] - 0.5) * u * 1.46, you[1] + u * 0.72 - (i / FILE) * u * 1.15];
      const t = (clock - began - (i / FILE) * 1.7) / length;
      let at = home;
      if (t >= 1) at = end;
      else if (t > 0) {
        let on;
        if (route === "direct") on = curve(wires.across, smooth(t));
        else if (t < 0.42) on = curve(wires.up, smooth(t / 0.42));
        else if (t < 0.58) on = [server[0] - u * 1.05 + ((t - 0.42) / 0.16) * u * 2.1, server[1]];
        else on = curve(wires.down, smooth((t - 0.58) / 0.42));
        const wide = u * (route === "direct" ? 0.42 : 0.3);
        on = [on[0] + (chance[0][i] - 0.5) * wide, on[1] + (chance[2][i] - 0.5) * wide];
        const leave = smooth(t / 0.12);
        const land = smooth((t - 0.86) / 0.14);
        at = [0, 1].map((k) => (home[k] * (1 - leave) + on[k] * leave) * (1 - land) + end[k] * land);
      }
      if (route === "server" && t > 0.5) through++;
      put(i, at[0], at[1], hot, big, 1);
    }
    for (let i = N - NOTE; i < N; i++) {
      const trip = [[0, 0.7, wires.up], [0.7, 1.4, wires.up, true], [4.6, 5.3, wires.up], [5.4, 6.1, wires.down, true]].find(([a, b]) => clock >= a && clock < b);
      const shown = route === "direct" && trip;
      const t = shown ? smooth((clock - trip[0]) / 0.7) : 0;
      const on = curve(shown ? trip[2] : wires.up, shown && trip[3] ? 1 - t : t);
      const turn = chance[0][i] * Math.PI * 2;
      const far = Math.sqrt(chance[1][i]) * u * 0.13;
      put(i, on[0] + Math.cos(turn) * far, on[1] + Math.sin(turn) * far, hot, big * 1.2, shown ? 1 : 0);
    }
    return through;
  }

  const ENDS = { direct: [0.7, 1.4, 4.6, 6.1], server: [2.4, 4.4] };
  function tick(t, gap) {
    if (!seen && t > 1.3) { seen = true; if (!calm()) clock = 0; } // shows itself once
    if (clock < 0) return !seen;
    clock += gap;
    const ends = ENDS[route];
    const through = flow();
    if (route === "server") load.textContent = `${Math.round((through / FILE) * MB)} MB`;
    else {
      details.textContent = clock < ends[0] ? "" : "Saved: name, type, size";
      found.textContent = clock < ends[3] ? "" : "Found: pages, title, author, text";
    }
    [...steps.children].forEach((item, k) => { item.className = clock >= ends[k] ? "done" : clock >= (ends[k - 1] ?? 0) ? "now" : ""; });
    return clock < ends.at(-1) + 0.2;
  }

  function choose(next) {
    route = next;
    clock = -1;
    seen = true;
    sent++;
    buttons.forEach((b) => b.setAttribute("aria-pressed", b.dataset.route === route));
    steps.replaceChildren(...ROUTES[route].map((text) => Object.assign(document.createElement("li"), { textContent: text })));
    load.textContent = "0 MB";
    details.textContent = found.textContent = "";
    refresh();
  }
  go.addEventListener("click", () => {
    const again = clock > 0;
    choose(route);
    const mine = ++sent;
    const begin = () => { if (mine === sent) { clock = calm() ? 1e4 : 0; refresh(); } };
    again && !calm() ? setTimeout(begin, 700) : begin(); // the file first comes back to you
  });
  buttons.forEach((b) => b.addEventListener("click", () => choose(b.dataset.route)));
  choose(route);
  seen = false;
  return { frame: field, layout, tick };
}
