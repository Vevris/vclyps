/* ================================================================
   vClyps key-guard proxy — deploy on Cloudflare Workers (free tier)

   Your Gemini API key lives HERE as a server-side secret, never in
   the app. The app sends its Director request to this worker; the
   worker adds the key and forwards to Google. Users can inspect the
   app all they want — there is no key to find.

   DEPLOY (one time, ~10 minutes, free, no credit card):
   1. Create a free account at https://dash.cloudflare.com
   2. Workers & Pages → Create → Worker → name it "vclyps-director"
   3. Replace the starter code with this file → Deploy
   4. Worker → Settings → Variables and Secrets → Add:
        - Secret  GEMINI_KEY     = your Gemini API key
        - Secret  PEXELS_KEY     = Pexels key, photos + stock video     [optional]
        - Text    ALLOWED_ORIGIN = https://vevris.github.io, https://vclyps.com
      PEXELS_KEY is optional: leave it out and b-roll search simply reports
      "not set" and the app carries on without it.
      (No TENOR_KEY — Google shut the Tenor API down on 2026-06-30.)
      Both live sites are listed from day one, and each entry also
      covers its subdomains — so the GitHub preview today, vclyps.com
      at launch, and any app./beta./staging. host later all work with
      no trip back here. Paths, trailing slashes, a missing scheme and
      www/apex are all normalised for you (see originRules below).
      Leave ALLOWED_ORIGIN unset and the proxy serves every origin.
   5. Copy the worker URL (https://vclyps-director.YOURNAME.workers.dev)
      and paste it into PROXY_URL at the top of intelligence.js.

   ── TWO LAYERS, BECAUSE THE ORIGIN CHECK IS ONLY ONE OF THEM ──
   The allowlist stops OTHER WEBSITES from spending your quota through
   a visitor's browser, which is the likely form of abuse. It is not a
   wall: Origin is a browser-enforced header, and anything speaking
   raw HTTP can claim whatever origin it likes. The worker URL also
   ships inside intelligence.js, so the page source gives it away.
   That is why the request itself is gated too, and those guards need
   no maintenance ever:
     · POST only, JSON only, 4 MB cap
     · the body must actually look like a vClyps Director call
     · replies are forced to JSON and capped at 32768 output tokens,
       so no single request can run up a large bill
     · a soft per-IP rate limit blunts anyone hammering the endpoint
   If the free quota is ever exhausted anyway, Google answers 429, the
   app prints it in the status line, and the on-device brain takes
   over — the editor keeps working, nothing breaks.

   NOTE: with ALLOWED_ORIGIN set, opening index.html straight off the
   disk (origin "null") or from localhost is refused by design, and
   the app quietly falls back to the on-device brain. Test the
   Director on one of the two real URLs.

   NOTE: this file is NOT loaded by the app; it only exists so you can
   copy it into Cloudflare. It is safe to keep in the repo — it holds
   no secrets.
   ================================================================ */

/* Every Director prompt in intelligence.js opens with "You are the
   vClyps AI DIRECTOR", so requiring the product name in the first text
   part turns away drive-by scanners and scripted abuse. It is
   deliberately loose: rewording a prompt must never take the proxy
   down, and a determined reader of the page source could imitate it
   anyway. The token cap and the rate limit — not this check — are what
   bound the damage. */
const SIGNATURE = "vclyps";

/* Soft per-IP limit. Worker isolates are per-location and recycled, so
   this is a speed bump rather than a guarantee — but it costs nothing,
   needs no configuration, and no honest user comes close: one
   generation is two calls. */
const RATE_MAX = 45;   // b-roll search + media fetches are chattier than the Director alone
const RATE_WINDOW_MS = 60000;
const hits = new Map();

function rateLimited(ip) {
  if (!ip) return false;
  const now = Date.now();
  const seen = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  seen.push(now);
  hits.set(ip, seen);
  if (hits.size > 5000) hits.clear(); // never grow without bound
  return seen.length > RATE_MAX;
}

/* Parse ALLOWED_ORIGIN into match rules. Written to swallow every way a
   domain gets typed, because a mistake here silently kills the Director and
   the symptom ("Failed to fetch") points nowhere near the cause:
     · an Origin is scheme + host + port and NEVER a path, so a pasted
       "https://vevris.github.io/vclyps/" would otherwise match nothing
     · a missing scheme is assumed https
     · "www." is stripped, so apex and www are one rule
   Each rule then also covers SUBDOMAINS of that host, which is what keeps
   this maintenance-free: listing vclyps.com today means app.vclyps.com and
   beta.vclyps.com work later without anyone opening Cloudflare again. */
