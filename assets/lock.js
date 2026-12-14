/*
 * The ticket screen in front of a locked day page (built by tools/lock.mjs).
 * The right password decrypts the page in the browser and shows it.
 * It is remembered on this phone, so the ticket is only needed once.
 */
(function () {
  "use strict";

  var box = window.LOCKED;
  var form = document.getElementById("ticket");
  var input = document.getElementById("password");
  var msg = document.getElementById("ticket-msg");
  var dayEl = document.getElementById("ticket-day");
  var KEY = "advent-2026-ticket:" + box.page;

  // Which day this page is on comes from the calendar's own list.
  var cfg = window.ADVENT;
  var day = cfg && cfg.days.filter(function (d) { return d.page === box.page; })[0];
  if (day) dayEl.textContent = "December " + day.day;

  function bytes(b64) {
    var s = atob(b64), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }

  function unlock(password) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey("raw", enc.encode(password.trim().toLowerCase()), "PBKDF2", false, ["deriveKey"])
      .then(function (base) {
        return crypto.subtle.deriveKey({ name: "PBKDF2", salt: bytes(box.salt), iterations: box.iter, hash: "SHA-256" },
          base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      })
      .then(function (key) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.iv) }, key, bytes(box.data)); })
      .then(function (buf) { return new TextDecoder().decode(buf); });
  }

  function show(html) {
    document.open();
    document.write(html);
    document.close();
  }

  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
  if (saved) {
    document.body.classList.add("is-remembered");
    unlock(saved).then(show, function () {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      document.body.classList.remove("is-remembered");
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var pw = input.value;
    if (!pw.trim()) { input.focus(); return; }
    form.classList.add("is-checking");
    msg.textContent = "";
    unlock(pw).then(function (html) {
      try { localStorage.setItem(KEY, pw); } catch (err) { /* ignore */ }
      input.blur();
      form.classList.remove("is-checking");
      form.classList.add("is-open");
      setTimeout(function () { show(html); }, 1100);
    }, function () {
      form.classList.remove("is-checking");
      form.classList.remove("is-wrong");
      void form.offsetWidth;
      form.classList.add("is-wrong");
      msg.textContent = "That's not it. Check your ticket ❤";
      input.select();
    });
  });
})();
