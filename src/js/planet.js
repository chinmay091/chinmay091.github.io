// The opening: a planet with a ring. It turns by itself, and can be dragged round.
// It is also the loading screen: a dot draws the ring as a circle, then the ring tilts,
// widens and moves into place while the planet grows inside it.
import { calm } from "./calm.js";
import { N, goal, jump, refresh, rgb, wake } from "./dots.js";
import { PALETTE } from "./palette.js";

const BODY = 6200; // dots on the planet; the rest are the ring
const LANES = 16;
const [PITCH, ROLL] = [0.36, 0.3]; // seen from a little above, leaning to one side
const LIGHT = [-0.56, 0.58, 0.59];
const BANDS = ["#ff6f91", "#ff9478", "#ffd08a", "#ff7a6b", "#ffb59c", "#c79bff", "#a9a4ff"].map(rgb);

const [DRAW, TILT] = [1.35, 1.25]; // seconds of the loading screen
const TURN = Math.PI * 2;

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const bright = (x, y, z) => x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];

export function hero(step) {
  const sand = rgb(PALETTE.hero.dot);
  // Every dot as a direction from the middle, before turning.
  const [ax, ay, az] = [0, 1, 2].map(() => new Float32Array(N));
  const colour = new Float32Array(N * 3);
  for (let i = 0; i < BODY; i++) {
    const up = 1 - ((i + 0.5) / BODY) * 2;
    const round = i * 2.39996;
    const wide = Math.sqrt(1 - up * up);
    [ax[i], ay[i], az[i]] = [Math.cos(round) * wide, up, Math.sin(round) * wide];
    const wave = 0.05 * Math.sin(round * 3 + up * 9) + 0.035 * Math.sin(round * 7 - up * 14);
    const storm = Math.hypot((az[i] - 0.86) * 0.8, ax[i] - 0.38, (up + 0.33) * 1.7) < 0.24;
    const at = Math.min(0.999, Math.max(0, (up + 1) / 2 + wave)) * (BANDS.length - 1);
    const [low, high] = [BANDS[at | 0], BANDS[(at | 0) + 1]];
    for (let c = 0; c < 3; c++) colour[i * 3 + c] = storm ? sand[c] : mix(low[c], high[c], (at % 1) ** 2);
  }
  const lanes = Array.from({ length: LANES }, (_, k) => 1.38 + k * 0.048 + (k > 9 ? 0.09 : 0));
  for (let i = BODY; i < N; i++) {
    const wide = lanes[i % LANES];
    const round = (((i - BODY) / LANES) | 0) / ((N - BODY) / LANES) * Math.PI * 2 + (i % LANES) * 0.7;
    [ax[i], az[i]] = [Math.cos(round) * wide, Math.sin(round) * wide];
    for (let c = 0; c < 3; c++) colour[i * 3 + c] = sand[c];
  }

  let cx, cy, radius;
  let end = 1e5; // the ring fades out before it reaches the names on the slider
  let aim = 0; // how far round it should be, and is
  let spin = 0;
  let held = null;
  let clock = DRAW + TILT; // of the loading screen; at the end unless open() starts it
  let loaded = true;
  let reveal = null;
  let middle;

  const grip = Object.assign(document.createElement("div"), { className: "globe" });
  step.append(grip);
  grip.addEventListener("pointerdown", (event) => { held = event.clientX; grip.setPointerCapture(event.pointerId); });
  grip.addEventListener("pointermove", (event) => {
    if (held === null) return;
    aim += (event.clientX - held) / radius;
    held = event.clientX;
    calm() ? refresh() : wake();
  });
  for (const end of ["pointerup", "pointercancel"]) grip.addEventListener(end, () => { held = null; });

  const edge = (selector, side) => step.querySelector(selector).getBoundingClientRect()[side] - step.getBoundingClientRect()[side === "right" ? "left" : "top"];
  return {
    /** Starts the loading screen. Resolves when the page may appear: near the end, or at any click, key or scroll. */
    open(ready) {
      clock = 0;
      loaded = false;
      ready.then(() => { loaded = true; });
      return new Promise((done) => {
        const events = ["pointerdown", "wheel", "keydown", "scroll"];
        reveal = () => {
          for (const event of events) removeEventListener(event, skip);
          reveal = null;
          done();
        };
        const skip = () => { loaded = true; clock = Math.max(clock, DRAW); reveal?.(); };
        for (const event of events) addEventListener(event, skip, { passive: true });
      });
    },
    frame: step,
    still: true,
    endless: true,
    layout({ w, h, small }) {
      const top = small ? edge(".open", "bottom") + 22 : edge("h1", "bottom") + 24;
      const bottom = h - (small ? 76 : 24);
      cx = small ? w / 2 : w * (innerWidth > 1180 ? 0.61 : 0.69);
      end = innerWidth > 1180 ? w - 165 : 1e5;
      cy = (top + bottom) / 2;
      middle = [w / 2, innerHeight / 2, Math.min(96, Math.max(58, Math.min(w, innerHeight) * 0.13))];
      radius = Math.max(40, Math.min(((bottom - top) / 2) * 0.9, small ? w * 0.3 : cx - edge("#top > p", "right") - 30));
      Object.assign(grip.style, { left: `${cx - radius}px`, top: `${cy - radius}px`, width: `${radius * 2}px`, height: `${radius * 2}px` });
    },
    tick(t, gap) {
      if (!t && !reveal) clock = DRAW + TILT; // shown again later, after leaving halfway
      if (reveal && !document.documentElement.classList.contains("intro")) {
        clock = DRAW + TILT; // the page has already appeared, for example in a background tab
        reveal();
      }
      if (loaded || clock < DRAW * 0.8) clock += gap; // the last part waits for the page
      const opening = clock < DRAW + TILT;
      const drawn = smooth(clock / DRAW);
      const set = smooth((clock - DRAW) / TILT); // 0 is the circle, 1 the planet
      const grown = radius * smooth((clock - DRAW - 0.15) / (TILT - 0.15));
      if (clock > DRAW + TILT * 0.4) reveal?.();
      if (set > 0) aim += gap * (0.14 + (1 - set) * 1.6);
      spin = calm() ? aim : spin + (aim - spin) * 0.12;
      const [pitch, roll] = [mix(Math.PI / 2, PITCH, set), ROLL * set];
      const [cp, sp, cr, sr] = [Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
      const [mx, my] = [mix(middle[0], cx, set), mix(middle[1], cy, set)];
      const turns = lanes.map((wide) => spin * 1.5 * wide ** -1.5).concat(spin).map((by) => [Math.cos(by), Math.sin(by)]);
      const dot = Math.max(1.5, radius * 0.0125);
      for (let i = 0; i < N; i++) {
        const body = i < BODY;
        const [c, s] = turns[body ? LANES : i % LANES];
        const x0 = ax[i] * c + az[i] * s;
        const z0 = az[i] * c - ax[i] * s;
        const y0 = ay[i] * cp - z0 * sp;
        const z = z0 * cp + ay[i] * sp;
        const x = x0 * cr - y0 * sr;
        const y = x0 * sr + y0 * cr;
        const light = bright(x, y, z);
        let alpha, size;
        let far = grown;
        if (body) {
          const lit = Math.max(0, light);
          alpha = z < 0 || !grown ? 0 : Math.min(1, z * 7) * (0.1 + 0.9 * lit ** 0.6);
          size = dot * (0.8 + 0.75 * lit);
        } else {
          const wide = lanes[i % LANES];
          far = mix((middle[2] + ((i % LANES) - LANES / 2) * 0.16) / wide, radius, set);
          const cover = (grown / far) ** 2;
          const behind = z < 0 && x * x + y * y < cover;
          const shaded = light < 0 && x * x + y * y + z * z - light * light < cover; // in the planet's shadow
          alpha = behind ? 0 : shaded ? 0.1 : 0.8;
          size = dot * 0.72;
          if (!set) {
            const along = (Math.atan2(az[i], ax[i]) / TURN + 1.25) % 1; // clockwise from the top
            alpha = along <= drawn ? 0.8 : 0.07;
            size = 1.5;
          }
        }
        goal.x[i] = mx + x * far;
        goal.y[i] = my - y * far;
        goal.size[i] = size;
        goal.a[i] = alpha * Math.min(1, Math.max(0, (end - goal.x[i]) / 170));
        goal.r[i] = colour[i * 3];
        goal.g[i] = colour[i * 3 + 1];
        goal.b[i] = colour[i * 3 + 2];
        if (opening) jump(i);
      }
      if (clock < DRAW + 0.2) {
        // The dot that draws the circle: the first one of the planet, still at its pole.
        const at = (drawn - 0.25) * TURN;
        goal.x[0] = mx + Math.cos(at) * middle[2];
        goal.y[0] = my + Math.sin(at) * middle[2];
        goal.size[0] = clock < DRAW ? 11 : 0;
        goal.a[0] = 1;
        jump(0);
      }
      return step.getBoundingClientRect().bottom > 0;
    },
  };
}
