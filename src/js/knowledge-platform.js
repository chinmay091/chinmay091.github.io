// Dots: three documents, and the thread from a passage to the answer it supports.
import { N, chance, paint, put, refresh, rgb } from "./dots.js";
import { QUESTIONS } from "./data.js";
import { PALETTE } from "./palette.js";
import { label } from "./label.js";

const DOCUMENTS = ["Leave policy", "Travel handbook", "Office guide"];
// Each passage is three lines of its document.
const PASSAGES = {
  leave: { page: 0, line: 6, text: "Employees get 18 days of paid leave a year." },
  carry: { page: 0, line: 20, text: "Up to 6 unused days carry over to the next year." },
  book: { page: 1, line: 5, text: "Book trains and flights through the travel desk." },
  meals: { page: 1, line: 17, text: "Meals on work trips are refunded up to 1,200 a day, with receipts." },
  hours: { page: 2, line: 9, text: "The office opens at 8 am on weekdays." },
  visitors: { page: 2, line: 25, text: "Visitors sign in at the front desk." },
};

/** Reciprocal rank fusion: a passage scores 1 / (60 + rank) in every list it appears in. */
export function fuse(...lists) {
  const score = new Map();
  for (const list of lists) list.forEach((id, i) => score.set(id, (score.get(id) ?? 0) + 1 / (61 + i)));
  return [...score].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

const LINES = 36;
const BLANK = [[14, 28], [12, 25], [16, 31]]; // between paragraphs, on each page
const THREAD = 640;

export default function knowledge(step, over, field) {
  const { dot, mark } = PALETTE["knowledge-platform"];
  const [ink, hot] = [rgb(dot), rgb(mark)];
  const names = DOCUMENTS.map((name) => label(over, name));
  const answer = step.querySelector(".answer");
  const buttons = [...step.querySelectorAll("[data-q]")];
  const page = new Uint8Array(N);
  const line = new Uint8Array(N);
  const drawn = new Uint8Array(N);
  let asked = 0;
  let size = null;
  let sheet = null;

  function layout(next) {
    size = next;
    const { w, h, small } = size;
    const gap = w * (small ? 0.07 : 0.08);
    const width = (w - 2 * gap) / 3;
    const height = Math.min(width * 2.05, h * (small ? 0.84 : 0.8));
    const tops = [0, 0.08, 0.03].map((by) => Math.max(26, (h - height * 1.08) / 2) + by * height);
    const leading = height / LINES;
    sheet = { width, gap, tops, leading, floor: tops[1] + height };
    names.forEach((name, i) => name.at(i * (width + gap), tops[i] - 28));
    const rows = 3 * LINES * 2;
    const perRow = Math.ceil((N - THREAD) / rows);
    const pitch = width / perRow;
    sheet.dot = Math.min(pitch * 0.72, leading * 0.3);
    for (let i = 0; i < N - THREAD; i++) {
      const row = (i / perRow) | 0;
      const column = i % perRow;
      page[i] = (row / 2 / LINES) | 0;
      line[i] = ((row / 2) | 0) % LINES;
      // Words of three to nine dots, blank lines between paragraphs, and short last lines.
      const beat = Math.sin(page[i] * 91.7 + line[i] * 37.3) * 9;
      const space = Math.sin(column * 0.83 + beat) + Math.sin(column * 1.31 + beat * 2.3) > 1.45;
      const heading = line[i] === 0;
      const blank = line[i] === 1 || line[i] === 2 || BLANK[page[i]].includes(line[i]);
      const end = heading ? 0.55 : BLANK[page[i]].includes(line[i] + 1) || line[i] === LINES - 1 ? 0.45 : 0.9 + (beat / 9) * 0.1;
      drawn[i] = !blank && !space && column / perRow < end ? 1 : 0;
      put(i, page[i] * (width + gap) + (column + 0.5) * pitch, tops[page[i]] + (line[i] + 0.3 + (row % 2) * 0.3) * leading, ink, sheet.dot, drawn[i]);
    }
    highlight();
  }

  function highlight() {
    const q = QUESTIONS[asked];
    const order = fuse(q.words, q.meaning).map((id) => PASSAGES[id]);
    for (let i = 0; i < N - THREAD; i++) {
      const rank = order.findIndex((p) => p.page === page[i] && line[i] >= p.line && line[i] < p.line + 3);
      if (rank < 0) paint(i, ink, sheet.dot, drawn[i] * 0.42);
      else paint(i, hot, sheet.dot * (rank ? 1.3 : 1.75), drawn[i] * (rank ? 0.7 : 1));
    }
  }

  /** A line of dots from the best passage to the answer. If the answer is not backed up, it falls apart. */
  function thread() {
    const q = QUESTIONS[asked];
    const best = PASSAGES[fuse(q.words, q.meaning)[0]];
    const left = best.page * (sheet.width + sheet.gap);
    const [x0, y0] = [left - 5, sheet.tops[best.page] + (best.line + 1.5) * sheet.leading];
    const lane = left - Math.min(sheet.gap / 2, 22);
    const way = [[x0, y0], [lane, y0]];
    if (best.page) way.push([lane, sheet.floor + 22]);
    if (size.small) way.push([best.page ? size.w * 0.06 : lane, sheet.floor + 22], [best.page ? size.w * 0.06 : lane, size.h + 10]);
    else {
      const [here, verdict] = [field, answer.querySelector(".verdict")].map((e) => e.getBoundingClientRect());
      const y = verdict.top + verdict.height / 2 - here.top;
      if (best.page) way.push([-28, sheet.floor + 22]);
      way.push([best.page ? -28 : lane, y], [verdict.right - here.left + 12, y]);
    }
    const lengths = way.slice(1).map((p, k) => Math.hypot(p[0] - way[k][0], p[1] - way[k][1]));
    const total = lengths.reduce((a, b) => a + b, 0);
    let part = 0;
    let done = 0;
    for (let k = 0; k < THREAD; k++) {
      const i = N - THREAD + k;
      const along = (k / THREAD) * total;
      while (part < lengths.length - 1 && along > done + lengths[part]) done += lengths[part++];
      const t = (along - done) / (lengths[part] || 1);
      const loose = q.verified ? 0 : Math.max(0, 1 - Math.abs(k / THREAD - 0.6) / 0.42) ** 1.5;
      const drop = loose * chance[2][i] * size.h * 0.12;
      put(i, way[part][0] + (way[part + 1][0] - way[part][0]) * t + (chance[0][i] - 0.5) * (2 + loose * 90),
        way[part][1] + (way[part + 1][1] - way[part][1]) * t + (chance[1][i] - 0.5) * (2 + loose * 90) + drop, hot, 1.9, 0.95 - loose * 0.5);
    }
    return false;
  }

  function ask(index) {
    asked = index;
    const q = QUESTIONS[index];
    const best = fuse(q.words, q.meaning)[0];
    const by = [q.words.includes(best) && "words", q.meaning.includes(best) && "meaning"].filter(Boolean).join(" and ");
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", i === index));
    const text = (value, className) => Object.assign(document.createElement("p"), { textContent: value, className });
    answer.replaceChildren(
      text(q.answer, q.verified ? "said" : "said wrong"),
      text(q.verified ? `Checked against ${DOCUMENTS[PASSAGES[best].page]}` : "Not verified: the documents don’t say this", "verdict"),
      text(`Found by ${by}: “${PASSAGES[best].text}”`),
      text(q.why),
    );
    refresh();
  }
  buttons.forEach((b, i) => b.addEventListener("click", () => ask(i)));
  ask(0);
  return { frame: field, layout, tick: thread, follows: true };
}
