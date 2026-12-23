# chinmay091.github.io

My portfolio website. While it loads, a dot draws a circle, which tilts and becomes the ring of a planet made of 10,000 dots. As you scroll, the same dots become the picture for each job and a working demo for each project. Drag the ring on the right, or click a name beside it, to go to any section. The loading screen is part of `src/js/planet.js`. It plays once per visit, and any click, key or scroll skips it.

It is plain HTML, CSS and JavaScript that draws with WebGL directly. There is nothing to install.

```
node build.mjs                           # writes the site to dist/
python -m http.server 8000 -d dist       # then open http://localhost:8000
```

## Adding a job or a project

No code changes are needed. Everything is in [`data/profile.json` of ssh-portfolio](https://github.com/chinmay091/ssh-portfolio/edit/main/data/profile.json), which both portfolios read.

1. Copy the block of an existing job or project, paste it at the top of its list (latest first) and change the words. Mind the comma between two blocks.
2. Commit it.
3. Here, open **Actions → Deploy → Run workflow**. Without this step the website updates overnight.

| | Needed | Optional |
| --- | --- | --- |
| Job | `company`, `role`, `dates` | `location`, `points`, `stack` |
| Project | `slug` (its short name: lowercase, `-` between words), `name`, `description` | `repo`, `live_url`, `stack`, `metrics`, `architecture` |

The page does the rest: the lists, the slider, the counts ("Three roles so far") and a picture made from its `stack`. If something is missing or mistyped, the build stops, names the entry, and the site that is online stays as it is.

**Nicer words.** A new entry shows its facts from `profile.json`. For a headline, text and figures like the other entries have, add a block under its company or `slug` in `content/site.json`. With two jobs at one company, file the newer one under `"Company, Role"`.

## Changing the rest

| To change | Edit |
| --- | --- |
| Jobs, projects, skills, education, contact details | `data/profile.json` in [ssh-portfolio](https://github.com/chinmay091/ssh-portfolio). Both portfolios use it. |
| Job and project summaries, which roles you want, chapter introductions, how skills are named, photos | `content/site.json` here |

**Photos.** Put them in `public/photos/` and list them in `content/site.json`. The gallery appears once there is at least one:

```json
"photos": [
  { "src": "photos/ratangad.jpg", "alt": "What the photo shows", "caption": "Ratangad", "width": 1600, "height": 1067 }
]
```

**Résumé.** Put the PDF in `public/` and set `profile.resume` in `profile.json` to its address. The link appears by itself.

**Treks.** Add the name and position to `scripts/treks.py` and run it.

**A demo for a new project** is the one thing that takes code. Add its controls to `src/demos.mjs`, its colours to `src/js/palette.js` and a scene to `src/js/`, listed in `src/js/main.js`.

## In a terminal

`curl -L chinmay091.github.io/card.txt` prints the portfolio with a small planet. `src/card.mjs` writes it at every build from the same content, so it needs no care of its own. Contact shows the command. Once `meta.ssh_host` is set in `profile.json`, Contact shows `ssh <host>` instead.

## How the dots work

`src/js/dots.js` moves and draws them. A scene only says where each dot should be; the engine flies them there, matches old places to new ones, and stops drawing once everything is still. Visitors who prefer less motion see the finished pictures, and without JavaScript the page is still complete text.

## Publishing

`.github/workflows/deploy.yml` builds and publishes on every push to `main`, and once a day. If a build fails, the site that is already online stays.

GitHub turns the daily run off after 60 days without a commit here, and sends an email about it. To bring it back, open **Actions → Deploy** and choose **Enable workflow**. **Run workflow** beside it publishes right away.

## Where the data comes from

- `scripts/treks.py` works out the outline of each trek from Copernicus elevation data.
- `scripts/places.py` collects the Mumbai places and coastline from OpenStreetMap.
- The font is Anek Latin by Ek Type, under the licence in `public/fonts/OFL.txt`.

Their output is in the repository, so the scripts only need running again to change the view or the area.
