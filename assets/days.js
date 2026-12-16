/*
 * Advent calendar configuration.
 *
 * One entry per day. Fields:
 *   hint    – a small picture shown on the tile that hints at what is inside
 *             that day's page (e.g. a cat if the page is cat related).
 *             From the day after today onwards it is shown blurred, so it
 *             teases without spoiling. Use an emoji for now; an image path
 *             (e.g. "assets/hints/13.png") also works.
 *   area    – where the tile sits on the 4-column grid:
 *             [column, row, width, height] (1-based, in grid cells).
 *   hinge   – optional: "left", "right" or "top" (otherwise picked per day).
 *   look    – door pattern: "green", "red", "cream", "stripes-green",
 *             "stripes-red", "dots-green", "dots-red", "check".
 *   page    – optional: which page opens behind this door, by its name in
 *             `pages` below. Days without one open their placeholder
 *             (day-NN/).
 *
 * To move a page to another day, move its `page: "..."` to that day's
 * line. The page's hint picture moves with it. Nothing else needs to
 * change: the pages themselves don't know which day they are on.
 *
 * The hints below are placeholders; swap them for the real ones as each
 * day's page is made. Every grid cell must be covered by exactly one tile
 * (see DESIGN.md).
 */
window.ADVENT = {
  year: 2026,
  month: 12, // December

  // The day pages, by name. Each lives in pages/<name>/ (locked with its
  // password; see tools/lock.mjs). Its hint replaces the day's own hint
  // on the calendar.
  pages: {
    "cat-dress-up":  { hint: "🐱" },
    "elf-photo":     { hint: "📸" },
    "deck-the-tree": { hint: "🎄" },
    "carol-keys":    { hint: "🎹" },
    "reindeer-run":  { hint: "🦌" },
    "gingerbread":   { hint: "🍪" },
    // Not on any day yet. To put one on a day, add page: "<name>" to
    // that day's line below, e.g. { day: 15, ..., page: "cat-dress-up" }.
  },

  days: [
    { day: 1,  hint: "☕",  area: [1, 1, 2, 2], look: "stripes-green" },
    { day: 2,  hint: "🧦",  area: [3, 1, 1, 1], look: "red" },
    { day: 3,  hint: "🎵",  area: [4, 1, 1, 2], look: "cream" },
    { day: 4,  hint: "🍪",  area: [3, 2, 1, 1], look: "dots-green" },
    { day: 5,  hint: "🐱",  area: [1, 3, 1, 2], look: "red" },
    { day: 6,  hint: "🎅",  area: [2, 3, 2, 1], look: "check" },
    { day: 7,  hint: "📷",  area: [4, 3, 1, 1], look: "green" },
    { day: 8,  hint: "🧩",  area: [2, 4, 1, 1], look: "cream" },
    { day: 9,  hint: "🏔️", area: [3, 4, 2, 2], look: "stripes-red" },
    { day: 10, hint: "📚",  area: [1, 5, 2, 1], look: "dots-red" },
    { day: 11, hint: "🕯️", area: [1, 6, 1, 1], look: "green" },
    { day: 12, hint: "🎬",  area: [2, 6, 1, 2], look: "stripes-green" },
    { day: 13, hint: "🫖",  area: [3, 6, 2, 1], look: "red" },
    { day: 14, hint: "⛸️", area: [1, 7, 1, 1], look: "cream" },
    { day: 15, hint: "🍷",  area: [3, 7, 1, 2], look: "dots-green" },
    { day: 16, hint: "✉️",  area: [4, 7, 1, 1], look: "check" },
    { day: 17, hint: "🦌",  area: [1, 8, 2, 2], look: "green" },
    { day: 18, hint: "🎨",  area: [4, 8, 1, 2], look: "stripes-red" },
    { day: 19, hint: "🍰",  area: [3, 9, 1, 1], look: "cream" },
    { day: 20, hint: "❄️",  area: [1, 10, 1, 1], look: "red" },
    { day: 21, hint: "🗺️", area: [2, 10, 2, 2], look: "dots-red" },
    { day: 22, hint: "🎁",  area: [4, 10, 1, 2], look: "green" },
    { day: 23, hint: "🌟",  area: [1, 11, 1, 1], look: "stripes-green" },
    { day: 24, hint: "🎄",  area: [1, 12, 4, 2], look: "check" },
  ],
};
