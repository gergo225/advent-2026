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

  // A die-cut outline: a not-quite-rectangle with slightly wobbly edges.
  // Jitter is in pixels-ish terms, so it is scaled by the tile's size.
  function cutOutline(rand, w, h) {
    var jx = 1.6 / w, jy = 1.6 / h; // ~1.6% of a cell, in tile percentages
    function j(k) { return (rand() - 0.5) * 2 * k; }
    var pts = [];
    var steps = 5;
    var corners = [[0, 0], [100, 0], [100, 100], [0, 100]];
    for (var c = 0; c < 4; c++) {
      var p0 = corners[c], p1 = corners[(c + 1) % 4];
      for (var i = 0; i < steps; i++) {
        var t = i / steps;
        var x = p0[0] + (p1[0] - p0[0]) * t;
        var y = p0[1] + (p1[1] - p0[1]) * t;
        if (i === 0) { // corner: nudge inwards a little more
          x += (x === 0 ? 1 : -1) * Math.abs(j(jx * 1.6));
          y += (y === 0 ? 1 : -1) * Math.abs(j(jy * 1.6));
        } else if (p0[1] === p1[1]) {
          y += j(jy * 0.8) + (y === 0 ? jy * 0.9 : -jy * 0.9);
        } else {
          x += j(jx * 0.8) + (x === 0 ? jx * 0.9 : -jx * 0.9);
        }
        pts.push([+x.toFixed(2), +y.toFixed(2)]);
      }
    }
    return pts;
  }

  // The perforated cut line: short cuts with tiny uncut paper bridges in
  // between, which tear when the door is opened.
  var SVG = "http://www.w3.org/2000/svg";
  function perforation(outline) {
    var svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "perf");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    var poly = document.createElementNS(SVG, "polygon");
    poly.setAttribute("points", outline.map(function (p) { return p.join(","); }).join(" "));
    poly.setAttribute("vector-effect", "non-scaling-stroke");
    svg.appendChild(poly);
    return svg;
  }

  var HINGES = ["left", "left", "right", "top", "left", "right"];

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
    var outline = cutOutline(rand, a[2], a[3]);
    tile.style.setProperty("--cut", "polygon(" + outline.map(function (p) {
      return p[0] + "% " + p[1] + "%";
    }).join(", ") + ")");
    // How far this door was left open, and how it warped: a bit different each time.
    tile.style.setProperty("--ajar", (26 + rand() * 12).toFixed(1) + "deg");
    tile.style.setProperty("--warp", ((rand() - 0.5) * 3).toFixed(2) + "deg");
    tile.style.setProperty("--tilt", ((rand() - 0.5) * 1.6).toFixed(2) + "deg");
    if (state === "future") {
      tile.type = "button";
      tile.setAttribute("aria-label", "Day " + d.day + ", opens on December " + d.day);
    } else {
      tile.href = "day-" + pad(d.day) + "/";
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
    tile.appendChild(perforation(outline));
    tile.appendChild(door);
    li.appendChild(tile);
    grid.appendChild(li);

    if (state === "future") {
      tile.addEventListener("click", function () {
        tile.classList.remove("nope");
        void tile.offsetWidth; // restart the shake animation
        tile.classList.add("nope");
        showToast("Day " + d.day + " opens on December " + d.day + ". No peeking! 🤫");
      });
    } else if (state === "today") {
      tile.addEventListener("click", function (e) {
        if (reduceMotion || tile.classList.contains("is-opening")) return;
        e.preventDefault();
        tile.classList.add("is-opening");
        setTimeout(function () { location.href = tile.href; }, 650);
      });
    }
  });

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
