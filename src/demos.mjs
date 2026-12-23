// The controls of each project's demo. The picture itself is drawn by src/js/<slug>.js.
import { PATTERNS, QUESTIONS, RULES } from "./js/data.js";

const choices = (name, items, key, on) =>
  `<div class="choices" role="group" aria-label="${name}">${items.map((text, i) => `<button type="button" aria-pressed="${i === on}" data-${key}="${i}">${text}</button>`).join("")}</div>`;

export const demos = {
  viaggio: `
    <label for="radius">Within <output id="km">1 km</output></label>
    <input id="radius" type="range" min="0.3" max="3" step="0.1" value="1">
    <button type="button" class="keys">Arrow keys move the search point</button>
    <p id="near" aria-live="polite">Loading the map…</p>
    <ol></ol>
    <small>Real places in Mumbai, from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.</small>`,

  "knowledge-platform": `
    ${choices("Ask a question", QUESTIONS.map((q) => q.text), "q", 0)}
    <div class="answer" aria-live="polite"></div>
    <small>Sample documents and answers.</small>`,

  cloudvault: `
    <div class="choices" role="group" aria-label="Upload route"><button type="button" aria-pressed="true" data-route="direct">CloudVault’s way</button><button type="button" aria-pressed="false" data-route="server">The usual way</button></div>
    <ol class="steps"></ol>
    <p class="act"><button type="button" class="go">Send a 12 MB PDF</button><span class="load">Through the server: <b>0 MB</b></span></p>`,

  symlinks: `
    <div class="choices" role="group" aria-label="Rules, first match wins">${RULES.map((r, i) => `<label><input type="checkbox" checked data-rule="${i}">${r.label} go to ${r.folder}</label>`).join("")}</div>
    <p class="act"><button type="button" class="go">Tidy up</button><button type="button" class="dry">Dry run</button></p>
    <p class="said" aria-live="polite"></p>
    <small>10,000 made-up files. A bigger dot is a bigger file.</small>`,

  expenseease: `
    ${choices("Spending pattern", PATTERNS.map((p) => p.label), "p", 0)}
    <p class="finding" aria-live="polite"></p>
    <small>Months 1 to 6 are made-up spending. Both forecasts were measured in the project’s benchmark.</small>`,
};
