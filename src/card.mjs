// The portfolio for a terminal: `curl -L chinmay091.github.io/card.txt`.
// Plain ASCII plus colours that read well on dark and light terminals, at most 78 columns wide.
import { words } from "./words.mjs";

const WIDTH = 78;
const paint = (code, text) => (text.trim() ? `\x1b[${code}m${text}\x1b[0m` : text);
const BOLD = "1", QUIET = "2", KEY = "38;5;99", RING = "38;5;173";
const SPHERE = ["38;5;141", "38;5;141", "38;5;140", "38;5;140", "38;5;175", "38;5;174", "38;5;174", "38;5;209", "38;5;209"];

// Windows terminals often misread anything beyond ASCII.
const SIGNS = { "–": "-", "—": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "→": "->", "×": "x", "·": "|", "…": "..." };
const ascii = (text) => String(text).replace(/[–—’‘“”→×·…]/g, (c) => SIGNS[c]).normalize("NFKD").replace(/[^\x20-\x7e]/g, "");

function wrap(text, width) {
  const lines = [""];
  for (const word of ascii(text).split(" ")) {
    if (lines.at(-1) && lines.at(-1).length + 1 + word.length > width) lines.push("");
    lines[lines.length - 1] += (lines.at(-1) ? " " : "") + word;
  }
  return lines;
}

// A lit ball with a tilted ring, one character at a time. A row is as high as two columns are wide.
function planet() {
  const [COLS, ROWS, BALL, TILT] = [31, 9, 4.3, -0.36];
  return Array.from({ length: ROWS }, (_, row) => Array.from({ length: COLS }, (_, col) => {
    const [x, y] = [(col - (COLS - 1) / 2) / 2, row - (ROWS - 1) / 2];
    const along = x * Math.cos(TILT) + y * Math.sin(TILT);
    const across = y * Math.cos(TILT) - x * Math.sin(TILT);
    const far = Math.hypot(along, across / 0.24);
    const ring = far > 5.5 && far < 7.9;
    const ball = Math.hypot(x, y) < BALL;
    if (ring && (across > 0 || !ball)) return paint(RING, far < 6.7 ? "=" : "-");
    if (!ball) return " ";
    const light = (Math.sqrt(BALL ** 2 - x * x - y * y) * 0.6 - x * 0.45 - y * 0.6) / BALL;
    return paint(SPHERE[row], ".:-=+*#%@"[Math.max(0, Math.min(8, Math.floor(light * 9)))]);
  }).join(""));
}

export function card({ site, profile }) {
  const me = profile.profile;
  const short = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const { experience, projects } = words({ site, profile });
  const facts = [["Email", me.contact.email], ["LinkedIn", short(me.contact.linkedin)], ["GitHub", short(me.contact.github)], ["Website", short(site.url)]];
  const beside = [
    paint(BOLD, ascii(me.name)), ...wrap(`${me.role}, ${me.location}`, 44), ...wrap(site.open, 44), "",
    ...facts.map(([key, value]) => paint(KEY, key.padEnd(10)) + ascii(value)),
  ];
  const art = planet();
  const top = Array.from({ length: Math.max(art.length, beside.length) }, (_, i) => `${art[i] ?? " ".repeat(31)}   ${beside[i] ?? ""}`);

  const name = Math.min(24, Math.max(...[...experience, ...projects].map((e) => ascii(e.name).length)) + 3);
  const list = (title, entries) => ["", paint(BOLD, title), ...entries.flatMap((e) => {
    const lines = wrap(e.about, WIDTH - 2 - name);
    const long = ascii(e.name).length >= name; // then the text starts below the name
    return [...(long ? [`  ${paint(KEY, ascii(e.name))}`] : []), ...lines.map((line, i) => `  ${i || long ? " ".repeat(name) : paint(KEY, ascii(e.name).padEnd(name))}${line}`)];
  })];
  const ssh = profile.meta?.ssh_host;
  const last = [`The same with demos to play with: ${short(site.url)}`, ssh ? `There is more behind: ssh ${ssh}` : profile.meta?.source_url ? `This portfolio also speaks SSH, in Go: ${short(profile.meta.source_url)}` : ""];
  return `\n${[...top, "", ...wrap(site.about, WIDTH), ...list("WORK", experience), ...list("PROJECTS", projects), "", ...last.filter(Boolean).map((line) => paint(QUIET, ascii(line)))].map((line) => line.trimEnd()).join("\n")}\n\n`;
}
