(function () {
  "use strict";

  var cfg = window.ADVENT;
  var grid = document.getElementById("grid");
  var toast = document.getElementById("toast");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- "Today" ---------------------------------------------------------
  // The real date, unless overridden for testing:
  //   ?day=13              -> pretend it is December 13
  //   ?date=2026-12-13     -> pretend it is that date
  function now() {
    var params = new URLSearchParams(location.search);
    var real = new Date();
    var d = null;
    if (params.has("date")) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.get("date"));
      if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
    } else if (params.has("day")) {
      var n = parseInt(params.get("day"), 10);
      if (!isNaN(n)) d = new Date(cfg.year, cfg.month - 1, n);
    }
    if (!d) return real;
    // Keep the real time of day so the countdown still ticks.
    d.setHours(real.getHours(), real.getMinutes(), real.getSeconds());
    return d;
  }

  // Which advent day "today" is. 0 = before Dec 1, 25+ = after Dec 24.
  function todayNumber(date) {
    var start = new Date(cfg.year, cfg.month - 1, 1);
    if (date < start) return 0;
    if (date.getFullYear() > cfg.year || date.getMonth() > cfg.month - 1) return 99;
    return date.getDate();
  }

  // A day that has a page (see `page` in days.js) shows that page's hint
  // and opens pages/<name>/; any other day opens its placeholder day-NN/.
  cfg.days.forEach(function (d) {
    var page = d.page && cfg.pages && cfg.pages[d.page];
    if (page && page.hint) d.hint = page.hint;
    d.href = page ? "pages/" + d.page + "/" : "day-" + pad(d.day) + "/";
  });

  var current = now();
  var today = todayNumber(current);

  // ---- Grid ------------------------------------------------------------
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function hintNode(hint) {
    var span = document.createElement("span");
    span.className = "hint";
    if (/\.(png|jpe?g|webp|gif|svg)$/i.test(hint)) {
      var img = document.createElement("img");
      img.src = hint;
      img.alt = "";
      span.appendChild(img);
    } else {
      span.textContent = hint;
    }
    span.setAttribute("aria-hidden", "true");
    return span;
  }

  function stateOf(day) {
    if (day < today) return "past";
    if (day === today) return "today";
    return "future";
  }

  // ---- Cardboard look -------------------------------------------------
  // Small seeded random numbers, so each door is uneven in its own way but
  // looks the same on every visit.
  function rng(seed) {
    var s = seed * 9301 + 49297;
    return function () {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  // A die-cut door, in real pixels so the perforation has a natural scale.
  // Returns the outline split into its four sides (top, right, bottom, left),
  // each a list of points, wobbly and never a perfect rectangle.
  function cutSides(rand, w, h) {
    function j(k) { return (rand() - 0.5) * 2 * k; }
    var inset = 1.5;
    var c = [ // corners, nudged a little
      [inset + Math.abs(j(2.2)), inset + Math.abs(j(2.2))],
      [w - inset - Math.abs(j(2.2)), inset + Math.abs(j(2.2))],
      [w - inset - Math.abs(j(2.2)), h - inset - Math.abs(j(2.2))],
      [inset + Math.abs(j(2.2)), h - inset - Math.abs(j(2.2))],
    ];
    var sides = [];
    for (var s = 0; s < 4; s++) {
      var p0 = c[s], p1 = c[(s + 1) % 4];
      var len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      var n = Math.max(2, Math.round(len / 28));
      var nx = (p1[1] - p0[1]) / len, ny = -(p1[0] - p0[0]) / len; // outward normal
      var pts = [p0];
      for (var i = 1; i < n; i++) {
        var t = i / n + j(0.25 / n), off = j(1.1);
        pts.push([p0[0] + (p1[0] - p0[0]) * t + nx * off, p0[1] + (p1[1] - p0[1]) * t + ny * off]);
      }
      pts.push(p1);
      sides.push(pts);
    }
    return sides;
  }

  // Point and outward normal at distance d along a polyline.
  function along(pts, d) {
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      var l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= l || i === pts.length - 1) {
        var t = Math.min(1, d / l);
        return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, nx: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l };
      }
      d -= l;
    }
  }
  function lengthOf(pts) {
    var l = 0;
    for (var i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return l;
  }

  var HINGE_SIDE = { top: 0, right: 1, left: 3 };
  var SVG = "http://www.w3.org/2000/svg";
  function f(n) { return n.toFixed(1); }

  // Shapes one tile: the hole, the door (closed and torn-open outlines), and
  // the perforation. Only the three sides that open are perforated: short
  // uneven cuts with little paper bridges between them. The hinge side is a
  // fold, so it only gets a faint score line. When the door is opened the
  // bridges tear: some fibres stay on the door's edge, some on the frame.
  function shapeTile(tile, seed, hinge) {
    var w = tile.offsetWidth, h = tile.offsetHeight;
    if (!w || !h) return;
    var rand = rng(seed);
    var sides = cutSides(rand, w, h);
    var hingeSide = HINGE_SIDE[hinge];

    var closed = [], opened = [], slits = [], score = "", nubs = [];
    sides.forEach(function (pts, s) {
      var L = lengthOf(pts);
      if (s === hingeSide) {
        pts.forEach(function (p, i) { closed.push(p); opened.push(p); });
        score = "M" + pts.map(function (p) { return f(p[0]) + " " + f(p[1]); }).join(" L");
        return;
      }
      closed.push(pts[0]);
      opened.push(pts[0]);
      var d = 1.5 + rand() * 4;
      while (d < L - 2) {
        var cut = 4 + rand() * 7 + (rand() < 0.15 ? 5 : 0); // the odd longer cut
        var end = Math.min(L - 0.5, d + cut);
        // slit, slightly wavy and of uneven width
        var p = along(pts, d), q = along(pts, (d + end) / 2), r = along(pts, end);
        var wob = (rand() - 0.5) * 0.9;
        slits.push('<path d="M' + f(p.x) + " " + f(p.y) + " Q" + f(q.x + q.nx * wob) + " " + f(q.y + q.ny * wob) +
          " " + f(r.x) + " " + f(r.y) + '" stroke-width="' + (0.8 + rand() * 0.8).toFixed(2) +
          '" stroke-opacity="' + (0.55 + rand() * 0.4).toFixed(2) + '"/>');
        var bridge = 1.2 + rand() * 1.8;
        if (end + bridge >= L - 0.5) break;
        // where the bridge was, the paper tore: fibres on the door or on the frame
        var b0 = along(pts, end), bc = along(pts, end + bridge / 2), b1 = along(pts, end + bridge);
        var size = 0.6 + rand() * 1.3, roll = rand();
        opened.push([b0.x, b0.y]);
        if (roll < 0.55) { // a ragged tooth sticks out of the door
          var t1 = along(pts, end + bridge * (0.2 + rand() * 0.25)), t2 = along(pts, end + bridge * (0.55 + rand() * 0.3));
          var h1 = size * (0.5 + rand() * 0.6), h2 = size * (0.5 + rand() * 0.6);
          opened.push([t1.x + t1.nx * h1, t1.y + t1.ny * h1]);
          opened.push([t2.x + t2.nx * h2, t2.y + t2.ny * h2]);
        } else { // a notch in the door; the torn bit stayed on the frame
          opened.push([bc.x - bc.nx * size * 0.8, bc.y - bc.ny * size * 0.8]);
          var n1 = along(pts, end + bridge * (0.2 + rand() * 0.25)), n2 = along(pts, end + bridge * (0.55 + rand() * 0.3));
          var k1 = size * (0.6 + rand() * 0.7), k2 = size * (0.6 + rand() * 0.7);
          nubs.push('<path d="M' + f(b0.x) + " " + f(b0.y) + " L" + f(n1.x - n1.nx * k1) + " " + f(n1.y - n1.ny * k1) +
            " L" + f(n2.x - n2.nx * k2) + " " + f(n2.y - n2.ny * k2) + " L" + f(b1.x) + " " + f(b1.y) + 'Z"/>');
        }
        opened.push([b1.x, b1.y]);
        d = end + bridge;
      }
    });

    function poly(list) {
      return "polygon(" + list.map(function (p) { return f(p[0]) + "px " + f(p[1]) + "px"; }).join(", ") + ")";
    }
    tile.style.setProperty("--cut", poly(closed));
    tile.style.setProperty("--cut-open", poly(opened));

    var svg = tile.querySelector(".perf");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.innerHTML =
      '<path class="score" d="' + score + '"/>' +
      '<g class="slits">' + slits.join("") + "</g>" +
      '<g class="nubs">' + nubs.join("") + "</g>";
  }

  var HINGES = ["left", "left", "right", "top", "left", "right"];

  var shapes = [];
  function reshape() {
    shapes.forEach(function (t) { shapeTile(t[0], t[1], t[2]); });
  }

  cfg.days.forEach(function (d) {
    var state = stateOf(d.day);
    var a = d.area; // [col, row, w, h]
    var rand = rng(d.day * 7 + 3);
    var hinge = d.hinge || HINGES[Math.floor(rand() * HINGES.length)];

    var li = document.createElement("li");
    li.className = "cell";
    li.style.gridColumn = a[0] + " / span " + a[2];
    li.style.gridRow = a[1] + " / span " + a[3];
    if (a[2] * a[3] >= 4) li.classList.add("is-big");
    else if (a[3] > a[2]) li.classList.add("is-tall");
    else if (a[2] > a[3]) li.classList.add("is-wide");

    var tile = document.createElement(state === "future" ? "button" : "a");
    tile.className = "tile is-" + state + " look-" + d.look + " hinge-" + hinge;
    tile.dataset.day = d.day;
    // How far this door was left open, and how it warped: a bit different each time.
    tile.style.setProperty("--ajar", (26 + rand() * 12).toFixed(1) + "deg");
    tile.style.setProperty("--warp", ((rand() - 0.5) * 3).toFixed(2) + "deg");
    tile.style.setProperty("--tilt", ((rand() - 0.5) * 1.6).toFixed(2) + "deg");
    if (state === "future") {
      tile.type = "button";
      tile.setAttribute("aria-label", "Day " + d.day + ", opens on December " + d.day);
    } else {
      tile.href = d.href;
      tile.setAttribute("aria-label", "Day " + d.day + (state === "today" ? ", today" : ", opened"));
    }

    // What's behind the door (visible once opened).
    var inside = document.createElement("span");
    inside.className = "inside";
    inside.appendChild(hintNode(d.hint));
    var small = document.createElement("span");
    small.className = "inside-num";
    small.textContent = d.day;
    inside.appendChild(small);

    // The door itself.
    var door = document.createElement("span");
    door.className = "door";
    var num = document.createElement("span");
    num.className = "num";
    num.textContent = d.day;
    door.appendChild(num);
    door.appendChild(hintNode(d.hint));
    var light = document.createElement("span");
    light.className = "light";
    door.appendChild(light);
    if (state === "today") {
      var tag = document.createElement("span");
      tag.className = "today-tag";
      tag.textContent = "Today";
      door.appendChild(tag);
    }

    tile.appendChild(inside);
    var perf = document.createElementNS(SVG, "svg");
    perf.setAttribute("class", "perf");
    perf.setAttribute("aria-hidden", "true");
    tile.appendChild(perf);
    var flap = document.createElement("span");
    flap.className = "flap";
    var back = document.createElement("span");
    back.className = "door-back";
    flap.appendChild(door);
    flap.appendChild(back);
    tile.appendChild(flap);
    li.appendChild(tile);
    grid.appendChild(li);
    shapes.push([tile, d.day * 31 + 11, hinge]);

    if (state === "future") {
      tile.addEventListener("click", function () {
        tile.classList.remove("nope");
        void tile.offsetWidth; // restart the shake animation
        tile.classList.add("nope");
        showToast("Day " + d.day + " opens on December " + d.day + ". No peeking! 🤫");
      });
    } else {
      tile.addEventListener("click", function (e) {
        if (reduceMotion || diving) return;
        e.preventDefault();
        diveInto(tile);
      });
    }
  });

  // ---- Camera dive -------------------------------------------------------
  // Opening a door: the door swings wide, then the "camera" flies into the
  // box behind it until the box fills the screen and a light from the
  // other side takes over. The day page picks up from that light.
  var diving = false;
  var card = document.querySelector(".card");
  var portal = document.getElementById("portal");

  var ZOOM_AT = 850;    // zoom starts once the door is past 90° (door swing: 1.2s)
  var GLIDE_MS = 1400;  // camera glides in until the box fills the screen
  var PUSH_MS = 1000;   // then pushes on through it, into the light
  // The calendar itself is only ever scaled up to CARD_MAX. Scaling the whole
  // grid (dozens of layers) much further makes phones redraw huge textures
  // every frame. Past that, a single light-weight copy of the box (".lens")
  // carries the camera the rest of the way; it moves in lockstep with the
  // card, so the two can't be told apart.
  var CARD_MAX = 3;
  var lens = document.getElementById("lens");

  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeIn(t) { return t * t * t; }
  // Follows s exactly at first, then eases off smoothly towards CARD_MAX.
  function softCap(s) {
    var k = CARD_MAX * 0.6;
    if (s <= k) return s;
    var room = CARD_MAX - k;
    return k + room * (1 - Math.exp(-(s - k) / room));
  }

  function diveInto(tile) {
    diving = true;
    // Lift the card out of the page flow (fixed, same spot on screen) so
    // zooming it never changes the page size and nothing else repaints.
    var cr = card.getBoundingClientRect();
    card.style.top = cr.top + "px";
    card.style.left = cr.left + "px";
    card.classList.add("dive-ready");
    tile.classList.add("is-opening", "is-diving");

    setTimeout(function () {
      var r = tile.getBoundingClientRect();
      var c = card.getBoundingClientRect();
      var vw = window.innerWidth, vh = window.innerHeight;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = vw / 2 - cx, dy = vh / 2 - cy;
      var fill = Math.max(vw / r.width, vh / r.height);
      var glideTo = fill * 1.1, pushTo = fill * 3;

      card.style.transformOrigin = (cx - c.left) + "px " + (cy - c.top) + "px";
      lens.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px;" +
        "clip-path:" + getComputedStyle(tile).getPropertyValue("--cut-open");
      lens.classList.add("on");

      var start = performance.now();
      var portalShown = false;
      function frame(now) {
        var t = now - start, p, s;
        if (t < GLIDE_MS) {
          p = easeInOut(t / GLIDE_MS);
          s = 1 + (glideTo - 1) * p;
        } else {
          p = 1;
          var q = Math.min(1, (t - GLIDE_MS) / PUSH_MS);
          s = glideTo + (pushTo - glideTo) * easeIn(q);
          if (!portalShown) { portal.classList.add("open"); portalShown = true; }
        }
        var move = "translate(" + (dx * p).toFixed(2) + "px," + (dy * p).toFixed(2) + "px) ";
        card.style.transform = move + "scale(" + softCap(s).toFixed(4) + ")";
        lens.style.transform = move + "scale(" + s.toFixed(4) + ")";
        if (t < GLIDE_MS + PUSH_MS) requestAnimationFrame(frame);
        else location.href = tile.href;
      }
      requestAnimationFrame(frame);
    }, ZOOM_AT);
  }

  // Coming back with the browser's back button restores this page from
  // cache mid-dive; put everything back.
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    diving = false;
    card.classList.remove("dive-ready");
    card.style.transform = card.style.top = card.style.left = "";
    lens.classList.remove("on");
    lens.style.cssText = "";
    portal.classList.remove("open");
    grid.querySelectorAll(".is-diving, .is-opening").forEach(function (t) {
      t.classList.remove("is-diving", "is-opening");
    });
  });

  reshape();
  var lastWidth = grid.offsetWidth;
  window.addEventListener("resize", function () {
    if (grid.offsetWidth !== lastWidth) { lastWidth = grid.offsetWidth; reshape(); }
  });
  if (document.fonts) document.fonts.ready.then(reshape);

  // ---- Toast -----------------------------------------------------------
  var toastTimer;
  function showToast(text) {
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2600);
  }

  // ---- Countdown -------------------------------------------------------
  var eve = new Date(cfg.year, cfg.month - 1, 24);
  var offset = current.getTime() - Date.now(); // keeps an overridden date ticking

  function tick() {
    var ms = eve.getTime() - (Date.now() + offset);
    if (ms <= 0) {
      document.getElementById("countdown-title").textContent = "Merry Christmas!";
      document.getElementById("countdown-clock").hidden = true;
      return;
    }
    var mins = Math.floor(ms / 60000);
    document.getElementById("cd-days").textContent = pad(Math.floor(mins / 1440));
    document.getElementById("cd-hours").textContent = pad(Math.floor(mins / 60) % 24);
    document.getElementById("cd-mins").textContent = pad(mins % 60);
  }
  tick();
  setInterval(tick, 15000);

  // ---- Scroll to today -------------------------------------------------
  var target = grid.querySelector(".is-today") ||
    (today > 24 ? grid.querySelector('[data-day="24"]') : null);
  if (target) {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.addEventListener("load", function () {
      setTimeout(function () {
        target.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
      }, 350);
    });
  }
})();
