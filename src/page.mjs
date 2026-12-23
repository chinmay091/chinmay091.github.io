import { demos } from "./demos.mjs";
import { GROUNDS, PALETTE } from "./js/palette.js";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
const name = (s) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const short = (url) => url.replace(/^https:\/\/(www\.)?/, "");
const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
const list = (items) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const given = (...parts) => parts.filter(Boolean).join(", ");
const count = (n) => COUNT[n] ?? String(n);

const colours = [
  ...Object.entries(GROUNDS).map(([tone, c]) => `[data-tone="${tone}"]{--ground:${c.ground};--ink:${c.ink}}`),
  ...Object.entries(PALETTE).map(([scene, c]) => `.stage[data-scene="${scene}"]{--panel:${c.panel};--ink:${c.ink};--mark:${c.mark}}${c.accent ? `[data-step="${scene}"]{--mark:${c.accent}}` : ""}`),
].join("\n");

const points = (items) => items?.length ? `<ul class="points">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "";
const more = (title, items, note = "") => !items?.length ? "" :
  `<details><summary>${title}</summary><ul>${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>${note && `<p>${esc(note)}</p>`}</details>`;

// Each chapter opens with a list of what is in it. The dots draw the line above the list.
const opener = (title, lead, rows, stop) => `<div class="step wide opener" data-step="rule" data-stop="${stop}">
  <h2>${esc(title)}</h2>
  <p class="lead">${esc(lead)}</p>
  <div class="rule"></div>
  <ol class="index">${rows.map((r) => `<li><a href="#${esc(r.id)}"><b>${esc(r.name)}</b><span>${esc(r.about)}</span><small>${esc(r.note)}</small></a></li>`).join("")}</ol>
</div>`;

// The text scrolls past; the picture beside it stays in place until the chapter ends.
const run = (first, steps) => `<div class="run">
<div class="rail under" aria-hidden="true"><div class="stage" data-scene="${esc(first)}"><div class="panel"></div></div></div>
${steps}
<div class="rail over"><div class="stage" data-scene="${esc(first)}"><div class="field"></div></div></div>
</div>`;

// The picture beside an entry: its own, or the one for everything without.
const jobScene = (own) => own?.scene in PALETTE ? own.scene : "job";
const projectScene = (entry) => entry.slug in demos ? entry.slug : "project";
const tools = (entry) => ` data-tools="${esc(JSON.stringify(entry.stack ?? []))}"`;

// Without words of its own in site.json, an entry shows its facts openly.
function job({ entry, id, own }) {
  return `<article class="step" id="${id}" data-step="${jobScene(own)}" data-stop="${id}"${tools(entry)}>
  <h3>${esc(entry.company)}</h3>
  <p class="where">${esc(entry.role)}<br>${esc(given(entry.dates, entry.location))}</p>
  ${own ? `<p class="lead">${esc(own.result)}</p>\n  <p>${esc(own.summary ?? "")}</p>\n  ${more("More about this job", entry.points)}` : points(entry.points)}
</article>`;
}

function skills(groups, words) {
  const each = groups.map(({ group, items }) => {
    const own = words[group] ?? { title: group, about: "" };
    // "AWS (Lambda, SQS)" is one skill with its parts in small print.
    const names = items.map((item) => {
      const [, name, parts] = item.match(/^(.*?)(?: \((.*)\))?$/);
      return `<li>${esc(name)}${parts ? ` <small>${esc(parts)}</small>` : ""}</li>`;
    });
    return `<div><h3>${esc(own.title)}</h3>${own.about ? `<p>${esc(own.about)}</p>` : ""}<ul>${names.join("")}</ul></div>`;
  });
  return `<div class="rows">${each.join("")}</div>`;
}

const past = (dates, title, where) => `<div><p>${esc(dates ?? "")}</p><h3>${esc(title)}</h3><p>${esc(where)}</p></div>`;

const codeAt = (url) => ({ "github.com": "Code on GitHub", "gitlab.com": "Code on GitLab" })[new URL(url).hostname] ?? "Code";

function project({ entry, id, own }) {
  const demo = demos[entry.slug];
  const links = [entry.live_url && link(entry.live_url, "See it live"), entry.repo && link(entry.repo, codeAt(entry.repo))].filter(Boolean);
  return `<article class="step" id="${id}" data-step="${projectScene(entry)}" data-stop="${id}"${demo ? "" : tools(entry)}>
  <h3>${esc(entry.name)}</h3>
  ${entry.stack?.length ? `<p class="where">${esc(entry.stack.join(", "))}</p>` : ""}
  <p class="lead">${esc(own ? own.title : entry.description)}</p>
  ${own ? own.text.map((t) => `<p>${esc(t)}</p>`).join("\n  ") : points(entry.metrics)}
  ${demo ? `<div class="demo">${demo}\n  </div>` : ""}
  ${own?.figures?.length ? `<dl class="figures">${own.figures.map(([value, label]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>` : ""}
  <div class="ends">${more("How it works", [...(entry.architecture ?? []), ...((own && entry.metrics) || [])])}${links.length ? `<p class="code">${links.join("")}</p>` : ""}</div>
</article>`;
}

function photos(items) {
  if (!items.length) return "";
  const each = items.map((p) => `<li><figure><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy"><figcaption>${esc(p.caption)}</figcaption></figure></li>`);
  return `<div class="step wide gallery" data-step="rule" data-stop="hobbies"><div class="rule"></div><ul class="photos" tabindex="0" aria-label="Trek photos">${each.join("")}</ul></div>`;
}

