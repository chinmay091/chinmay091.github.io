# chinmay@chinmay — Terminal Portfolio

A static, **zero-build-step** portfolio for **Chinmay Shinde** (Backend Software Engineer).
Plain HTML + CSS + vanilla ES6 JavaScript. No React, no Three.js, no bundler, no build step.

The site **is** a terminal: an edge-to-edge, interactive `visitor@chinmay:~$` shell in a warm
amber CRT theme (with `green` and `ice` phosphor themes via `theme <name>`), rendered live from
**`data/portfolio.json`** — the single source of truth. 48 commands cover the full profile
(experience, projects with ASCII architecture diagrams, skills, metrics, `git log` career
timeline, `ask` keyword search) plus client-side developer utilities (`uuid`, `base64`, `hash`,
`jwt`, `json`, `http`, `epoch`) and live lookups (`ip`, `dns`, `weather`, `define`, `ping`).

## File map

```
My_portfolio/
├── index.html            # page shell (top bar, chips, scroll area, bottom bar)
├── styles.css            # warm orange/amber CRT theme (+ green / ice themes)
├── app.js                # terminal runtime — command registry drives help + Tab
├── Chinmay_Shinde_Resume.pdf   # resume — served at /Chinmay_Shinde_Resume.pdf
├── data/
│   └── portfolio.json    # ★ ALL site content — edit this file
├── card.txt              # 80-column ASCII business card (for curl)
└── api/
    └── projects.json     # compact project summary (for curl / API consumers)
```

## Editing your resume (the only file you ever touch)

Open `data/portfolio.json` and edit the values. Hard rules:

- **Keep it valid JSON** — no comments, no trailing commas, double quotes only.
  Paste into https://jsonlint.com before committing if unsure.
- **Strings** in double quotes. Long text (summaries, bullet points) is one string each.
- **Lists** are JSON arrays: `experience`, `projects`, `skills`, `education`, `extracurriculars`, `metrics`.
  To add a job/project, copy one object, change its fields, and keep the commas right.

Field guide:

| Key | What it controls |
| --- | --- |
| `meta.site_url` | Base URL referenced in `card.txt` / static CLI files |
| `profile` | Name, role, summary, location, `availability` (green status line), `resume` (path to the resume PDF used by the `resume` command), contact info |
| `metrics` | The `metrics` command + `chinmay` highlights |
| `experience[]` | `company`, `role`, `location`, `dates`, `points[]` — `exp` + `git log` commands |
| `projects[]` | `slug` (lowercase, used by `project <slug>`), `name`, `description`, `repo` (GitHub URL, opens in a new tab), `stack[]`, `metrics[]`, `architecture[]` (one string per diagram line) |
| `skills[]` | `group` + `items[]` — `skills` + `htop` table |
| `education[]` / `extracurriculars[]` | `git log` timeline + `ask` search corpus |

Everything updates automatically on the next page load — no JS/HTML changes, no redeploy
beyond pushing the file.

### Keeping the CLI files in sync (optional)

`card.txt` and `api/projects.json` are static snapshots for people who `curl` the site
from a real terminal. If you change contact details or metrics, mirror the same edits
into those two files:

```
curl -s https://chinmay091.github.io/card.txt
curl -s https://chinmay091.github.io/api/projects.json
curl -s https://chinmay091.github.io/data/portfolio.json
```

## Local preview

Browsers block `fetch()` on `file://`, so serve the folder over HTTP:

```
python -m http.server 8000
# or: npx serve
```

Open http://localhost:8000.

## Deploy — GitHub Pages

1. Create a repo named **`chinmay091.github.io`** (or any repo + Pages from a branch/folder).
2. Push the contents of this folder to the repo root.
3. In the repo: **Settings → Pages → Deploy from a branch → `main` / (root)**.
4. Live at `https://chinmay091.github.io` within a minute or two.

No build settings, no framework — GitHub Pages serves it as-is.

## Deploy — Vercel

1. Push this folder to a GitHub repo (any name).
2. https://vercel.com → **Add New → Project** → import the repo.
3. Vercel auto-detects **Framework: None** — leave it, and confirm:
   - Build Command: *(empty)*
   - Output Directory: *(empty / root)*
4. Deploy. Done — same files, same behavior.

## Command cheat sheet (48 total — type `help` in the terminal for the full grid)

```
profile    whoami  chinmay  contact  resume  github  exp
projects   project <slug>  skills  htop  metrics  git log [--full]  ask "<query>"
utils      uuid  base64  hash  json  jwt  http  epoch  date  time
           calendar  countdays  uppercase  lowercase  capitalize  reverse
           sysinfo  uptime  history  theme <amber|green|ice>
network    ip  dns  weather  define  ping
fun        matrix  coin  dice  rps  timer  stopwatch  ascii  reset  shutdown  clear
```

Ergonomics: **Tab** autocomplete (auto-generated from the command registry) · **↑/↓** history ·
**Ctrl+L** clear · **Ctrl+C** cancel timers/stopwatch/matrix · click anywhere in the terminal to
focus the prompt · tap the quick-command chips above the prompt (mobile-friendly).
