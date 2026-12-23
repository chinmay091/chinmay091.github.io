// Builds the site into dist/. No dependencies: `node build.mjs`.
//
// Facts come from the SSH portfolio's profile.json, so both stay in step.
// Wording that only the website needs is in content/site.json.
// PROFILE=path/to/profile.json builds from a local copy instead.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { card } from "./src/card.mjs";
import { check } from "./src/check.mjs";
import { page } from "./src/page.mjs";

function parse(text, name) {
  try { return JSON.parse(text); } catch (error) { throw new Error(`${name} is not valid JSON, often a missing or extra comma: ${error.message}`); }
}
const json = async (path) => parse(await readFile(new URL(path, import.meta.url), "utf8"), path);

async function loadProfile(url) {
  if (process.env.PROFILE) return parse(await readFile(process.env.PROFILE, "utf8"), process.env.PROFILE);
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return parse(await response.text(), "profile.json");
}

const site = await json("content/site.json");
const treks = await json("src/treks.json");
const profile = await loadProfile(site.profile);
for (const warning of check({ profile, site })) console.warn(`Note: ${warning}`);

const dist = new URL("dist/", import.meta.url);
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await cp(new URL("public/", import.meta.url), dist, { recursive: true });
await cp(new URL("src/style.css", import.meta.url), new URL("style.css", dist));
await cp(new URL("src/js/", import.meta.url), new URL("js/", dist), { recursive: true });
await writeFile(new URL("index.html", dist), page({ site, profile, treks }));
await writeFile(new URL("card.txt", dist), card({ site, profile }));
console.log(`Built dist/ with ${profile.projects.length} projects and ${site.photos.length} photos`);
