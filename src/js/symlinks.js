// Dots: 10,000 made-up files. Colour is the kind of file; a big dot is a big file.
import { N, chance, put, refresh, rgb } from "./dots.js";
import { RULES } from "./data.js";
import { PALETTE } from "./palette.js";
import { calm } from "./calm.js";
import { label } from "./label.js";

const files = Array.from({ length: N }, (_, i) => ({
  kind: chance[0][i] < 0.3 ? "pdf" : chance[0][i] < 0.72 ? "picture" : "other",
  big: chance[1][i] < 0.11,
}));
const number = (n) => n.toLocaleString("en-US");

export default function symlinks(step, over, field) {
  const colours = { pdf: rgb(PALETTE.symlinks.mark), picture: rgb("#0f5f57"), other: rgb(PALETTE.symlinks.dot) };
  const [go, dry, said] = [".go", ".dry", ".said"].map((s) => step.querySelector(s));
  const checks = [...step.querySelectorAll("[data-rule]")];
  const trays = ["Downloads", ...RULES.map((r) => r.folder)].map((name) => {
    const tray = Object.assign(document.createElement("div"), { className: "tray", innerHTML: `<b>${name}</b> <span></span>` });
    over.append(tray);
    return tray;
  });
  let state = "messy"; // messy, dry or tidy
  let seen = false;

  /** The folder each file belongs to: the first rule that matches wins. -1 stays where it is. */
  const sort = () => Int8Array.from({ length: N }, (_, i) => RULES.findIndex((rule, k) => checks[k].checked && rule.test(files[i])));

  function layout({ w, h, small }) {
    const folder = sort();
    const count = [0, 0, 0];
    for (const f of folder) if (f >= 0) count[f]++;
    const head = small ? 40 : 34;
    const upper = h * (small ? 0.42 : 0.44);
    const lower = h - upper - 2 * head - (small ? 4 : 26);
    const gap = w * 0.04;
    const width = (w - 2 * gap) / 3;
    const place = [[0, head, w, upper], ...RULES.map((_, k) => [k * (width + gap), h - lower, width, lower])];
    trays.forEach((tray, k) => {
      const [x, y, tw, th] = place[k];
      tray.style.cssText = `width:${tw}px;height:${th}px;translate:${x}px ${y}px`;
      const n = k ? count[k - 1] : N - count[0] - count[1] - count[2];
      tray.lastChild.textContent = state === "tidy" ? number(n) : k ? (state === "dry" ? `+${number(n)}` : "") : number(N);
    });

    const heap = Math.sqrt(((w - 16) * (upper - 14)) / N);
    const across = Math.floor((w - 16) / heap);
    const pack = Math.min(heap, Math.sqrt(((width - 14) * (lower - 12)) / Math.max(...count, 1)));
    const line = Math.floor((width - 14) / pack);
    const filled = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      const f = folder[i];
      const dot = files[i].big ? 1.25 : 0.62;
      if (state === "tidy" && f >= 0) {
        const k = filled[f]++;
        const [x, y, , th] = place[f + 1];
        put(i, x + 7 + ((k % line) + 0.5) * pack, y + th - 7 - (((k / line) | 0) + 0.5) * pack, colours[files[i].kind], pack * dot, 1);
      } else {
        const x = 8 + ((i % across) + 0.5 + (chance[2][i] - 0.5) * 0.9) * heap;
        const y = head + upper - 6 - (((i / across) | 0) + 0.5 + (chance[1][(i * 7) % N] - 0.5) * 0.9) * heap;
        put(i, x, y, colours[files[i].kind], heap * dot, state === "dry" && f < 0 ? 0.2 : 1);
      }
    }
  }

  function become(next) {
    state = next;
    seen = true;
    const moved = sort().filter((f) => f >= 0).length;
    go.textContent = state === "tidy" ? "Start over" : "Tidy up";
    dry.hidden = state === "tidy";
    said.textContent = state === "tidy" ? `Moved ${number(moved)} of ${number(N)} files.`
      : state === "dry" ? `Would move ${number(moved)} of ${number(N)} files. Nothing has moved.` : "";
    refresh();
  }
  go.addEventListener("click", () => become(state === "tidy" ? "messy" : "tidy"));
  dry.addEventListener("click", () => become("dry"));
  checks.forEach((c) => c.addEventListener("change", () => become(state)));

  return {
    frame: field,
    layout,
    tick(t) {
      if (!seen && !calm() && t > 2.2) become("tidy"); // shows itself once
      return !seen && !calm();
    },
  };
}
