// Joins the facts in profile.json with the website's own words in site.json.
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function words({ site, profile }) {
  // Words filed under a company belong to the first job there. A later one can have its own under "Company, Role".
  const { jobs } = site.work;
  const experience = profile.experience.map((entry, i, all) => {
    const own = jobs[`${entry.company}, ${entry.role}`] ?? (all.findLastIndex((e) => e.company === entry.company) === i ? jobs[entry.company] : undefined);
    return { entry, own, name: entry.company, about: own?.result ?? entry.role };
  });
  const projects = profile.projects.map((p) => {
    const entry = { ...p, slug: slug(p.slug) };
    const own = site.projects.each[entry.slug];
    return { entry, own, name: entry.name, about: own?.about ?? entry.description };
  });
  return { experience, projects };
}