function originRules(raw) {
  const out = [];
  (raw || "").split(",").forEach((s) => {
    const v = s.trim();
    if (!v) return;
    let u = null;
    try { u = new URL(/^[a-z]+:\/\//i.test(v) ? v : "https://" + v); } catch (e) { return; }
    out.push({
      scheme: u.protocol,
      host: u.hostname.toLowerCase().replace(/^www\./, ""),
      port: u.port || ""
    });
  });
  return out;
}

/* Host must equal the rule or sit under it on a DOT BOUNDARY — plain
   "ends with" would hand the keys to vclyps.com.attacker.net. Scheme and
   port must match exactly, so an http:// downgrade is not allowed in. */
function originAllowed(origin, rules) {
  if (!origin || !rules.length) return false;
  let u = null;
  try { u = new URL(origin); } catch (e) { return false; }
  const host = u.hostname.toLowerCase();
  return rules.some((r) =>
    u.protocol === r.scheme &&
    (u.port || "") === r.port &&
    (host === r.host || host.slice(-(r.host.length + 1)) === "." + r.host));
}

export default {
  async fetch(request, env) {
    const rules = originRules(env.ALLOWED_ORIGIN);
    const origin = request.headers.get("Origin") || "";

    /* With no allowlist configured, serve everyone. When one IS set,
       still echo the CALLER's origin on the response — the old code
       echoed the first allowed entry, which made the browser reject the
       response and report a bare "Failed to fetch" over the real error. */
    const acao = !rules.length ? "*" : (origin || "*");

    const cors = (res) => {
      res.headers.set("Access-Control-Allow-Origin", acao);
      res.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.headers.set("Access-Control-Allow-Headers", "Content-Type");
      res.headers.set("Access-Control-Max-Age", "86400");
      if (rules.length) res.headers.set("Vary", "Origin");
      return res;
    };

    /* Nested {error:{message}} matches Google's own error shape, which is
       what intelligence.js already unwraps — so any refusal here lands in
       the app's status line as readable text instead of a bare status. */
    const fail = (status, message) => cors(new Response(
      JSON.stringify({ error: { message: message } }),
      { status: status, headers: { "Content-Type": "application/json" } }
    ));

    if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }));

    if (rules.length && !originAllowed(origin, rules)) {
      return fail(403, "origin " + (origin || "(none)") + " is not in ALLOWED_ORIGIN — allowed: " +
        rules.map((r) => r.scheme + "//" + r.host + " (and subdomains)").join(", "));
    }
    if (rateLimited(request.headers.get("CF-Connecting-IP"))) {
      return fail(429, "too many requests from this address — try again in a minute");
    }

    /* ── B-roll routes: GIF / photo search, and the media fetch ──────────────
       Search keys live here as secrets, exactly like GEMINI_KEY. The MEDIA
       route matters more than it looks: the app draws b-roll onto the export
       canvas, and a cross-origin image TAINTS that canvas, after which
       captureStream() throws and the export produces nothing at all. Relaying
       the bytes through here makes every asset same-origin to the app, which
       can then keep it as a blob — so it behaves like uploaded footage and can
       never break the exporter. */
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    /* NOTE: there is no Tenor route. Google closed Tenor to new API clients on
       2026-01-13 and shut the API down entirely on 2026-06-30, so it is not an
       option for a new integration. Klipy (lifetime free, what Discord and
       WhatsApp moved to) is the intended GIF source and gets added here once its
       response schema is confirmed — its docs are not publicly readable, and
       guessing an API contract would ship a route that silently never works. */
    /* Klipy — the GIF source, lifetime free. The key goes in the URL PATH, which
       is unusual and exactly why it must be proxied: it cannot appear in
       client-side code at all. We relay Klipy's own status and body untouched,
       so if a parameter is wrong you see Klipy's real error rather than ours. */
    if (path === "/klipy") {
      const q = (url.searchParams.get("q") || "").slice(0, 100);
      const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit"), 10) || 8, 1), 24);
      if (!q) return fail(400, "missing ?q=");
      if (!env.KLIPY_KEY) return fail(500, "KLIPY_KEY secret is not set on the worker");
      try {
        const r = await fetch("https://api.klipy.com/api/v1/" + encodeURIComponent(env.KLIPY_KEY) +
          "/gifs/search?q=" + encodeURIComponent(q) + "&per_page=" + limit + "&page=1");
        const body = await r.text();
        return cors(new Response(body, {
          status: r.status, headers: { "Content-Type": "application/json" }
        }));
      } catch (e) {
        return fail(502, "search failed — " + ((e && e.message) || String(e)));
      }
    }

    /* ── Fallback Directors ────────────────────────────────────────────────
       Groq and Mistral are both OpenAI-compatible, so one relay serves both:
       swap the host, the key and the model. They exist so a Gemini outage costs
       a little story nuance instead of dropping the whole edit to the on-device
       planner — which is the difference between "slightly less clever" and
       "the app got dumb".

       Note the app sends these a LEANER payload (no keyframes, shorter
       transcript). Groq's free tier allows 6,000 tokens/minute and a full
       vClyps pass 1 is ~11,000 — the full payload would not fit in a single
       request, let alone a minute's budget. */
    if (path === "/groq" || path === "/mistral") {
      const isGroq = path === "/groq";
      const key = isGroq ? env.GROQ_KEY : env.MISTRAL_KEY;
      if (!key) return fail(500, (isGroq ? "GROQ_KEY" : "MISTRAL_KEY") + " secret is not set on the worker");
      if (request.method !== "POST") return fail(405, "POST only");

      const raw2 = await request.text();
      if (raw2.length > 2 * 1024 * 1024) return fail(413, "payload too large");
      let body2 = null;
      try { body2 = JSON.parse(raw2); } catch (e) { return fail(400, "body must be JSON"); }

      // same gate as the Gemini route — this must not become a free LLM relay
      let first2 = "";
      try { first2 = String(body2.messages[0].content || ""); } catch (e) {}
      if (first2.toLowerCase().indexOf(SIGNATURE) < 0) return fail(403, "not a vClyps Director request");

      /* Must stay in step with the chains in intelligence.js. An id the app
         asks for that is missing here is not rejected — it is silently
         REPLACED with ALLOWED[0], so a stale worker turns "try the next
         model" into "ask for the same dead model three times". Updated
         2026-09-05 against each vendor's own model list. */
      const ALLOWED = isGroq
        ? ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "openai/gpt-oss-20b", "openai/gpt-oss-120b"]
        : ["mistral-small-4-0-26-03", "ministral-3-8b-25-12", "mistral-medium-3-5-26-04"];
      const asked2 = String(body2.model || "");
      body2.model = ALLOWED.indexOf(asked2) >= 0 ? asked2 : ALLOWED[0];
      body2.response_format = { type: "json_object" };
      body2.max_tokens = Math.min(Math.max(parseInt(body2.max_tokens, 10) || 4096, 256), 16384);

      try {
        const r = await fetch(
          isGroq ? "https://api.groq.com/openai/v1/chat/completions"
                 : "https://api.mistral.ai/v1/chat/completions",
          { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
            body: JSON.stringify(body2) }
        );
        return cors(new Response(await r.text(), {
          status: r.status, headers: { "Content-Type": "application/json" }
        }));
      } catch (e) {
        return fail(502, "fallback director failed — " + ((e && e.message) || String(e)));
      }
    }

    if (path === "/pexels") {
      const q = (url.searchParams.get("q") || "").slice(0, 100);
      const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit"), 10) || 8, 1), 24);
      const wantVideo = url.searchParams.get("type") === "video";
      if (!q) return fail(400, "missing ?q=");
      if (!env.PEXELS_KEY) return fail(500, "PEXELS_KEY secret is not set on the worker");

      /* Pexels serves real MP4 stock video as well as photos, which is why it
         can cover MOVING b-roll on its own — no dependency on whether a GIF
         provider happens to offer a video rendition. */
      const upstream = wantVideo
        ? "https://api.pexels.com/videos/search?query=" + encodeURIComponent(q) +
          "&per_page=" + limit + "&orientation=portrait&size=medium"
        : "https://api.pexels.com/v1/search?query=" + encodeURIComponent(q) +
          "&per_page=" + limit + "&orientation=portrait";
      try {
        const r = await fetch(upstream, { headers: { Authorization: env.PEXELS_KEY } });
        const body = await r.text();
        return cors(new Response(body, {
          status: r.status, headers: { "Content-Type": "application/json" }
        }));
      } catch (e) {
        return fail(502, "search failed — " + ((e && e.message) || String(e)));
      }
    }

    if (path === "/media") {
      const src = url.searchParams.get("url") || "";
      let host = "";
      try { host = new URL(src).hostname.toLowerCase(); } catch (e) { return fail(400, "bad ?url="); }
      /* Strict host allowlist. Without it this route is an open proxy that will
         happily fetch anything on the internet on our behalf.
         Extra hosts can be added WITHOUT a code change via the optional
         MEDIA_HOSTS text variable (comma separated) — that is how Klipy's CDN
         gets allowed once we can see which host its search results point at. */
      const OK_HOSTS = ["static.klipy.com", "images.pexels.com", "videos.pexels.com", "player.vimeo.com"]
        .concat((env.MEDIA_HOSTS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
      const allowedHost = OK_HOSTS.some((h) => host === h || host.slice(-(h.length + 1)) === "." + h);
      if (!allowedHost) return fail(403, "host not allowed: " + host);
      try {
        const r = await fetch(src);
        if (!r.ok) return fail(r.status, "upstream returned " + r.status);
        const out = new Response(r.body, { status: 200 });
        out.headers.set("Content-Type", r.headers.get("Content-Type") || "application/octet-stream");
        out.headers.set("Cache-Control", "public, max-age=86400");
        return cors(out);
      } catch (e) {
        return fail(502, "media fetch failed — " + ((e && e.message) || String(e)));
      }
    }

    /* ── everything else is the Gemini Director (unchanged) ── */
    if (request.method !== "POST") return fail(405, "POST only");
    if (!env.GEMINI_KEY) return fail(500, "GEMINI_KEY secret is not set on the worker");

    const raw = await request.text();
    if (raw.length > 4 * 1024 * 1024) return fail(413, "payload too large");

    let body = null;
    try { body = JSON.parse(raw); } catch (e) { return fail(400, "body must be JSON"); }

    let firstText = "";
    try { firstText = String(body.contents[0].parts[0].text || ""); } catch (e) {}
    if (firstText.toLowerCase().indexOf(SIGNATURE) < 0) {
      return fail(403, "not a vClyps Director request");
    }

    /* Bound the cost of any single call, whatever the caller asked for. The
       ceiling is a runaway guard, NOT the app's budget — it deliberately sits
       clear of what intelligence.js asks for, because clamping the Director's
       own budget here would surface as unexplained truncation rather than as
       an error. Note that on thinking models (gemini-flash-latest resolves to
       gemini-3.6-flash today) reasoning tokens count against this too. */
    const cfg = body.generationConfig || {};
    body.generationConfig = {
      temperature: typeof cfg.temperature === "number" ? Math.min(Math.max(cfg.temperature, 0), 1) : 0.35,
      responseMimeType: "application/json",
      maxOutputTokens: Math.min(Math.max(parseInt(cfg.maxOutputTokens, 10) || 8192, 256), 32768)
    };

    /* The app may ask for a specific model, because separate models sit in
       SEPARATE capacity pools — when the busy default returns 503 ("high
       demand"), retrying on a quieter one usually succeeds where retrying the
       same one does not. Strictly allowlisted: this value lands in the upstream
       URL, so free text here would let a caller aim the worker (and the key) at
       any endpoint they liked. Unknown value silently falls back to default. */
    const MODELS = [
      /* Explicit ids, newest first. Retired together on 2026-09-05:
         gemini-flash-latest (the alias left Google's model list),
         gemini-3-flash-preview (shut down once the stable landed) and
         gemini-2.5-flash-lite ("no longer available to new users").
         gemini-2.5-flash went the same way earlier. */
      "gemini-3.8-flash",
      "gemini-3.7-flash",
      "gemini-3.5-flash-lite"
    ];
    const asked = url.searchParams.get("model") || "";
    const model = MODELS.indexOf(asked) >= 0 ? asked : MODELS[0];

    let upstream;
    try {
      upstream = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" +
          encodeURIComponent(env.GEMINI_KEY),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        }
      );
    } catch (e) {
      return fail(502, "could not reach Google — " + ((e && e.message) || String(e)));
    }

    return cors(new Response(upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": "application/json" }
    }));
  }
};
