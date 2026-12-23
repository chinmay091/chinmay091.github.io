// The scenes that belong to no single project.
import { N, chance, goal, jump, put, rgb } from "./dots.js";
import { GROUNDS, PALETTE } from "./palette.js";
import { label } from "./label.js";

const mix = (a, b, t) => a + (b - a) * t;

/** Even lanes of dots that run across the page. */
export function contact(step) {
  const colour = rgb(PALETTE.contact.dot);
  let w, count, perLane, pitch, top, bottom, end;
  return {
    frame: step,
    endless: true,
    layout(size) {
      // Lanes fade out before they reach the slider, unless it shows only its marks.
      end = innerWidth > 1180 ? size.w - parseFloat(getComputedStyle(step).paddingRight) : size.w * 1.2;
      w = Math.min(size.w, end);
      bottom = step.querySelector(".credits").offsetTop - 28;
      top = Math.min(step.querySelector("ul").getBoundingClientRect().bottom - step.getBoundingClientRect().top + 44, bottom - 90);
      pitch = Math.sqrt((w * 1.1 * (bottom - top)) / N / 2.6);
      count = Math.max(1, Math.round((bottom - top) / (2.6 * pitch)));
      perLane = Math.ceil(N / count);
    },
    tick(t) {
      for (let i = 0; i < N; i++) {
        const lane = i % count;
        const along = (((i / count) | 0) / perLane + t * 0.012 + lane * 0.0007) % 1;
        const before = goal.x[i];
        const x = (along * 1.1 - 0.05) * w;
        put(i, x, top + ((lane + 0.5) / count) * (bottom - top), colour, Math.max(1.4, pitch * 0.5), 0.85 * Math.min(1, Math.max(0, (end - x) / 160)));
        if (before - goal.x[i] > w * 0.7) jump(i); // back to the start, out of sight
      }
      return step.getBoundingClientRect().bottom > 0;
    },
  };
}

/** A workflow: an event comes in, a rule picks the way, and each step lights up in turn. */
export function workflow(step, over, field) {
  const { dot, mark } = PALETTE.workflow;
  const [colour, hot] = [rgb(dot), rgb(mark)];
  // Where each step sits, and when it is reached.
  const nodes = [
    { name: "Event", x: 0.08, y: 0.5, at: 0 },
    { name: "Rule", x: 0.36, y: 0.5, at: 1, hot: true },
    { name: "Reply", x: 0.66, y: 0.2, at: 2 },
    { name: "Hand over", x: 0.66, y: 0.8, at: 2 },
    { name: "Done", x: 0.92, y: 0.5, at: 3 },
  ];
  const paths = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4]];
  const names = nodes.map((node) => label(over, node.name, "middle"));
  const caption = label(over, "An illustration of one workflow");
  const PER_NODE = 820;
  const first = PER_NODE * nodes.length;
  let radius, places;
  return {
    frame: field,
    layout({ w, h }) {
      const tall = Math.min(h - 40, w * 0.8);
      const top = (h - 40 - tall) / 2;
      radius = Math.min(w * 0.07, tall * 0.12);
      places = nodes.map((node) => [node.x * w, top + node.y * (tall - 30)]);
      nodes.forEach((_, k) => names[k].at(places[k][0], places[k][1] + radius + 8));
      caption.at(0, h - 24);
    },
    tick(t) {
      const reached = t * 1.15 - 0.6;
      const eased = 1 - (1 - Math.min(1, t / 7)) ** 2;
      for (let i = 0; i < first; i++) {
        const k = i % nodes.length;
        const n = (i / nodes.length) | 0;
        const far = Math.sqrt((n + 0.5) / PER_NODE) * radius;
        const turn = n * 2.39996;
        put(i, places[k][0] + Math.cos(turn) * far, places[k][1] + Math.sin(turn) * far, nodes[k].hot ? hot : colour, radius * 0.045, reached > nodes[k].at ? 1 : 0.2);
      }
      for (let i = first; i < N; i++) {
        const [from, to] = paths[i % paths.length];
        const [ax, ay] = places[from];
        const [bx, by] = places[to];
        const along = (chance[0][i] + eased * 1.4) % 1;
        // A straight line from the edge of one circle to the edge of the next, a few dots wide.
        const length = Math.hypot(bx - ax, by - ay);
        const [ux, uy] = [(bx - ax) / length, (by - ay) / length];
        const far = mix(radius + 8, length - radius - 8, along);
        const off = (chance[1][i] - 0.5) * radius * 0.26;
        const x = ax + ux * far - uy * off;
        const y = ay + uy * far + ux * off;
        const before = goal.x[i];
        put(i, x, y, colour, 1.3 + chance[2][i] * 0.9, reached > nodes[from].at + along ? 0.85 : 0.1);
        if (before - x > (bx - ax) * 0.3) jump(i); // back to the start of its path
      }
      return t < 7;
    },
  };
}

