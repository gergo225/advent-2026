# Design

## Concept

Advent 2026 is a daily gift. Each day she gets a small paper ticket with a
password on it. Typing that password on the day's page unlocks that day's
mini-site.

- **Calendar hub** (`index.html`): the advent grid, linking to each day.
- **Day pages** (`day-NN/`): one mini-site per day, each locked with that
  day's ticket password.
- **Locking**: each day page is encrypted with its password
  (StatiCrypt-style), so the content can't be peeked by viewing the page
  source or browsing the repo's built output. Only the encrypted page is
  published; the readable source of a day should not be committed in plain
  form to this public repo.

## Platform

Mobile-first. It is opened on a phone, so design for a narrow portrait
screen first and let larger screens simply center the layout.

- Comfortable tap targets (at least 44px), no hover-only interactions.
- The password field should bring up a sensible keyboard and work with
  autofill turned off.
- Light enough to load quickly on mobile data.

## Layout direction

Reference: [docs/reference/layout-inspiration.jpg](docs/reference/layout-inspiration.jpg),
the **middle screenshot** (the advent grid).

What to take from it:

- **Asymmetric grid**: tiles of uneven sizes (tall, wide, small) packed
  together instead of a uniform 4×6 table. This makes it feel playful.
- Big day numbers on each tile, with a small illustration or pattern per
  tile (stripes, solid colors, little objects).
- A festive palette of deep green, red, and cream, with rounded corners
  on tiles and the phone-card container.
- A countdown header above the grid is a nice touch.
- Locked vs. opened days should look clearly different (e.g. opened tiles
  show their picture, locked ones stay patterned).

The other two screenshots (splash screen, "unlocked surprises" list) are
not the target, but the ticket-shaped cards on the right one fit the
paper-ticket idea and could inspire the password entry screen.

## Grid rules

These are fixed rules for the calendar hub.

1. **The whole grid is always drawn.** All 24 tiles are on the page from
   day one. Days before today are shown **opened** (the door has swung
   open and the picture inside is visible). Today and every later day
   are **closed**.
   Doors should look like a real cardboard advent calendar: die-cut
   flaps with slightly uneven edges (paper is never a perfect
   rectangle), a bit of paper grain, and a dark little box behind each
   one. Only the three sides that open are perforated: short cuts of
   uneven length with tiny uncut paper bridges between them, not a
   regular machine dash. The hinge side is a fold and only shows a faint
   crease. When a door is opened the bridges tear: the door's edge gets
   ragged fibres, and small torn bits stay on the frame. The door's
   edges keep its own color (no light rim). An opened door is only left **slightly ajar** (pulled out at an
   angle on its hinge, never flung fully open), so the picture inside
   peeks out of the gap. Each door is uneven and ajar in its own way.
2. **Future days don't spoil.** Every tile shows its day number. Each
   tile also carries a small picture hinting at what's inside (e.g. a cat
   for a cat-related page). From the **day after today** onwards the
   **whole tile is blurred** (door, number and picture together, so it
   looks cohesive), teasing without giving anything away.
   Today's picture is shown clearly on its closed, glowing door.
3. **Open on today.** When the page loads it scrolls to today's tile.

Behaviour that follows from these:

- Tapping an opened day or today goes to that day's page (`day-NN/`).
  Today's door swings open first.
- Tapping a future day does not navigate; it shakes and shows a short
  "opens on December N" note.
- Before December 1 every tile is a future tile. After December 24 every
  tile is opened and the page scrolls to day 24.
- The hint pictures sit in the public page source, so they are only
  teasers. Never put anything there that would spoil the day.

## Implementation notes

- `index.html` is the hub. Tiles are built by `assets/calendar.js` from the
  per-day config in `assets/days.js` (hint picture, grid position, door
  pattern, optional `hinge`: left, right or top). The hints there are placeholders until each day's page exists.
- The grid has 4 columns of square cells. Each day lists its
  `[column, row, width, height]`; together they must cover every cell
  exactly once, so there are no holes.
- **Testing a date:** add `?day=13` (pretend it is December 13) or
  `?date=2026-12-20` to the URL to see past, today and future states on
  any day. Without it the real date is used.
- Fonts are self-hosted (Playfair Display, OFL) so the page has no
  third-party requests.

## Opening a day

- Tapping an opened day or today plays a **camera dive**: the door swings
  wide, the view flies into the little box behind it until the box fills
  the screen, and a warm light from inside takes over. It is unhurried:
  first the door visibly swings open, past 90° so its plain cardboard
  back shows, and only then does the camera start moving (about three
  seconds in all). The day page then
  opens up out of that same light, so it feels like entering a new world
  inside the card.
- With "reduce motion" turned on, the tap just goes straight to the page.
- **Day pages** live in `pages/<name>/` and are put on a day in
  `assets/days.js` (`page: "<name>"` on that day's line). To reorder,
  move that line; the page itself never knows its day number. Days
  without a page open their placeholder in `day-01/` … `day-24/`, which
  only shows the day number (plus a small "‹ Calendar" link back).
- **Locking:** the readable pages live in `src/pages/<name>/` and the
  passwords in `passwords.json`; both are git-ignored and never
  committed. `node tools/lock.mjs` bundles each page into one document,
  encrypts it (AES-GCM, key from the password via PBKDF2) and writes
  `pages/<name>/index.html`: a paper-ticket screen that asks for the
  password and shows the page once it decrypts. Passwords ignore case and
  surrounding spaces, and are remembered on the phone after the first
  unlock. Run the script again after changing a page or a password.
- Shared bits for the interactive pages are in `assets/play.css` and
  `assets/play.js` (glossy buttons, drag and drop, sparkles, saving a
  picture); the ticket screen is `assets/lock.css` and `assets/lock.js`.
- **Performance rule for the dive:** nothing may repaint while the camera
  moves. The card is lifted out of the page flow (fixed) and becomes a GPU
  layer on tap; it is only scaled up to about 3×, and a single lightweight
  copy of the box (the "lens") carries the zoom the rest of the way in
  lockstep. Anything that fades during the dive animates opacity on its own
  layer, and the "today" glow pulses with opacity, not an animated filter.
