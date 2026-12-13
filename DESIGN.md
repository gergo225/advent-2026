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
