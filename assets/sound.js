/*
 * Tiny Web Audio synth shared by the game pages (pages/<name>/).
 * Exposes window.Sound.
 *
 *   Sound.unlock()              call from a tap: phones only allow sound
 *                               after the user touched the page
 *   Sound.tone({ f, ... })      one synth voice (see below)
 *   Sound.noise({ ... })        a burst of filtered noise (thumps, swooshes)
 *   Sound.note(name)            "C#5" -> frequency in Hz
 *   Sound.muted / Sound.setMuted(bool)
 *   Sound.button(el)            makes el a 🔊/🔇 toggle
 *
 * Every sound goes through Sound.tone or Sound.noise.
 */
(function () {
  "use strict";

  var KEY = "advent-2026-sound";
  var ctx = null, master = null;
  var muted = false;
  try { muted = localStorage.getItem(KEY) === "off"; } catch (e) { /* private mode */ }

  function unlock() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      // Play even with the iPhone's silent switch on (Safari 17+).
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* older Safari */ }
      ctx = new AC();
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 6;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : .9;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  /*
   * One voice: an oscillator with a quick attack and an exponential fade.
   *   f       frequency (Hz)
   *   type    "sine" | "triangle" | "square" | "sawtooth"   (sine)
   *   at      start, seconds from now                         (0)
   *   dur     seconds until silent                            (.5)
   *   vol     peak volume, 0..1                               (.2)
   *   attack  seconds to reach the peak                       (.005)
   *   to      slide to this frequency over the sound          (none)
   *   cut     low-pass cutoff (Hz)                            (none)
   */
  function tone(o) {
    if (!ctx || muted) return;
    var t = ctx.currentTime + (o.at || 0);
    var dur = o.dur || .5, vol = o.vol == null ? .2 : o.vol, attack = o.attack || .005;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    var out = g;
    if (o.cut) {
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = o.cut;
      g.connect(lp);
      out = lp;
    }
    osc.connect(g);
    out.connect(master);
    osc.start(t);
    osc.stop(t + dur + .05);
  }

  /*
   * Filtered noise.
   *   at, dur, vol  as for tone
   *   f             band-pass centre (Hz)                    (800)
   *   to            slide the band to this frequency          (none)
   */
  var noiseBuf = null;
  function noise(o) {
    if (!ctx || muted) return;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var t = ctx.currentTime + (o.at || 0);
    var dur = o.dur || .3, vol = o.vol == null ? .3 : o.vol;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(o.f || 800, t);
    if (o.to) bp.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + .05);
  }

  var NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function note(name) {
    var m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
    var midi = 12 * (+m[3] + 1) + NAMES[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  var buttons = [];
  function paint() {
    buttons.forEach(function (b) {
      b.textContent = muted ? "🔇" : "🔊";
      b.setAttribute("aria-label", muted ? "Sound on" : "Sound off");
      b.setAttribute("aria-pressed", String(!muted));
    });
  }
  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem(KEY, muted ? "off" : "on"); } catch (e) { /* ignore */ }
    if (master) master.gain.value = muted ? 0 : .9;
    window.Sound.muted = muted;
    paint();
  }
  function button(el) {
    buttons.push(el);
    el.addEventListener("click", function () { unlock(); setMuted(!muted); });
    paint();
  }

  window.Sound = {
    unlock: unlock,
    tone: tone,
    noise: noise,
    note: note,
    muted: muted,
    setMuted: setMuted,
    button: button,
  };
})();
