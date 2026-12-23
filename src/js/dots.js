// Everything on the page is drawn with the same 10,000 dots. A scene says where each
// dot should be; this file moves them there and draws them.
//
// A scene is { frame, layout, tick?, still? }:
//   frame   the element that the scene's coordinates start from
//   layout  gives every dot a goal, for a given width and height
//   tick    called for every picture; returns true while it wants another one
//   still   true if the pointer should not push the dots aside
//   follows true if some goals depend on text that scrolls
//   endless true if it never comes to rest by itself; only these obey the Pause button
import { calm } from "./calm.js";

export const N = 10_000;
const floats = () => new Float32Array(N);
const fields = ["x", "y", "size", "r", "g", "b", "a"];
const now = Object.fromEntries(fields.map((f) => [f, floats()]));
export const goal = Object.fromEntries(fields.map((f) => [f, floats()]));
const vx = floats();
const vy = floats();

// The same "random" numbers on every visit.
let seed = 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
export const chance = [0, 1, 2].map(() => floats().map(random));
const pull = floats().map(() => 0.012 + random() * 0.02);

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export function paint(i, colour, size, alpha = 1) {
  goal.r[i] = colour[0];
  goal.g[i] = colour[1];
  goal.b[i] = colour[2];
  goal.size[i] = size;
  goal.a[i] = alpha;
}
export function put(i, x, y, colour, size, alpha) {
  goal.x[i] = x;
  goal.y[i] = y;
  paint(i, colour, size, alpha);
}
/** Moves a dot at once, for places where it is out of sight. */
export function jump(i) {
  now.x[i] = goal.x[i];
  now.y[i] = goal.y[i];
  vx[i] = vy[i] = 0;
}

/* Drawing */

const canvas = document.querySelector("#dots");
const VERTEX = `attribute float x, y, size, r, g, b, a; uniform vec2 view, origin; uniform float dpr; varying vec4 colour; varying float wide;
void main() { vec2 at = (vec2(x, y) + origin) / view * 2. - 1.; gl_Position = vec4(at.x, -at.y, 0, 1); wide = size * dpr; gl_PointSize = wide + 1.; colour = vec4(r, g, b, a); }`;
const FRAGMENT = `precision mediump float; varying vec4 colour; varying float wide;
void main() { float a = clamp(wide * .5 + .5 - length(gl_PointCoord - .5) * (wide + 1.), 0., 1.) * colour.a; gl_FragColor = vec4(colour.rgb * a, a); }`;

function webgl() {
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const buffers = fields.map((name) => {
    const buffer = gl.createBuffer();
    const at = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 1, gl.FLOAT, false, 0, 0);
    return buffer;
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const [view, shift, ratio] = ["view", "origin", "dpr"].map((u) => gl.getUniformLocation(program, u));
  return (w, h, dpr, ox, oy) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(view, w, h);
    gl.uniform2f(shift, ox, oy);
    gl.uniform1f(ratio, dpr);
    fields.forEach((name, k) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[k]);
      gl.bufferData(gl.ARRAY_BUFFER, now[name], gl.DYNAMIC_DRAW);
    });
    gl.drawArrays(gl.POINTS, 0, N);
  };
}

/** For computers without WebGL: slower, but the same picture with square dots. */
function plain() {
  const pen = canvas.getContext("2d");
  if (!pen) {
    document.documentElement.className = ""; // the page is complete without the dots
    throw new Error("No way to draw");
  }
  return (w, h, dpr, ox, oy) => {
    const { x, y, size, r, g, b, a } = now;
    pen.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    pen.clearRect(-ox, -oy, w, h);
    for (let i = 0; i < N; i++) {
      if (a[i] < 0.02) continue;
      pen.fillStyle = `rgba(${(r[i] * 255) | 0},${(g[i] * 255) | 0},${(b[i] * 255) | 0},${a[i].toFixed(2)})`;
      pen.fillRect(x[i] - size[i] / 2, y[i] - size[i] / 2, size[i], size[i]);
    }
  };
}

let draw = webgl() ?? plain();
canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
canvas.addEventListener("webglcontextrestored", () => { draw = webgl(); wake(); });

/* Moving */

let scene = null;
let box = { left: 0, top: 0, width: 0, height: 0 };
let time = 0; // seconds since the scene began
let last = 0;
let running = 0;
let awake = 0; // pictures still to draw after everything has settled
let paused = false;
const pointer = { x: 0, y: 0, here: false };

const area = () => ({ w: box.width, h: box.height, small: innerWidth <= 900 });

