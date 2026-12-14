#!/usr/bin/env node
/*
 * Builds the locked day pages.
 *
 *   node tools/lock.mjs
 *
 * For every folder in src/pages/<name>/ it bundles the page into one HTML
 * document (its own CSS, JS and pictures inlined; shared ../../assets/
 * files stay as links), encrypts it with the password for <name> from
 * passwords.json, and writes pages/<name>/index.html: a ticket screen that
 * asks for the password and only then shows the page.
 *
 * src/ and passwords.json are git-ignored: only the encrypted pages are
 * committed, so nothing can be peeked at in this public repo.
 *
 * passwords.json looks like: { "page-name": "its password", ... }
 * Passwords are matched ignoring case and spaces around them.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto as crypto } from "node:crypto";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "src", "pages");
const outDir = join(root, "pages");
const ITERATIONS = 250000;

if (!existsSync(srcDir)) throw new Error("No src/pages/ folder: the readable pages are not here.");
const passwords = JSON.parse(readFileSync(join(root, "passwords.json"), "utf8"));

const MIME = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };

export function normalize(pw) { return pw.trim().toLowerCase(); }

function bundle(dir) {
  let html = readFileSync(join(dir, "index.html"), "utf8");
  const local = (href) => !/^(https?:)?\/\/|^\.\.\/|^\//.test(href);
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) =>
    local(href) ? "<style>\n" + readFileSync(join(dir, href), "utf8") + "</style>" : m);
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) =>
    local(src) ? "<script>\n" + readFileSync(join(dir, src), "utf8").replace(/<\/script/gi, "<\\/script") + "</script>" : m);
  for (const f of readdirSync(dir)) {
    const type = MIME[extname(f).toLowerCase()];
    if (!type) continue;
    const uri = "data:" + type + ";base64," + readFileSync(join(dir, f)).toString("base64");
    html = html.split('"' + f + '"').join('"' + uri + '"');
  }
  return html;
}

const b64 = (buf) => Buffer.from(buf).toString("base64");

async function encrypt(text, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(normalize(password)), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return { salt: b64(salt), iv: b64(iv), iter: ITERATIONS, data: b64(data) };
}

function lockPage(name, box) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#f7eedc">
  <meta name="robots" content="noindex">
  <title>Advent 2026</title>
  <link rel="preload" href="../../assets/fonts/playfair-display-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../../assets/day.css">
  <link rel="stylesheet" href="../../assets/lock.css">
</head>
<body class="locked">
  <div class="snow" aria-hidden="true"></div>
  <a class="back" href="../../">‹ Calendar</a>
  <main class="ticket-wrap">
    <form class="ticket" id="ticket" autocomplete="off">
      <p class="ticket-kicker">Admit one</p>
      <h1 class="ticket-day" id="ticket-day">A little gift</h1>
      <p class="ticket-sub">Type the password from your ticket</p>
      <input class="ticket-input" id="password" type="text" name="ticket-word" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Password" placeholder="password">
      <button class="ticket-go" type="submit">Open</button>
      <p class="ticket-msg" id="ticket-msg" role="status"></p>
      <span class="ticket-stamp" aria-hidden="true">Opened</span>
    </form>
  </main>
  <div class="arrival" aria-hidden="true"></div>
  <script src="../../assets/days.js"></script>
  <script>window.LOCKED = ${JSON.stringify({ page: name, ...box })};</script>
  <script src="../../assets/lock.js"></script>
</body>
</html>
`;
}

for (const name of readdirSync(srcDir)) {
  const dir = join(srcDir, name);
  if (!existsSync(join(dir, "index.html"))) continue;
  const pw = passwords[name];
  if (!pw) { console.warn(`! ${name}: no password in passwords.json, skipped`); continue; }
  const box = await encrypt(bundle(dir), pw);
  mkdirSync(join(outDir, name), { recursive: true });
  writeFileSync(join(outDir, name, "index.html"), lockPage(name, box));
  console.log(`locked pages/${name}/ (${Math.round(box.data.length / 1024)} KB)`);
}