/** One call, from the sound of it to the customer's record. */
export function calls(step, over, field) {
  const { dot, mark } = PALETTE.calls;
  const [colour, hot] = [rgb(dot), rgb(mark)];
  const names = ["Call", "Transcript", "Customer record"].map((text) => label(over, text));
  const caption = label(over, "An illustration, not a real call");
  // Words as [start, length] on each line. The marked ones say what the caller wants.
  const lines = [
    [[0, 9], [10, 14], [25, 6], [32, 17], [50, 11], [62, 20]],
    [[0, 16], [17, 7], [25, 19, 1], [45, 12, 1], [58, 22, 1], [81, 9]],
    [[0, 6], [7, 21], [29, 10], [40, 15], [56, 8]],
  ];
  const fields = [[[0, 18], [30, 34]], [[0, 13], [30, 26, 1]], [[0, 16], [30, 21]]];
  const when = new Float32Array(N); // when each dot lights up
  return {
    frame: field,
    layout({ w, h }) {
      const wide = Math.min(w, (h - 40) * 1.3);
      const left = (w - wide) / 2;
      const part = (h - 48) / 3;
      const row = (part - 34) / 3;
      names.forEach((name, k) => name.at(left, k * part + 2));
      caption.at(left, h - 24);
      const bars = (rows, top, start) => rows.flatMap((words, r) => words.map(([x, length, wanted]) => ({
        x: left + (x / 92) * wide, y: top + r * row, wide: (length / 92) * wide, wanted, at: start + (r + x / 92) * 0.36,
      })));
      const words = [...bars(lines, part + 34, 1.7), ...bars(fields, part * 2 + 34, 3.1)];
      const total = words.reduce((sum, word) => sum + word.wide, 0);
      const voice = 3400;
      for (let i = 0; i < voice; i++) {
        const along = ((i % 110) + 0.5) / 110;
        const loud = 0.12 + 0.88 * Math.abs(Math.sin(along * 21) * Math.sin(along * 7.3 + 0.6)) * (0.6 + 0.4 * Math.sin(along * 53));
        const up = (((i / 110) | 0) + 0.5) / 31 - 0.5;
        put(i, left + along * wide, part * 0.6 + up * loud * (part - 44), colour, 1.7, 0);
        when[i] = 0.5 + along * 1.1;
      }
      let i = voice;
      words.forEach((word, k) => {
        const end = k === words.length - 1 ? N : Math.min(N, i + Math.round((word.wide / total) * (N - voice)));
        for (; i < end; i++) {
          put(i, word.x + chance[0][i] * word.wide, word.y + chance[1][i] * row * 0.5, word.wanted ? hot : colour, word.wanted ? 1.9 : 1.6, 0);
          when[i] = word.at + chance[0][i] * 0.1;
        }
      });
    },
    tick(t) {
      for (let i = 0; i < N; i++) goal.a[i] = t > when[i] ? 0.95 : 0.12;
      return t < 4.6;
    },
  };
}

/** Customers who behave alike end up together. */
export function patterns(step, over, field) {
  const groups = ["#ffe3c4", "#ff9478", "#a9b8ff"].map(rgb);
  const middle = [[0.27, 0.33, 0.2], [0.7, 0.28, 0.17], [0.57, 0.72, 0.23]];
  const caption = label(over, "An illustration, not real customers");
  return {
    frame: field,
    layout({ w, h }) {
      const side = Math.min(w, h - 40);
      const [left, top] = [(w - side) / 2, (h - 40 - side) / 2];
      for (let i = 0; i < N; i++) {
        const [cx, cy, spread] = middle[i % 3];
        const wide = Math.sqrt(-2 * Math.log(chance[0][i]));
        const far = (wide > 2.5 ? 2.5 * Math.sqrt(chance[2][i]) : wide) * spread * 0.46 * side;
        const turn = chance[1][i] * Math.PI * 2;
        put(i, left + cx * side + Math.cos(turn) * far, top + cy * side + Math.sin(turn) * far, groups[i % 3], 1.4 + chance[2][i] * 1.8, 0.9);
      }
      caption.at(left, h - 24);
    },
  };
}

