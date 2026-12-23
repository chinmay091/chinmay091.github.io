// Finds mistakes in the content before they reach the page. A build that stops here changes nothing online.
const NEEDED = { experience: ["company", "role", "dates"], projects: ["slug", "name", "description"], education: ["school", "degree"], skills: ["group"] };
const LISTS = { experience: ["points", "stack"], projects: ["stack", "metrics", "architecture"], skills: ["items"] };
const LINKS = { projects: ["repo", "live_url"] };

export function check({ profile, site }) {
  const wrong = [];
  for (const [part, needed] of Object.entries(NEEDED)) {
    (profile[part] ?? []).forEach((entry, i) => {
      const say = (text) => wrong.push(`${part}, entry ${i + 1} (${entry.name ?? entry.company ?? entry.school ?? entry.group ?? "no name"}): ${text}`);
      for (const field of needed) if (typeof entry[field] !== "string" || !entry[field].trim()) say(`"${field}" is missing`);
      for (const field of LISTS[part] ?? []) if (entry[field] !== undefined && !Array.isArray(entry[field])) say(`"${field}" has to be a list, like ["one", "two"]`);
      for (const field of LINKS[part] ?? []) if (entry[field] && !/^https?:\/\//.test(entry[field])) say(`"${field}" has to start with https://`);
    });
  }
  for (const part of ["experience", "projects"]) if (!profile[part]?.length) wrong.push(`${part}: there has to be at least one entry`);
  if (wrong.length) throw new Error(`profile.json needs a correction:\n  ${wrong.join("\n  ")}`);

  // Words for something that no longer exists do no harm, but they usually mean a spelling mistake.
  const jobs = new Set(profile.experience.flatMap((e) => [e.company, `${e.company}, ${e.role}`]));
  const projects = new Set(profile.projects.map((p) => p.slug.toLowerCase()));
  return [
    ...Object.keys(site.work.jobs).filter((key) => !jobs.has(key)).map((key) => `content/site.json has words for the job "${key}", which is not in profile.json`),
    ...Object.keys(site.projects.each).filter((key) => !projects.has(key)).map((key) => `content/site.json has words for the project "${key}", which is not in profile.json`),
  ];
}
