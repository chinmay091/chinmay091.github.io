// What the demos show. Used by the build for the controls, and by the demos themselves.

// `words` and `meaning` are the two result lists, best first.
export const QUESTIONS = [
  { text: "How many holidays do I get?", words: [], meaning: ["leave", "carry"],
    answer: "18 days of paid leave a year. Up to 6 unused days carry over.", verified: true,
    why: "No document says “holidays”. Searching by meaning still finds it." },
  { text: "Are meals on trips refunded?", words: ["meals"], meaning: ["meals", "book"],
    answer: "Yes, up to 1,200 a day, if you keep the receipts.", verified: true,
    why: "Both searches agree, so that passage comes out on top." },
  { text: "Can I bring my dog?", words: [], meaning: ["visitors", "hours"],
    answer: "Dogs can sign in at the front desk.", verified: false,
    why: "The nearest passage is about visitors, not dogs. The check catches the made-up answer." },
];

// Rules for sorting files, in order. The first that matches wins.
export const RULES = [
  { label: "Over 100 MB", folder: "Archive", test: (file) => file.big },
  { label: "PDFs", folder: "Documents", test: (file) => file.kind === "pdf" },
  { label: "Pictures", folder: "Photos", test: (file) => file.kind === "picture" },
];

// Measured with `eval_budget.mjs --probe`; see BENCHMARKS.md in the ExpenseEase repository.
export const PATTERNS = [
  { label: "100 every month", months: [100, 100, 100, 100, 100, 100], old: 2198.52, now: 100 },
  { label: "3,000 every month", months: [3000, 3000, 3000, 3000, 3000, 3000], old: 2541.43, now: 3000 },
  { label: "50,000 every month", months: [50000, 50000, 50000, 50000, 50000, 50000], old: 3019.14, now: 50000 },
  { label: "Rising", months: [1000, 2000, 3000, 4000, 5000, 6000], old: 2597.95, now: 4261.77 },
  { label: "Falling", months: [6000, 5000, 4000, 3000, 2000, 1000], old: 2581.64, now: 2794.11 },
];
