import { pause, refresh, show, wake } from "./dots.js";
import { GROUNDS } from "./palette.js";
import { calls, contact, hobbies, patterns, rule, tools, workflow } from "./scenes.js";
import { hero } from "./planet.js";
import { lock } from "./lock.js";
import "./terminal.js";
import viaggio from "./viaggio.js";
import knowledge from "./knowledge-platform.js";
import cloudvault from "./cloudvault.js";
import symlinks from "./symlinks.js";
import expenseease from "./expenseease.js";

const MAKERS = { hero, workflow, calls, patterns, rule, viaggio, "knowledge-platform": knowledge, cloudvault, symlinks, expenseease, job: tools, project: tools, hobbies, contact };
const root = document.documentElement;
const colour = document.querySelector("meta[name=theme-color]");
const steps = [...document.querySelectorAll("[data-step]")];
const chapters = [...document.querySelectorAll("body > [data-tone], main > [data-tone]")];
const scenes = new Map(steps.map((step) => {
  const field = step.closest(".run")?.querySelector(".field");
  const over = document.createElement("div");
  field?.append(over);
  return [step, { over, field, scene: MAKERS[step.dataset.step](step, over, field) }];
}));
const phone = matchMedia("(max-width: 900px)");

function start(step, drawn) {
  const { over, field, scene } = scenes.get(step);
  if (field) {
    for (const other of field.children) other.classList.toggle("on", other === over);
    for (const stage of step.closest(".run")?.querySelectorAll(".stage") ?? []) stage.dataset.scene = step.dataset.step;
  }
  root.dataset.scene = step.dataset.step;
  lock(step.dataset.stop);
  if (!drawn) show(scene);
}

let ready = false; // false while the loading screen has the dots
let shown = null;
let next = null;
let timer = 0;
function look() {
  if (!ready) return;
  // On a phone, the browser's own bar takes the colour of the chapter below it.
  const tone = chapters.findLast((chapter) => chapter.getBoundingClientRect().top <= 32)?.dataset.tone ?? "dark";
  if (colour.content !== GROUNDS[tone].ground) colour.content = GROUNDS[tone].ground;
  let here = steps[0];
  for (const step of steps) {
    // On a phone the picture covers the top of the window, so a step counts once its text is below it.
    // A new chapter counts a little later, so that the last picture does not leave while it is in view.
    const line = step.classList.contains("aside") ? 0.72 : step.classList.contains("wide") ? 0.4 : phone.matches ? 0.3 : 0.55;
    if (step.getBoundingClientRect().top <= innerHeight * line) here = step;
  }
  if (here === next) return;
  next = here;
  clearTimeout(timer);
  // A short wait, so that jumping down the page does not start every scene on the way.
  timer = setTimeout(() => { if (next !== shown) start((shown = next)); }, shown ? 90 : 0);
}

let waiting = 0;
addEventListener("scroll", () => { waiting ||= requestAnimationFrame(() => { waiting = 0; look(); wake(); }); }, { passive: true });
new ResizeObserver(() => { look(); refresh(); }).observe(document.querySelector("#dots"));
new ResizeObserver(refresh).observe(document.body);
document.fonts.ready.then(refresh);
document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });

const stop = document.querySelector(".pause");
stop.addEventListener("click", () => {
  const paused = stop.classList.toggle("paused");
  stop.textContent = paused ? "Resume" : "Pause";
  pause(paused);
});

// The loading screen. The head of the page sets the class, once per visit.
if (root.classList.contains("intro") && scrollY === 0) {
  const { scene } = scenes.get(steps[0]);
  const enough = new Promise((done) => setTimeout(done, 2500));
  const open = scene.open(Promise.race([document.fonts.ready, enough]));
  show(scene);
  await open;
  start((shown = next = steps[0]), true);
}
root.classList.remove("intro");
ready = true;
look();