function arrive() {
  for (const f of fields) now[f].set(goal[f]);
  vx.fill(0);
  vy.fill(0);
}

/** Lays the current scene out again: after a resize, or when a demo has changed. */
export function refresh() {
  if (!scene) return;
  box = scene.frame.getBoundingClientRect();
  scene.layout(area());
  scene.tick?.(calm() ? 1e4 : time, 0);
  if (calm()) arrive();
  wake();
}

/** Starts a scene. Dots go to the goal that is nearest from left to right, so that they sweep across together. */
export function show(next) {
  const first = !scene;
  const before = box;
  scene = next;
  box = scene.frame.getBoundingClientRect();
  time = 0;
  scene.layout(area());
  scene.tick?.(calm() ? 1e4 : 0, 0);
  if (first || calm()) {
    arrive();
    if (!calm()) now.a.fill(0);
  } else {
    const [dx, dy] = [before.left - box.left, before.top - box.top];
    // Position and number packed into one value: sorting plain numbers is many times faster.
    const order = (x, y) => Float64Array.from({ length: N }, (_, i) => Math.round((x[i] + y[i] * 0.2 + 5000) * 16) * 16384 + i).sort().map((key) => key % 16384);
    const from = order(now.x, now.y);
    const to = order(goal.x, goal.y);
    for (const list of [...fields.map((f) => now[f]), vx, vy]) {
      const old = list.slice();
      const shift = list === now.x ? dx : list === now.y ? dy : 0;
      for (let k = 0; k < N; k++) list[to[k]] = old[from[k]] + shift;
    }
  }
  wake();
}

const tones = ["size", "r", "g", "b", "a"].map((f) => [now[f], goal[f]]);
let turn = false;
function move(hold) {
  const { x, y } = now;
  const { x: tx, y: ty } = goal;
  const push = pointer.here && !scene.still;
  const px = pointer.x - box.left;
  const py = pointer.y - box.top;
  const reach = 90;
  let most = 0;
  for (let i = 0; i < N; i++) {
    let gx = tx[i];
    let gy = ty[i];
    if (push) {
      const dx = gx - px;
      const dy = gy - py;
      const d = dx * dx + dy * dy;
      if (d < reach * reach && d > 0.01) {
        const far = Math.sqrt(d);
        const by = ((1 - far / reach) ** 2 * 60) / far;
        gx += dx * by;
        gy += dy * by;
      }
    }
    vx[i] = (vx[i] + (gx - x[i]) * pull[i]) * 0.8;
    vy[i] = (vy[i] + (gy - y[i]) * pull[i]) * 0.8;
    x[i] += vx[i] + (gx - x[i]) * hold;
    y[i] += vy[i] + (gy - y[i]) * hold;
    const speed = Math.abs(vx[i]) + Math.abs(vy[i]);
    if (speed > most) most = speed;
  }
  // Colours can change at half the rate without anyone noticing.
  if ((turn = !turn)) {
    for (const [is, to] of tones) {
      for (let i = 0; i < N; i++) {
        const gap = to[i] - is[i];
        is[i] += gap * 0.19;
        if (gap > most) most = gap;
        else if (-gap > most) most = -gap;
      }
    }
  }
  return most;
}

let owed = 0;
function picture(at) {
  // The browser may time this picture slightly before the moment it was asked for.
  const gap = Math.min(0.05, Math.max(0, (at - last) / 1000));
  last = at;
  box = scene.frame.getBoundingClientRect();
  let busy = false;
  if (!calm()) {
    const held = paused && scene.endless;
    if (!held) time += gap;
    busy = (scene.tick?.(time, held ? 0 : gap) ?? false) && !held;
    owed = Math.min(3, owed + gap * 60);
    let most = 0;
    for (; owed >= 1; owed--) most = move(Math.min(0.22, Math.max(0, time - 0.9) * 0.12));
    if (most > 0.03) busy = true;
  } else if (scene.follows) {
    scene.tick(1e4, 0);
    arrive();
  }
  const dpr = Math.min(2, devicePixelRatio || 1);
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  draw(w, h, dpr, box.left, box.top);
  if (busy) awake = 12;
  running = awake-- > 0 ? requestAnimationFrame(picture) : 0;
}

export function wake() {
  awake = 12;
  if (running || !scene) return;
  last = performance.now();
  running = requestAnimationFrame(picture);
}

export function pause(stop) {
  paused = stop;
  wake();
}

addEventListener("pointermove", (event) => {
  pointer.here = event.pointerType === "mouse";
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  if (pointer.here) wake();
}, { passive: true });
document.documentElement.addEventListener("pointerleave", () => { pointer.here = false; wake(); });
