// Dots: 1,978 real places, the crossings of the search index's grid, and the coastline.
import { N, goal, paint, put, refresh, rgb } from "./dots.js";
import { PALETTE } from "./palette.js";

const CELL = 500; // metres
const START = [6050, 21870]; // Kala Ghoda
const clamp = (v, max) => Math.min(max, Math.max(0, v));

/** Evenly spaced points along all the lines. */
function trace(lines, count) {
  const parts = lines.flatMap((line) => line.slice(1).map((to, i) => [line[i], to, Math.hypot(to[0] - line[i][0], to[1] - line[i][1])]));
  const total = parts.reduce((sum, p) => sum + p[2], 0);
  const points = [];
  let done = 0;
  for (const [from, to, length] of parts) {
    while (points.length < count && ((points.length + 0.5) / count) * total <= done + length) {
      const t = (((points.length + 0.5) / count) * total - done) / length;
      points.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
    }
    done += length;
  }
  while (points.length < count) points.push(points.at(-1));
  return points;
}

export default function viaggio(step, over, field) {
  const { dot, mark } = PALETTE.viaggio;
  const [ink, hot] = [rgb(dot), rgb(mark)];
  const [near, list, slider, km] = ["#near", "ol", "#radius", "#km"].map((s) => step.querySelector(s));
  over.innerHTML = `<div class="map"></div><i class="ring"></i>`;
  const [surface, ring] = over.children;

  let map, crossings, coast;
  let at = START;
  let view = { scale: 1, left: 0, top: 0, w: 0, h: 0 };

  fetch("data/places.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((data) => {
    map = data;
    crossings = [];
    for (let x = 0; x <= map.width; x += CELL) for (let y = 0; y <= map.height; y += CELL) crossings.push([x, y]);
    coast = trace(map.coast, N - map.places.length - crossings.length);
    refresh();
  }).catch(() => { near.textContent = "The map didn’t load. Reloading the page may help."; });

  const X = (x) => view.left + x * view.scale;
  const Y = (y) => view.top + y * view.scale;

  function search() {
    const radius = slider.value * 1000;
    const [x, y] = at;
    const [i0, i1, j0, j1] = [x - radius, x + radius, y - radius, y + radius].map((v) => Math.floor(v / CELL));
    const found = [];
    let read = 0;
    map.places.forEach(([px, py, kind, name], i) => {
      const [ci, cj] = [Math.floor(px / CELL), Math.floor(py / CELL)];
      let hit = false;
      if (ci >= i0 && ci <= i1 && cj >= j0 && cj <= j1) {
        read++;
        const distance = Math.hypot(px - x, py - y);
        hit = distance <= radius;
        if (hit) found.push([distance, kind, name]);
      }
      paint(i, hit ? hot : ink, view.dot * (hit ? 2.1 : 1.25), inside(i) * (hit ? 1 : 0.62));
    });
    crossings.forEach(([cx, cy], k) => {
      const box = cx >= i0 * CELL && cx <= (i1 + 1) * CELL && cy >= j0 * CELL && cy <= (j1 + 1) * CELL;
      const i = map.places.length + k;
      paint(i, ink, view.dot * (box ? 1.15 : 0.75), inside(i) * (box ? 0.95 : 0.3));
    });
    ring.style.cssText = `width:${2 * radius * view.scale}px;height:${2 * radius * view.scale}px;translate:calc(${X(x)}px - 50%) calc(${Y(y)}px - 50%)`;
    found.sort((a, b) => a[0] - b[0]);
    km.textContent = `${Number(slider.value).toLocaleString("en-US")} km`;
    near.textContent = found.length
      ? `Found ${found.length} after reading ${read} of ${map.places.length.toLocaleString("en-US")} places.`
      : "Nothing here. That may be the sea.";
    list.replaceChildren(...found.slice(0, 4).map(([distance, kind, name]) => {
      const item = document.createElement("li");
      const small = document.createElement("small");
      small.textContent = `${map.kinds[kind]}, ${Math.round(distance / 10) * 10} m`;
      item.append(name, small);
      return item;
    }));
  }

  const inside = (i) => (goal.y[i] >= 0 && goal.y[i] <= view.h && goal.x[i] >= -10 && goal.x[i] <= view.w + 10 ? 1 : 0);

  function layout({ w, h, small }) {
    view = { w, h, small };
    if (!map) {
      for (let i = 0; i < N; i++) put(i, (i / N) * w, h, ink, 1.4, 0.4);
      return;
    }
    // A small screen shows the full width and lets the north run off the top.
    view.scale = small ? w / map.width : Math.min(w / map.width, h / map.height);
    view.left = (w - map.width * view.scale) / 2;
    view.top = small ? h - map.height * view.scale : (h - map.height * view.scale) / 2;
    view.dot = small ? 1.5 : 2;
    let i = 0;
    for (const [x, y] of map.places) put(i++, X(x), Y(y), ink, 2, 1);
    for (const [x, y] of crossings) put(i++, X(x), Y(y), ink, 1, 1);
    for (const [x, y] of coast) { put(i, X(x), Y(y), ink, view.dot, 1); goal.a[i] = inside(i) * 0.9; i++; }
    search();
  }

  let waiting = 0;
  const again = () => (waiting ||= requestAnimationFrame(() => { waiting = 0; refresh(); }));
  function point(event) {
    const box = surface.getBoundingClientRect();
    at = [clamp((event.clientX - box.left - view.left) / view.scale, map?.width ?? 0), clamp((event.clientY - box.top - view.top) / view.scale, map?.height ?? 0)];
    again();
  }
  surface.addEventListener("pointerdown", point);
  surface.addEventListener("pointermove", (event) => { if (event.buttons || event.pointerType === "mouse") point(event); });
  step.querySelector(".keys").addEventListener("keydown", (event) => {
    const by = { ArrowLeft: [-300, 0], ArrowRight: [300, 0], ArrowUp: [0, -300], ArrowDown: [0, 300] }[event.key];
    if (!by || !map) return;
    event.preventDefault();
    at = [clamp(at[0] + by[0], map.width), clamp(at[1] + by[1], map.height)];
    again();
  });
  slider.addEventListener("input", again);
  return { frame: field, still: true, layout };
}
