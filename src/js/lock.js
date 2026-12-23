// The slider on the right. Click a name to go there, or drag the ring: it locks onto the nearest section.
// The names are ordinary links, so the keyboard and screen readers need nothing extra.
const rail = document.querySelector(".lock");
const thumb = rail.querySelector(".thumb");
const links = [...rail.querySelectorAll("a")];
const middle = (link) => link.parentElement.offsetTop + link.parentElement.offsetHeight / 2;

let current = -1; // where the page is; -1 is the opening, above the first section
let drag = null; // { y, moved, near }
let quiet = 0;

function set(at) {
  rail.classList.toggle("before", at < 0);
  thumb.style.setProperty("--at", `${middle(links[Math.max(0, at)])}px`);
}
const mark = (at) => links.forEach((link, i) => link.classList.toggle("on", i === at));

/** Called when the page has reached another section. */
export function lock(stop) {
  current = links.findIndex((link) => link.dataset.stop === stop);
  links.forEach((link, i) => (i === current ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current")));
  if (drag?.moved) return;
  mark(current);
  set(current);
  // Where there is no room for the names, the new one shows for a moment.
  rail.classList.add("say");
  clearTimeout(quiet);
  quiet = setTimeout(() => rail.classList.remove("say"), 1300);
}

rail.addEventListener("pointerdown", (event) => {
  if (event.button === 0) drag = { y: event.clientY, moved: false, near: current };
});
rail.addEventListener("pointermove", (event) => {
  if (!drag) return;
  if (!drag.moved) {
    if (Math.abs(event.clientY - drag.y) < 5) return;
    drag.moved = true;
    rail.setPointerCapture(event.pointerId);
    rail.classList.add("drag");
  }
  const places = links.map(middle);
  const y = Math.min(places.at(-1), Math.max(places[0], event.clientY - rail.getBoundingClientRect().top));
  drag.near = places.reduce((best, place, i) => (Math.abs(place - y) < Math.abs(places[best] - y) ? i : best), 0);
  // It is drawn towards each section, so that you feel where it will lock.
  thumb.style.setProperty("--at", `${places[drag.near] + (y - places[drag.near]) * 0.45}px`);
  rail.classList.remove("before");
  mark(drag.near);
});
function release(event) {
  if (!drag) return;
  const { moved, near } = drag;
  drag = null;
  if (!moved) return;
  rail.classList.remove("drag");
  if (event.type === "pointercancel") { mark(current); set(current); return; }
  set(near);
  // The click that ends a drag belongs to the drag, not to the link below the pointer.
  const swallow = (click) => { if (click.isTrusted) { click.preventDefault(); click.stopPropagation(); } };
  rail.addEventListener("click", swallow, { capture: true });
  setTimeout(() => rail.removeEventListener("click", swallow, { capture: true }), 60);
  links[near].click();
}
rail.addEventListener("pointerup", release);
rail.addEventListener("pointercancel", release);
new ResizeObserver(() => { if (!drag?.moved) set(current); }).observe(rail);