/** For whatever has no picture of its own: its tools circle a planet. Without tools, it is a planet with a ring. */
export function tools(step, over, field) {
  const [colour, hot] = [PALETTE[step.dataset.step].dot, PALETTE[step.dataset.step].mark].map(rgb);
  const names = JSON.parse(step.dataset.tools).slice(0, 10).map((name) => label(over, name, "middle"));
  const [BALL, RING] = [4200, names.length ? 1800 : N - 4200];
  let cx, cy, rx, ry, ball, moon, wide, right, size;
  return {
    frame: field,
    layout({ w, h }) {
      size = Math.min(w, h);
      moon = Math.min(17, Math.max(7, size * 0.036));
      ball = size * (names.length ? 0.17 : 0.24);
      [cx, rx] = [w / 2, Math.min(w * 0.38, 260)];
      ry = Math.min((h - moon * 2 - 24) / 1.84, 330); // with room for the lowest name
      cy = h / 2 - (names.length ? 11 : 0);
      wide = names.map((name) => name.offsetWidth / 2);
      right = w;
    },
    tick(t) {
      const left = (1 - Math.min(1, t / 3.6)) ** 3;
      // Each tool has a height of its own, in turn right and left, so that no two names meet.
      const places = names.map((element, k) => {
        const up = Math.asin((((k + 0.5) / names.length) * 2 - 1) * 0.92);
        const turn = (k % 2 ? Math.PI - up : up) - left * 1.6;
        const [x, y] = [cx + Math.cos(turn) * rx, cy + Math.sin(turn) * ry];
        const name = Math.max(wide[k], Math.min(right - wide[k], x));
        element.at(name, y + moon + 6);
        return { x, y, name };
      });
      for (let i = 0; i < BALL; i++) {
        const y = 1 - (2 * (i + 0.5)) / BALL;
        const turn = i * 2.39996 - left * 2;
        const [x, z] = [Math.cos(turn), Math.sin(turn)].map((v) => v * Math.sqrt(1 - y * y));
        put(i, cx + x * ball, cy - y * ball, colour, size * 0.0042 + 0.5, z > 0 ? 0.22 + 0.78 * Math.max(0, z * 0.5 + y * 0.45 - x * 0.45) : 0);
      }
      for (let i = BALL; i < BALL + RING; i++) {
        const turn = ((i - BALL + 0.5) / RING) * Math.PI * 2;
        if (names.length) {
          const [x, y] = [cx + Math.cos(turn) * (rx + chance[0][i]), cy + Math.sin(turn) * (ry + chance[0][i])];
          const covered = places.some((p, k) => Math.abs(x - p.name) < wide[k] + 4 && Math.abs(y - p.y - moon - 13) < 12);
          put(i, x, y, colour, 1.3, covered ? 0 : 0.4); // the ring leaves room for the names
          continue;
        }
        const far = ball * (1.45 + 0.65 * Math.floor(chance[0][i] * 9) / 9);
        const [x, y] = [Math.cos(turn - left) * far, Math.sin(turn - left) * far * 0.3];
        const hidden = y < 0 && Math.hypot(x, y) < ball; // behind the planet
        put(i, cx + x * 0.94 + y * 0.34, cy + y * 0.94 - x * 0.34, hot, 1.5, hidden ? 0 : 0.8);
      }
      if (!names.length) return left > 0;
      const each = (N - BALL - RING) / names.length;
      for (let i = BALL + RING; i < N; i++) {
        const { x, y } = places[i % names.length];
        const n = Math.floor((i - BALL - RING) / names.length);
        const far = Math.sqrt((n + 0.5) / each) * moon;
        put(i, x + Math.cos(n * 2.39996) * far, y + Math.sin(n * 2.39996) * far, hot, moon * 0.12, 1);
      }
      return left > 0;
    },
  };
}

/** While there is a list to read, the dots are the line above it. */
export function rule(step) {
  const colour = rgb(step.closest("[data-tone]").dataset.tone === "light" ? GROUNDS.light.ink : PALETTE.rule.dot);
  return {
    frame: step.querySelector(".rule"),
    layout({ w, small }) {
      for (let i = 0; i < N; i++) {
        const loose = i % 9 ? 0 : chance[0][i] ** 5;
        put(i, ((i + 0.5) / N) * w, chance[1][i] * 2.4 - loose * (small ? 12 : 26), colour, 1.1 + chance[2][i] * 0.7, loose ? 0.7 - loose * 0.55 : 0.8);
      }
    },
  };
}

/** Settles on the outlines of the treks, more densely towards the ridge. */
export function hobbies(step) {
  const frame = step.querySelector(".peaks");
  const colour = rgb(PALETTE.hobbies.dot);
  const peaks = [...frame.querySelectorAll("svg")].map((svg) => ({ svg, line: Array.from(svg.firstElementChild.points, (point) => point.y) }));
  return {
    frame,
    layout() {
      const from = frame.getBoundingClientRect();
      peaks.forEach(({ svg, line }, k) => {
        const box = svg.getBoundingClientRect();
        const unit = box.width / 72;
        for (let i = k; i < N; i += peaks.length) {
          const along = chance[0][i] * 72;
          const a = along | 0;
          const ridge = mix(line[a], line[a + 1] ?? line[a], along - a);
          const down = i % 4 ? chance[1][i] ** 1.7 : 0;
          put(i, box.left - from.left + along * unit, box.top - from.top + (ridge + (48 - ridge) * down) * unit, colour, i % 4 ? 1.2 : 1.6, 1 - down * 0.75);
        }
      });
    },
  };
}