// A trek's outline, three times as steep as it is: 72 units wide for 3.6 km, and up to 49 high.
function peak(trek) {
  const [low, top] = [Math.min(...trek.outline), Math.max(...trek.outline)];
  const line = trek.outline.map((metres, i) => [i, +(48 - (metres - low) * 0.06).toFixed(1)]);
  return `<li><b>${esc(trek.name)}</b> <div><span style="--x:${((trek.outline.indexOf(top) / 72) * 100).toFixed(1)}%;--y:${(((top - low) * 0.06 + 1) / 49 * 100).toFixed(1)}%">${height(trek)}</span><svg viewBox="0 0 72 49" aria-hidden="true"><polyline points="${line.join(" ")}"/><polygon points="0,48 ${line.join(" ")} 72,48"/></svg></div></li>`;
}
const height = (trek) => `${(Math.round(Math.max(...trek.outline) / 10) * 10).toLocaleString("en-US")} m`;
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

export function page({ site, profile, treks }) {
  const me = profile.profile;
  const fullName = name(me.name);
  const { contact } = me;
  const about = `${me.role} in ${me.location.split(",")[0]}. ${site.about}`;
  const person = {
    "@context": "https://schema.org", "@type": "Person", name: fullName, jobTitle: me.role, url: site.url,
    email: `mailto:${contact.email}`, sameAs: [contact.github, contact.linkedin],
  };
  const resume = me.resume ? link(me.resume, "Résumé") : "";
  // Every section needs an address of its own, also with two jobs at one company or a project called "Work".
  const taken = new Set(["top", "work", "projects", "skills", "education", "hobbies", "contact", "dots", "near", "radius", "km"]);
  const address = (text) => {
    const base = slug(text) || "entry";
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    return id;
  };
  // Words filed under a company belong to the first job there. A later one can have its own under "Company, Role".
  const { jobs } = site.work;
  const experience = profile.experience.map((entry, i, all) => ({
    entry, id: address(entry.company),
    own: jobs[`${entry.company}, ${entry.role}`] ?? (all.findLastIndex((e) => e.company === entry.company) === i ? jobs[entry.company] : undefined),
  }));
  const projects = profile.projects.map((p) => {
    const entry = { ...p, slug: slug(p.slug) };
    return { entry, id: address(entry.slug), own: site.projects.each[entry.slug] };
  });
  const lead = (text, items) => text.replace("{count}", count(items.length));
  const played = projects.filter((p) => p.entry.slug in demos).length;
  const play = !played ? "" : played === projects.length ? " Each one has a small demo you can try." : ` ${count(played)} of them ${played > 1 ? "have" : "has"} a small demo you can try.`;
  const stops = [
    ["work", "Work"], ...experience.map((e) => [e.id, e.entry.company, 1]),
    ["projects", "Projects"], ...projects.map((p) => [p.id, p.entry.name, 1]),
    ["skills", "Skills"], ["education", "Education"], ["hobbies", "Hobbies", 1], ["contact", "Contact"],
  ];
  const rows = stops.reduce((sum, [, , part], i) => sum + (part ? 25 : i ? 39 : 32), 0);
  const ssh = profile.meta?.ssh_host;

  return `<!DOCTYPE html>
<html lang="en" data-tone="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${esc(fullName)}, ${esc(me.role)}</title>
<meta name="description" content="${esc(about)}">
<meta name="theme-color" content="${GROUNDS.dark.ground}">
<link rel="canonical" href="${esc(site.url)}">
<link rel="icon" href="favicon.svg">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(site.url)}">
<meta property="og:title" content="${esc(fullName)}, ${esc(me.role)}">
<meta property="og:description" content="${esc(about)}">
<meta property="og:image" content="${esc(site.url)}preview.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="fonts/anek-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
<style>
${colours}
</style>
<script>{
  const root = document.documentElement;
  root.className = "live";
  root.dataset.scene = "hero";
  // The loading screen, once per visit. It ends by itself even if something goes wrong.
  let seen;
  try { seen = sessionStorage.seen; sessionStorage.seen = 1; } catch {}
  if (!seen && !location.hash && !matchMedia("(prefers-reduced-motion: reduce)").matches && performance.getEntriesByType("navigation")[0]?.type !== "back_forward") {
    root.classList.add("intro");
    setTimeout(() => root.classList.remove("intro"), 7000);
  }
}</script>
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, "\\u003c")}</script>
<script type="module" src="js/main.js" onerror="document.documentElement.className = ''"></script>
</head>
<body>
<a class="skip" href="#work">Skip to work</a>
<nav class="lock" aria-label="Main" style="--rows:${rows}">
  <ol>${stops.map(([id, text, part]) => `<li${part ? ' class="part"' : ""}><a href="#${esc(id)}" data-stop="${esc(id)}" draggable="false"><span>${esc(text)}</span></a></li>`).join("")}</ol>
  <i class="thumb" aria-hidden="true"></i>
</nav>

<header class="step wide" id="top" data-tone="dark" data-step="hero" data-stop="">
  <h1>${esc(fullName)}</h1>
  <p>${esc(about)}</p>
  <p class="actions">${link("#work", "See my work")}${resume}${link("#contact", "Contact me")}</p>
  <p class="open">${esc(site.open)}</p>
  <p class="note"><span>Drag the planet to turn it.</span> <button type="button" class="pause">Pause</button></p>
</header>

<main>
<section id="work" data-tone="dark" data-part="work">
${opener("Work", lead(site.work.lead, experience), experience.map(({ entry, id, own }) => ({ id, name: entry.company, about: own?.result ?? entry.role, note: entry.dates })), "work")}
${run(jobScene(experience[0].own), experience.map(job).join("\n"))}
</section>

<section id="projects" data-tone="light" data-part="projects">
${opener("Projects", lead(site.projects.lead, projects) + play, projects.map(({ entry, id, own }) => ({ id, name: entry.name, about: own?.about ?? entry.description, note: (entry.stack ?? []).slice(0, 3).join(", ") })), "projects")}
${run(projectScene(projects[0].entry), projects.map(project).join("\n\n"))}
</section>

<section id="skills" data-tone="dark" data-part="skills">
<div class="step wide" data-step="rule" data-stop="skills">
  <h2>Skills</h2>
  <p class="lead">${esc(site.skills.lead)}</p>
  <div class="rule"></div>
  ${skills(profile.skills, site.skills.groups)}
</div>
<div class="step wide short" id="education" data-step="rule" data-stop="education">
  <h2>Education</h2>
  <div class="rule"></div>
  <div class="rows past">${profile.education.map((e) => past(e.dates, e.degree, e.school)).join("")}</div>
  ${profile.extracurriculars?.length ? `<h2 class="minor">Extracurricular</h2>
  <div class="rows past">${profile.extracurriculars.map((e) => past(e.dates, e.role, e.org)).join("")}</div>` : ""}
</div>

<div class="step wide aside" id="hobbies" data-step="hobbies" data-stop="hobbies">
  <h2 class="minor">Hobbies</h2>
  <p>${esc(list(profile.hobbies.map((h, i) => (i ? h.name.toLowerCase() : h.name))))}. ${count(treks.length)} treks so far, and many more to come.</p>
  <ul class="peaks">${treks.map(peak).join("")}</ul>
  <p class="small">Each height is the highest point of its outline in satellite data. Sharp summits can read a little low.</p>
</div>
${photos(site.photos)}
</section>
</main>

<footer class="step wide" id="contact" data-tone="light" data-part="contact" data-step="contact" data-stop="contact">
  <h2>Let’s talk</h2>
  <p class="lead">${esc(site.contact)}</p>
  <ul>
    <li><span>Email</span> ${link(`mailto:${contact.email}`, contact.email)}</li>
    <li><span>Phone</span> ${link(`tel:${contact.phone.replace(/\s/g, "")}`, contact.phone)}</li>
    <li><span>LinkedIn</span> ${link(contact.linkedin, short(contact.linkedin))}</li>
    <li><span>GitHub</span> ${link(contact.github, short(contact.github))}</li>
  </ul>
  ${ssh ? `<p>Prefer a terminal? <code>ssh ${esc(ssh)}</code></p>` : ""}
  <p class="credits">Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Elevation: produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>
</footer>
<canvas id="dots" aria-hidden="true"></canvas>
</body>
</html>
`;
}
