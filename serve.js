/* ═══════════════════════════════════════════════════════════════════════════
   vClyps — local dev server
   The editing app by Vevris.

   ⚠ DEVELOPMENT ONLY. Do NOT upload this file to GitHub Pages. It is not part
   of the app and the live site does not need it — GitHub Pages already serves
   the folder over https, which is all this reproduces.

   ── WHY IT EXISTS ──────────────────────────────────────────────────────────
   Double-clicking an .html file opens it on a `file://` URL, and a `file://`
   page is not allowed to fetch() the files sitting next to it — browsers treat
   every local file as its own origin. Script tags and images still work, which
   is why soundboard.html loads sfx.js fine, but the moment anything needs to
   READ a file (the .mp3 sound effects, and one day the music) it is blocked.
   That is a browser rule, not a bug, and no amount of moving files fixes it.

   Serving the folder over http removes the problem entirely and makes local
   testing behave exactly like the live site.

   ── USING IT ───────────────────────────────────────────────────────────────
       node serve.js
   then open  http://localhost:8080/soundboard.html
   or         http://localhost:8080/index.html
   Ctrl+C stops it. Nothing is installed and nothing is downloaded — this uses
   only what Node ships with.

   To reach it from a phone on the same wi-fi, run `ipconfig`, take the IPv4
   address, and open http://THAT-ADDRESS:8080/soundboard.html on the phone.
   ═══════════════════════════════════════════════════════════════════════════ */

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 8080;
const ROOT = __dirname;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2"
};

const server = http.createServer((req, res) => {
  let rel;
  try {
    rel = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch (e) {
    res.writeHead(400).end("Bad request");
    return;
  }
  if (rel === "/" || rel === "") rel = "/index.html";

  /* Resolve first, then check it did not escape the folder. Rejecting ".." in
     the raw URL is not enough — encodings and symlinks get around that, and a
     dev server still has no business handing out the rest of the disk. */
  const file = path.resolve(ROOT, "." + rel);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" })
         .end("404 — no such file: " + rel);
      return;
    }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Content-Length": st.size,
      /* Never cache during development: the whole reason the version number
         exists is that a stale file once cost a full debugging session. */
      "Cache-Control": "no-store"
    });
    fs.createReadStream(file).pipe(res);
  });
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.error("Port " + PORT + " is already in use. Either something is\n" +
                  "already serving this folder, or pick another port:\n\n" +
                  "    set PORT=8081 && node serve.js\n");
  } else {
    console.error(e.message);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  console.log("vClyps dev server — serving " + ROOT);
  console.log("  http://localhost:" + PORT + "/soundboard.html   (sound test)");
  console.log("  http://localhost:" + PORT + "/index.html        (the app)");
  console.log("Ctrl+C to stop.");
});
