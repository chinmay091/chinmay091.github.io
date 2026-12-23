// Dots: spending. All 10,000 are shared out between the bars.
import { N, put, refresh, rgb } from "./dots.js";
import { PATTERNS } from "./data.js";
import { PALETTE } from "./palette.js";
import { label } from "./label.js";

const number = (n) => Math.round(n).toLocaleString("en-US");

export default function expenseease(step, over, field) {
  const { dot, mark } = PALETTE.expenseease;
  const [ink, light] = [rgb(dot), rgb(mark)];
  const finding = step.querySelector(".finding");
  const buttons = [...step.querySelectorAll("[data-p]")];
  const names = ["1", "2", "3", "4", "5", "6", "Old model", "Average"].map((name) => label(over, name, "middle"));
  const values = [label(over, "", "middle big"), label(over, "", "middle big")];
  let shown = 0;

  function layout({ w, h, small }) {
    const p = PATTERNS[shown];
    const amounts = [...p.months, p.old, p.now];
    const most = Math.max(...amounts);
    const gap = w * 0.022;
    const unit = (w - gap * 9) / 9.6; // months are 1 wide, forecasts 1.8
    const [top, bottom] = [small ? 34 : 60, h - 34];
    let x = 0;
    const bars = amounts.map((amount, k) => {
      const wide = k < 6 ? unit : unit * 1.8;
      if (k === 6) x += gap * 2;
      const bar = { x, wide, tall: Math.max(4, (amount / most) * (bottom - top)) };
      names[k].at(x + wide / 2, bottom + 10);
      if (k > 5) {
        values[k - 6].textContent = number(amount);
        values[k - 6].at(x + wide / 2, bottom - bar.tall - (small ? 28 : 38));
      }
      x += wide + gap;
      return bar;
    });
    const area = bars.reduce((sum, b) => sum + b.wide * b.tall, 0);
    let i = 0;
    bars.forEach((bar, k) => {
      const share = k === 7 ? N - i : Math.round((N * bar.wide * bar.tall) / area);
      const pitch = Math.sqrt((bar.wide * bar.tall) / Math.max(1, share));
      const low = bar.tall < 12 * pitch; // a low bar gets full rows, so that its top is even
      const line = Math.max(1, low ? Math.ceil(share / Math.max(1, Math.round(bar.tall / pitch))) : Math.round(bar.wide / pitch));
      const rows = Math.max(1, Math.ceil(share / line));
      for (let n = 0; n < share && i < N; n++, i++) {
        const row = (n / line) | 0;
        const here = row === rows - 1 ? share - row * line : line; // the last row may have fewer, spread out
        put(i, bar.x + (((n % line) + 0.5) / here) * bar.wide, bottom - ((row + 0.5) / rows) * bar.tall, k === 6 ? light : ink, Math.max(1.5, pitch * 0.7), k < 6 ? 0.5 : 1);
      }
    });
  }

  function show(index) {
    shown = index;
    const p = PATTERNS[index];
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", i === index));
    finding.textContent = `Next month, the old model expected ${number(p.old)}. The weighted average says ${number(p.now)}.`;
    refresh();
  }
  buttons.forEach((b, i) => b.addEventListener("click", () => show(i)));
  show(0);
  return { frame: field, layout };
}
