/*
 * Small shared helpers for the interactive day pages (pages/<name>/).
 * Exposes window.Play.
 */
(function () {
  "use strict";

  var SVG = "http://www.w3.org/2000/svg";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVG, tag);
    if (attrs) for (var k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  // Burst of little stars at a screen point.
  function sparkle(x, y, count) {
    if (reduceMotion) return;
    count = count || 10;
    var box = document.createElement("div");
    for (var i = 0; i < count; i++) {
      var s = document.createElement("span");
      s.className = "spark";
      var a = (i / count) * Math.PI * 2 + Math.random() * .5;
      var r = 34 + Math.random() * 30;
      s.style.left = x + "px";
      s.style.top = y + "px";
      s.style.setProperty("--dx", (Math.cos(a) * r).toFixed(1) + "px");
      s.style.setProperty("--dy", (Math.sin(a) * r).toFixed(1) + "px");
      s.style.animationDelay = (Math.random() * 80).toFixed(0) + "ms";
      box.appendChild(s);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 900);
  }

  var noteTimer;
  function note(text) {
    var el = document.querySelector(".note");
    if (!el) {
      el = document.createElement("div");
      el.className = "note";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }

  /*
   * Pointer dragging with a tap fallback.
   *   handlers.start(e)            -> return false to ignore this press
   *   handlers.move(x, y, e)       -> called while dragging
   *   handlers.drop(x, y, e)       -> finger lifted after a drag
   *   handlers.tap(e)              -> finger lifted without moving
   *   handlers.cancel()            -> the browser took over (e.g. scrolling)
   */
  function draggable(el, handlers) {
    var id = null, sx = 0, sy = 0, dragging = false;
    el.addEventListener("pointerdown", function (e) {
      if (id !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
      if (handlers.start && handlers.start(e) === false) return;
      id = e.pointerId;
      sx = e.clientX;
      sy = e.clientY;
      dragging = false;
    });
    window.addEventListener("pointermove", function (e) {
      if (e.pointerId !== id) return;
      if (!dragging && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) {
        dragging = true;
        try { el.setPointerCapture(id); } catch (err) { /* already gone */ }
        if (handlers.begin) handlers.begin(sx, sy, e);
      }
      if (dragging && handlers.move) handlers.move(e.clientX, e.clientY, e);
    });
    function end(e) {
      if (e.pointerId !== id) return;
      id = null;
      if (e.type === "pointercancel") { if (dragging && handlers.cancel) handlers.cancel(); return; }
      if (dragging) { if (handlers.drop) handlers.drop(e.clientX, e.clientY, e); }
      else if (handlers.tap) handlers.tap(e);
    }
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  // A floating copy of an item that follows the finger.
  function ghost(svgMarkup) {
    var g = document.createElement("div");
    g.className = "ghost";
    g.innerHTML = svgMarkup;
    document.body.appendChild(g);
    return {
      el: g,
      at: function (x, y, scale) {
        g.style.transform = "translate(" + x + "px," + y + "px) scale(" + (scale || 1) + ")";
      },
      flyTo: function (x, y) {
        g.classList.add("back");
        g.style.transform = "translate(" + x + "px," + y + "px) scale(.6)";
        setTimeout(function () { g.remove(); }, 320);
      },
      remove: function () { g.remove(); },
    };
  }

  // Screen point -> SVG user units of an <svg> with a viewBox.
  function toSvg(svg, x, y) {
    var pt = svg.createSVGPoint();
    pt.x = x;
    pt.y = y;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }
  function toScreen(svg, x, y) {
    var pt = svg.createSVGPoint();
    pt.x = x;
    pt.y = y;
    return pt.matrixTransform(svg.getScreenCTM());
  }

  // Inline any <image href> so a copy of the SVG can be drawn on a canvas.
  function inlineImages(svg) {
    var imgs = svg.querySelectorAll("image");
    return Promise.all(Array.prototype.map.call(imgs, function (img) {
      var href = img.getAttribute("href");
      if (!href || href.indexOf("data:") === 0) return null;
      return fetch(new URL(href, location.href)).then(function (r) { return r.blob(); }).then(function (b) {
        return new Promise(function (res) {
          var fr = new FileReader();
          fr.onload = function () { img.setAttribute("href", fr.result); res(); };
          fr.readAsDataURL(b);
        });
      });
    }));
  }

  // Draw an <svg> (with a viewBox) on a canvas of the given width.
  function svgToCanvas(svg, width) {
    var copy = svg.cloneNode(true);
    var vb = svg.viewBox.baseVal;
    var height = Math.round(width * vb.height / vb.width);
    copy.setAttribute("width", width);
    copy.setAttribute("height", height);
    copy.setAttribute("xmlns", SVG);
    copy.querySelectorAll("[data-no-save]").forEach(function (n) { n.remove(); });
    return inlineImages(copy).then(function () {
      var src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
      return loadImage(src);
    }).then(function (img) {
      var c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      c.getContext("2d").drawImage(img, 0, 0, width, height);
      return c;
    });
  }

  function loadImage(src) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () { res(img); };
      img.onerror = rej;
      img.src = src;
    });
  }

  // Save a canvas as a PNG: the share sheet on phones (so it can go to
  // Photos), a download elsewhere.
  function saveCanvas(canvas, filename) {
    return new Promise(function (res) { canvas.toBlob(res, "image/png"); }).then(function (blob) {
      var file;
      try { file = new File([blob], filename, { type: "image/png" }); } catch (e) { file = null; }
      var coarse = window.matchMedia("(pointer: coarse)").matches;
      if (file && coarse && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file] }).catch(function () { /* closed the sheet */ });
      }
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      note("Saved ✨");
    });
  }

  window.Play = {
    SVG: SVG,
    reduceMotion: reduceMotion,
    svgEl: svgEl,
    sparkle: sparkle,
    note: note,
    draggable: draggable,
    ghost: ghost,
    toSvg: toSvg,
    toScreen: toScreen,
    svgToCanvas: svgToCanvas,
    loadImage: loadImage,
    saveCanvas: saveCanvas,
  };
})();
