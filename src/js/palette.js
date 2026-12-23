// Two grounds for the whole page, and one entry per picture. The build turns these into CSS;
// the dots read them directly.
export const GROUNDS = {
  dark: { ground: "#0f1026", ink: "#f4f3f8" },
  light: { ground: "#f4f3f7", ink: "#17182f" },
};
const night = { panel: "#191a39", ink: "#f4f3f8", mark: "#ff9478", dot: "#ffe3c4" };

// panel: behind the picture. ink, mark, dot: on the panel. accent: in the text beside it.
export const PALETTE = {
  hero: night,
  workflow: { ...night, accent: "#ff9478" },
  calls: { ...night, accent: "#ff9478" },
  patterns: { ...night, accent: "#ff9478" },
  viaggio: { panel: "#f3cfc0", ink: "#14302c", mark: "#c22d15", dot: "#14302c", accent: "#b72a13" },
  "knowledge-platform": { panel: "#bcdcea", ink: "#0d2b3b", mark: "#9e0f3d", dot: "#0d2b3b", accent: "#9e0f3d" },
  cloudvault: { panel: "#164a78", ink: "#ffffff", mark: "#ffd84d", dot: "#ffffff", accent: "#17588c" },
  symlinks: { panel: "#f0cd7f", ink: "#2f2208", mark: "#a3271a", dot: "#2f2208", accent: "#9a4d09" },
  expenseease: { panel: "#efb9a4", ink: "#2b0f12", mark: "#b3241b", dot: "#2b0f12", accent: "#b3241b" },
  // For whatever has no picture of its own.
  job: { ...night, accent: "#ff9478" },
  project: { panel: "#cdcbf0", ink: "#1b1942", mark: "#6a2fb5", dot: "#1b1942", accent: "#5b2a9e" },
  hobbies: { panel: "#2a2350", ink: "#f4f3f8", mark: "#ffc7a8", dot: "#ffdcc8", accent: "#ffc7a8" },
  contact: { ...night, dot: "#6d5fd0" }, // on the light ground
  rule: night,
};
