/* ================================================================
   vClyps Intelligence Layer — AI Director v2 (story-driven)
   VevrisBrain (orchestrator/editor) -> IntelligenceEngine -> provider

   Providers, in routing priority order:
     1. VevrisModelProvider - our future proprietary model (stub today)
     2. GeminiProvider      - temporary director. Uses the app's shared
                              default key unless the user saves their own
                              in Settings (their key always wins).
     3. Backup Directors   - Groq/Mistral can provide a cloud edit.
     No provider available: reject clearly, never silently apply heuristics.

   The Director follows a strict 10-stage story pipeline (understand ->
   story -> structure -> psychology -> hooks -> strategy -> timeline ->
   captions -> effects -> confidence) and answers ONLY in structured
   JSON. Every response is stored as training data for VevrisModel.
   ================================================================ */

(function () {
  "use strict";

  const DS_KEY = "vclyps-dataset";
  const KEY_KEY = "vclyps-gemini-key";
  /* EXPLICIT model ids, and that is a reversal worth explaining.

     "gemini-flash-latest" was used because an alias cannot be retired out from
     under us. On 2026-09-05 every model in the chain answered 404 anyway — the
     alias is no longer in Google's published model list, and Google's own 404
     text now names a replacement ("use models/gemini-3.5-flash-lite"). An alias
     that silently stops resolving is worse than a version that retires loudly,
     because there is nothing to grep for when it breaks.

     So: three CURRENT stable ids, newest first, cheapest last. When these
     retire the 404 will name their replacements, the same way this one did. */
  const MODEL = "gemini-3.8-flash";

  // Shared diagnostics — every stage reports here so failures are VISIBLE.
  const DIAG = (window.VevrisDiag = window.VevrisDiag || { last: {} });
  // Secure key proxy (Cloudflare Worker — see worker.js for the one-time,
  // free deploy). The owner's API key lives ONLY on the proxy server and
  // can never be read from this app.
  //
  // Live on the Vevris Cloudflare account, verified end-to-end 2026-08-10.
  // (The retired Vantra address, vclyps-director.official-vantra.workers.dev,
  // is NOT ours any more and must never be restored here: this app POSTs
  // users' transcripts and keyframe images to whatever is named below, so a
  // namespace we do not control would hand that footage to a stranger.
  // Leaving this empty is always safer than pointing it somewhere stale —
  // the app then says "not configured" and plans every edit on-device.)
  const PROXY_URL = "https://vclyps-directory.vevrishq.workers.dev";
  // The proxy admits only the origins listed in its ALLOWED_ORIGIN variable,
  // and gates on the request itself as well: it relays only bodies whose
  // first text part names vClyps. Both briefs below open with "You are the
  // vClyps AI DIRECTOR" — keep the product name in them, or the worker will
  // refuse the call with "not a vClyps Director request".

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // A user's personal key (their own choice, stored on their device only).
  const getKey = () => {
    try { return (localStorage.getItem(KEY_KEY) || "").trim(); }
    catch (_) { return ""; } // Private/restricted storage must not disable shared access.
  };

  function directorError(message) {
    const error = new Error(message);
    error.code = "DIRECTOR_UNAVAILABLE";
    return error;
  }

  function accessMessage(message, personal) {
    if (/ALLOWED_ORIGIN/i.test(message)) return "This website address is not allowed by the AI server. Open https://vclyps.com, or ask the owner to allow this exact site address in Cloudflare. " + message;
    if (/HTTP 40[13]|API key not valid|API_KEY_INVALID|permission.denied/i.test(message)) {
      return (personal ? "The Gemini key saved on this device was refused. Remove or replace it in Settings to use the shared Director. "
        : "The shared Gemini server was refused access. The owner needs to check its API key and Google access restrictions. ") + message;
    }
    return message;
  }

  async function checkAccess() {
    if (navigator.onLine === false) throw directorError("You are offline. Reconnect to use the AI Director; your timeline has not been changed.");
    if (getKey() || !PROXY_URL) return;
    // GET never invokes a model or uploads footage. The existing proxy returns
    // 405 for allowed origins, 403 for denied ones. Check before expensive ASR.
    let res;
    try { res = await fetch(PROXY_URL, { method: "GET", cache: "no-store" }); }
    catch (_) { throw directorError("Cannot reach the AI server. Check your connection and website address (https://vclyps.com), then retry."); }
    if (res.status === 405 || res.ok) return;
    let message = "HTTP " + res.status;
    try { const data = await res.json(); if (data.error && data.error.message) message += " — " + data.error.message; } catch (_) {}
    throw directorError(accessMessage(message, false));
  }

  /* ───────── Providers ───────── */

  const VevrisModelProvider = {
    id: "vevris-model",
    label: "VevrisModel",
    // Flip to true when our own trained model ships; nothing else changes.
    available: () => false,
    plan: async () => null
  };

  const GeminiProvider = {
    id: "gemini",
    label: "Gemini Director",
    available: () => (!!PROXY_URL || !!getKey()) && navigator.onLine,
    plan: geminiPlan
  };

  /* ───────── Fallback Directors (Groq, Mistral) ─────────
     Not to match Gemini — to beat the on-device planner. When Google is
     congested the choice is not "Gemini or something slightly worse", it is
     "something slightly worse or a heuristic cut with no b-roll and a generic
     hook". Any competent model clears that bar, so redundancy across VENDORS
     matters more here than the last few points of quality.

     Both speak the OpenAI chat format, so one caller serves both. They receive
     a LEAN payload — no keyframes, shorter transcript — because Groq's free
     tier allows 6,000 tokens/minute and a full pass 1 is ~11,000. The cost is
     that these two design the story from the words alone, without seeing the
     footage. That is a real downgrade, and an acceptable one for a path that
     should almost never run. */

  function openAiCompatProvider(id, label, path, model) {
    return {
      id: id,
      label: label,
      available: () => !!PROXY_URL && navigator.onLine,
      plan: (req) => chatPlan(req, path, model)
    };
  }

  async function callChat(prompt, maxTokens, path, model) {
    const res = await fetch(PROXY_URL.replace(/\/+$/, "") + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model,
        max_tokens: maxTokens || 4096,
        temperature: 0.35,
        messages: [{ role: "user", content: prompt }]
      })
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (e) {}
    if (!res.ok) {
      const m = (data && ((data.error && (data.error.message || data.error)) || data.message)) || ("HTTP " + res.status);
      throw new Error(typeof m === "string" ? m.slice(0, 140) : "HTTP " + res.status);
    }
    let out = "";
    try { out = data.choices[0].message.content; } catch (e) { throw new Error("empty response from the director"); }
    out = String(out).replace(/^```(?:json)?/m, "").replace(/```\s*$/m, "").trim();
    try { return JSON.parse(out); }
    catch (e) {
      const salvaged = salvageJSON(out);
      if (!salvaged) throw new Error("director returned invalid JSON");
      return salvaged;
    }
  }

  /* Both fallbacks failed on 2026-09-05 for the same underlying reason: one
     hardcoded model id each, and a model id is not a stable thing. Mistral
     answered "not available in your subscription tier" (mistral-large-latest
     is paid, and the -latest aliases are gone from their docs); Groq answered
     "does not exist or you do not have access". A provider whose whole job is
     to be the backup must not carry a single point of failure of its own, so
     each now walks a chain and only gives up once every model is refused. */
  async function chatPlanOn(req, path, model) {
    // lean = transcripts only, trimmed — see the note above
    const story = await callChat(storyBrief(req) + "\n" + footageText(req, 3500), 1500, path, model);
    const edit = await callChat(editBrief(req, story) + "\n" + footageText(req, 3500), 4096, path, model);
    if (story && story.hook && !edit.hook) edit.hook = story.hook;
    if (story && story.look && !edit.look) edit.look = story.look;
    const out = normalize(edit, req);
    if (!out) throw new Error("director plan had no usable cuts");
    if (!out.story && story) out.story = story.story || null;
    out.raw = { story: story, edit: edit };
    return out;
  }

  /* Only a MODEL problem advances to the next id. A bad key, a rate limit or
     a network failure would hit every model in the chain identically, so
     walking the whole list would multiply the wait before reporting the same
     thing back. */
  const MODEL_GONE = /does not exist|no longer available|not available in your subscription|decommissioned|unknown model|invalid model|model_not_found|HTTP 404/i;

  async function chatPlan(req, path, models) {
    const list = Array.isArray(models) ? models : [models];
    let lastErr = null;
    for (let i = 0; i < list.length; i++) {
      try {
        return await chatPlanOn(req, path, list[i]);
      } catch (e) {
        lastErr = e;
        const msg = (e && e.message) || String(e);
        if (!MODEL_GONE.test(msg)) throw e;
        DIAG.last[path.replace("/", "") + "Retry"] = list[i] + " refused — " + msg.slice(0, 90);
      }
    }
    throw lastErr;
  }

  /* Flatten the footage to plain text for the chat providers — same facts the
     Gemini path sends as structured parts, minus the images. */
  function footageText(req, charBudget) {
    let budget = charBudget || 3500;
    const lines = [];
    req.media.forEach((m) => {
      let t = "SOURCE id " + m.id + " · " + m.type + " · \"" + m.name + "\" · " + (m.duration || 0).toFixed(1) + "s";
      if (m.stats) t += " · motion " + m.stats.avgMot + " · loudness " + m.stats.loud;
      if (m.transcript && m.transcript.length) {
        t += "\nTRANSCRIPT:";
        for (const c of m.transcript) {
          const row = "\n[" + c.s.toFixed(1) + "-" + c.e.toFixed(1) + "] " + c.text;
          if (budget - row.length < 0) break;
          budget -= row.length;
          t += row;
        }
      } else {
        t += "\n(no speech detected)";
      }
      lines.push(t);
    });
    return lines.join("\n");
  }

  /* Mistral moved to DATED model ids and dropped the -latest aliases, which is
     why "mistral-large-latest" resolved to something the free tier cannot
     touch. Small first, then the 8B — both are the cheap end of the range,
     which is the end a free tier actually serves. */
  const MistralProvider = openAiCompatProvider("mistral", "Mistral Director", "/mistral",
    ["mistral-small-4-0-26-03", "ministral-3-8b-25-12"]);
  /* llama, NOT qwen3.6. Qwen is a thinking model and its reasoning tokens break
     Groq's json_object validation on a long prompt — it returned HTTP 400
     "Failed to validate JSON" on pass 1 every time while sailing through the
     shorter pass 2. Llama has no thinking phase and handles both. */
  const GroqProvider = openAiCompatProvider("groq", "Groq Director", "/groq",
    ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "openai/gpt-oss-20b"]);

  /* Order = quality first, then vendor diversity. Mistral before Groq because
     its free tier is token-generous (1B/month) where Groq's is token-tight;
     Groq is last because it is the fastest, which is what you want when two
     providers have already burned time failing. */
  const ORDER = [VevrisModelProvider, GeminiProvider, MistralProvider, GroqProvider];

  /* ───────── Two-pass Director ─────────
     Pass 1 designs the STORY (no timestamps). Pass 2 EXECUTES that locked
     story into precise cuts. Splitting the job stops the model from losing
     the plot halfway through — it commits to a narrative before cutting. */

  const HARD_RULES = "HARD RULES: never cut mid-sentence (cut at sentence boundaries from the transcript timestamps) · over continuous talking, whole sentences are ATOMIC — keep or drop an entire sentence, never slice inside one, and NEVER impose fixed-interval cuts (no 'cut every 3 seconds') · the video must NEVER end mid-sentence · keep the LOCKED STORY's beat order exactly as given — if beat 1 comes from late in the recording that is a deliberate cold open, do NOT re-sort it back into chronological order · after the opener, stay chronological · never remove setup the payoff depends on · never keep a clip only for movement · retention comes from storytelling, not fast cuts.";

  /* The id shown in the JSON EXAMPLE must be a real one. It was hardcoded to 1,
     but media ids climb with every upload, generate and b-roll insert — so on
     any session past the first the example said "1" while the footage was
     "id 7". Models copy the example, normalize() then matched nothing, and the
     whole plan was discarded as "no usable cuts". Mistral hit this; Gemini
     mostly guessed right, which is why it stayed hidden. */
  function exampleId(req) {
    return (req.media && req.media[0] && req.media[0].id) || 1;
  }

  function lengthLine(req) {
    return "TARGET LENGTH: " + (req.target
      ? "aim close to " + req.target + " seconds, but finishing the story beats hitting a number."
      : "as long as the story needs — usually 60-180s for short-form; include the full setup AND payoff.") +
      " Format: " + (req.format || "auto") + ". USER DIRECTION (satisfy first): " +
      (req.prompt ? '"' + req.prompt + '"' : "(none — you decide; make it the most watchable story possible).");
  }

  // PASS 1 — understand the footage and design the story (no exact cuts yet)
  function storyBrief(req) {
    const L = [];
    L.push("You are the vClyps AI DIRECTOR: an Oscar-winning editor + viral short-form strategist. This is STEP 1 of 2 — design the STORY. Do NOT choose final timestamps yet.");
    L.push(BRANDING_RULE);
    L.push("You receive transcripts with timestamps, audio/motion stats, and keyframe images so you can SEE the footage. Study it all first: what happens, who/what is involved, the emotional payoff, and what the viewer is waiting for.");
    L.push("Design the video on the proven short-form spine, IN THIS ORDER: HOOK (0-3s, stops the scroll) → CONTEXT (immediately orient the viewer: who/what/where/why it matters — a hook with no context loses people) → BODY/PAYOFF (deliver on the hook, escalating) → CTA (end).");
    /* The speaker usually ALREADY says their own hook — the boldest claim, the
       number, the reversal — and inventing a new line on top of it produces
       something generic that contradicts the footage. Find theirs first. */
    L.push("FINDING THE HOOK — this decides whether the video works. Read the transcript for the line the speaker ALREADY says that is most arresting: the boldest claim, the surprising number, the reversal, the thing that sounds like a mistake until it isn't, the moment they get excited. Use THAT moment as the hook beat, and base the hook line on THEIR words — tighten or shorten it, but do not invent a new claim and do not summarise. Only write an original line if nothing in the transcript can carry it. A hook that promises something the footage never delivers is worse than no hook.");
    /* Was "keep chronological order except a cold-open hook" — permission, not
       instruction, so the model took the safe chronological path every single
       time. Creators very commonly record the hook LAST (they work out what the
       video is about by making it), so the strongest opener is frequently in the
       final seconds. This now requires an active decision. */
    L.push("SEARCH THE WHOLE CLIP FOR THE OPENER, INCLUDING THE END. Creators very often record their hook LAST, after they know what the video became — so the most arresting moment is frequently in the final seconds, not the first. Judge every region on how well it stops a scroll, not on where it sits in the recording. If the best opener is NOT the earliest moment, make it beat 1 anyway (a cold open) and then continue chronologically from the start of the story. Do not default to chronological order simply because it is safer; opening on throat-clearing, setup or a greeting wastes the only three seconds that matter.");
    L.push(lengthLine(req));
    L.push("Respond with ONLY this compact JSON — list beats IN FINAL PLAYBACK ORDER. from/to are the rough source-time regions that serve each beat (refined in step 2). Chronological except a cold-open hook:");
    L.push(JSON.stringify({
      story: "one-sentence summary of the whole video",
      hook: "the single best on-screen hook line for 0s",
      // real id, not a hardcoded 1 — see the note in editBrief
      beats: [{ beat: "hook|context|body|payoff|cta", says: "what this beat delivers", mediaId: exampleId(req), from: 0.0, to: 5.0 }],
      look: "none|cinematic|vivid|warm|cool|noir|vintage|dreamy",
      confidence: 0.9
    }));
    return L.join("\n");
  }

  // PASS 2 — execute the locked story into precise cuts + captions
  function editBrief(req, story) {
    const L = [];
    L.push("You are the vClyps AI DIRECTOR. This is STEP 2 of 2 — EXECUTE the locked story below into a precise edit using the transcript timestamps.");
    L.push(BRANDING_RULE);
    L.push("LOCKED STORY (do not change the narrative or beat order): " + JSON.stringify(story));
    L.push(HARD_RULES);
    L.push(lengthLine(req));
    L.push("Turn each beat into precise kept clips. Captions are SHORT phrases (≤5 words) shown one at a time, centered, synced to speech — at most 40. Every 'reason' names the beat it serves, ≤12 words.");
    L.push("TEXTS: the hook line is REQUIRED — text at 0.1s that creates a curiosity gap. Never a summary, never a greeting.");
    /* Phrased as an EXPECTATION, not an option. The earlier wording ended with
       "skip b-roll entirely rather than forcing it", and the model took that
       invitation every single time — b-roll came back as [] on every generate,
       so the feature looked broken when it was simply being declined. */
    L.push("BROLL — include 2-3 items. Short-form without cutaways feels flat, so find the moments that earn one: a reaction to punctuate, a thing or place being described, a joke to land. 'after' is the index of the kept clip it follows (spread them out, not all after clip 0). 'query' is 2-4 plain searchable words — the SUBJECT only, never a sentence. CHOOSING kind — vary it, do not reach for a GIF every time. gif = a reaction, a joke, an emotion, something absurd. photo = a SPECIFIC named thing, person, product, place or object the speaker mentions ('my old laptop', 'Tokyo', 'the receipt') — a real photograph reads as evidence where a GIF reads as a punchline, and most talking-head videos name more concrete things than they make jokes. video = movement or atmosphere (a city at night, waves, a crowd). Aim for a MIX across the items rather than three of the same kind. The speaker KEEPS TALKING underneath all of them — b-roll never interrupts the audio. mode: leave it out for the default (a square panel above the captions, speaker still visible); use 'cover' only when the b-roll should briefly take the whole frame. Use fewer than 2 only if the footage genuinely offers no moment worth punctuating.");
    L.push("Respond with ONLY this compact JSON, short enough to finish completely:");
    L.push(JSON.stringify({
      editPlan: [{ mediaId: exampleId(req), in: 0.0, out: 4.2, beat: "hook|context|body|payoff|cta", reason: "brief" }],
      captions: [{ text: "short phrase", start: 0.0, dur: 2.0 }],
      texts: [{ text: "on-screen hook line", start: 0.1, dur: 2.2, pos: "top", size: 38 }],
      broll: [{ after: 0, query: "shocked reaction", kind: "gif", dur: 1.5 }],
      effects: [{ clip: 0, type: "punch-in|slow-mo|speed-up" }],
      reasoning: ["≤3 brief decisions"],
      confidence: 0.95
    }));
    return L.join("\n");
  }

  function footageParts(req, includeFrames) {
    const parts = [];
    let charBudget = 9000, frameBudget = includeFrames ? 12 : 0;
    req.media.forEach((m) => {
      let txt = "SOURCE id " + m.id + " · " + m.type + " · \"" + m.name + "\" · " + (m.duration || 0).toFixed(1) + "s";
      if (m.stats) {
        txt += " · motion " + m.stats.avgMot + " · loudness " + m.stats.loud + (m.stats.bpm ? " · ~" + m.stats.bpm + " bpm" : "");
      }
      if (m.transcript && m.transcript.length) {
        txt += "\nTRANSCRIPT:";
        for (const c of m.transcript) {
          const row = "\n[" + c.s.toFixed(1) + "-" + c.e.toFixed(1) + "] " + c.text;
          if (charBudget - row.length < 0) break;
          charBudget -= row.length;
          txt += row;
        }
      } else {
        txt += "\n(no speech detected)";
      }
      parts.push({ text: txt });
      (m.keyframes || []).forEach((kf) => {
        if (frameBudget <= 0) return;
        const b64 = (kf.data || "").split(",")[1];
        if (!b64) return;
        frameBudget--;
        parts.push({ text: "keyframe of source " + m.id + " at " + kf.t + "s:" });
        parts.push({ inlineData: { mimeType: "image/jpeg", data: b64 } });
      });
    });
    return parts;
  }

  // one Gemini round-trip → parsed (salvaged) object
  async function callGemini(parts, maxTokens, model) {
    const key = getKey();
    const m = model || MODEL;
    const body = {
      contents: [{ parts: parts }],
      generationConfig: { temperature: 0.35, responseMimeType: "application/json", maxOutputTokens: maxTokens || 8192 }
    };
    const url = key
      ? "https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent?key=" + encodeURIComponent(key)
      : PROXY_URL + (PROXY_URL.indexOf("?") >= 0 ? "&" : "?") + "model=" + encodeURIComponent(m);
    const res = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    });
    if (!res.ok) {
      let msg = "HTTP " + res.status;
      try {
        const ej = JSON.parse(await res.text());
        if (ej.error && ej.error.message) msg += " — " + String(ej.error.message).slice(0, 140);
      } catch (e2) {}
      throw new Error(accessMessage(msg, !!key));
    }
    const data = await res.json();
    const cand = (data.candidates && data.candidates[0]) || null;
    let text = "";
    try { text = cand.content.parts[0].text; } catch (e) { throw new Error("empty response from the director"); }
    text = text.replace(/^```(?:json)?/m, "").replace(/```\s*$/m, "").trim();
    const truncated = cand && cand.finishReason === "MAX_TOKENS";
    let obj = null;
    try { obj = JSON.parse(text); }
    catch (e) {
      obj = salvageJSON(text);
      if (!obj) throw new Error(truncated ? "director response was cut off (too long)" : "director returned invalid JSON");
    }
    return obj;
  }

  /* One retry, then give up. A single hiccup on either pass used to drop the
     whole edit to the on-device planner — which produces a visibly simpler cut
     and no b-roll at all, so an intermittent network blip looked like the app
     had got dumber. Only transient classes are retried; a bad key or a refused
     origin fails immediately rather than being asked twice. */
  const TRANSIENT = /HTTP 5\d\d|HTTP 429|empty response|cut off|invalid JSON|fetch|network/i;

  /* Three attempts, backing off, and MOVING MODEL as it goes.

     Google returns 503 "this model is experiencing high demand" on the popular
     default often enough to matter — measured four calls in a row at one point
     and got 503, 503, 200, 503. So the failure is intermittent rather than
     total, which is exactly the shape retrying fixes: the earlier single retry
     at 900ms was simply too soon and too few.

     Each attempt also asks for a DIFFERENT model, because separate models sit
     in separate capacity pools — a spike on the newest flash says nothing about
     the previous one. The chain runs newest → most established, so quality
     degrades gracefully rather than failing.

     The jitter is not decoration: without it every client caught by the same
     spike retries in lockstep and collides again. */
  /* Retired here on 2026-09-05, all three at once: gemini-flash-latest (alias
     dropped from the model list), gemini-3-flash-preview (previews are shut
     down once the stable lands) and gemini-2.5-flash-lite ("no longer available
     to new users").
     gemini-2.5-flash was here before that and is also RETIRED — it answers 404 "no longer
     available to new users". A dead model in the chain is worse than a missing
     one, because 404 is not transient, so it aborted the retry loop before the
     third model was ever tried. */
  const MODEL_CHAIN = [MODEL, "gemini-3.7-flash", "gemini-3.5-flash-lite"];

  /* A model that is gone or unknown should advance to the NEXT model, not kill
     the run. Distinct from TRANSIENT (worth retrying the same thing) and from
     a bad key (worth stopping immediately). */
  const MODEL_DEAD = /HTTP 404|no longer available|not found|not supported|unknown model/i;
  const BACKOFF_MS = [0, 1200, 3500];

  /* Remember what worked. A spike lasts longer than one generate, so starting
     pass 2 on the model pass 1 just proved is busy wastes a retry and several
     seconds. Resets each page load, so a recovered service is picked back up. */
  let lastGoodModel = null;

  function chain() {
    if (!lastGoodModel || lastGoodModel === MODEL_CHAIN[0]) return MODEL_CHAIN;
    return [lastGoodModel].concat(MODEL_CHAIN.filter((m) => m !== lastGoodModel));
  }

  async function callWithRetry(parts, maxTokens) {
    const MODELS = chain();
    let lastErr = null;
    for (let i = 0; i < MODELS.length; i++) {
      if (BACKOFF_MS[i]) {
        await new Promise((r) => setTimeout(r, BACKOFF_MS[i] + Math.random() * 500));
      }
      try {
        const out = await callGemini(parts, maxTokens, MODELS[i]);
        lastGoodModel = MODELS[i];
        if (i > 0) DIAG.last.geminiRetry = "recovered on " + MODELS[i] + " (attempt " + (i + 1) + ")";
        return out;
      } catch (e) {
        lastErr = e;
        const msg = (e && e.message) || String(e);
        // a bad key or refused origin will fail identically three times — don't
        // make the user wait five seconds to be told the same thing. A retired
        // model is different: move on to the next one immediately.
        if (!TRANSIENT.test(msg) && !MODEL_DEAD.test(msg)) throw e;
        DIAG.last.geminiRetry = "attempt " + (i + 1) + " on " + MODELS[i] + " — " + msg;
      }
    }
    throw lastErr;
  }

  async function geminiPlan(req) {
    const key = getKey();
    if (!PROXY_URL && !key) return null;

    /* 4096, not 2048: gemini-flash-latest now resolves to a THINKING model, and
       reasoning tokens are drawn from this same budget. Pass 1 was measured
       spending 489 on thinking for 200 of actual answer — a longer transcript
       can consume the whole allowance and return a candidate with no content,
       which reads as "the Director failed" for no visible reason. */
    const story = await callWithRetry([{ text: storyBrief(req) }].concat(footageParts(req, true)), 4096);

    // Pass 2 — EXECUTE the story into precise cuts (transcripts only; already "seen")
    const edit = await callWithRetry([{ text: editBrief(req, story) }].concat(footageParts(req, false)), 8192);
    if (story && story.hook && !edit.hook) edit.hook = story.hook;
    if (story && story.look && !edit.look) edit.look = story.look;

    const out = normalize(edit, req);
    if (!out) throw new Error("director plan had no usable cuts");
    if (!out.story && story) out.story = story.story || null;
    if (out.confidence == null && story && typeof story.confidence === "number") out.confidence = story.confidence;
    out.raw = { story: story, edit: edit }; // both passes → richer training data
    return out;
  }

  /* Recover a usable object from truncated or slightly-malformed JSON:
     balance the open braces/brackets and drop any dangling partial tail. */
  function salvageJSON(text) {
    if (!text) return null;
    const start = text.indexOf("{");
    if (start < 0) return null;
    const s = text.slice(start);
    const stack = [];
    let inStr = false, esc = false, lastSafe = -1;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (esc) { esc = false; continue; }
      if (ch === "\\") { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === "{" || ch === "[") stack.push(ch);
      else if (ch === "}" || ch === "]") { stack.pop(); if (stack.length === 1) lastSafe = i; }
    }
    let frag = s;
    if (inStr) frag += '"';
    frag = frag.replace(/,\s*$/, "");
    const st = stack.slice();
    // if we ended mid-string or mid-number, trim back to the last complete
    // top-level array element, then re-close
    let repaired = frag;
    for (let i = st.length - 1; i >= 0; i--) repaired += st[i] === "{" ? "}" : "]";
    try { return JSON.parse(repaired); } catch (e) {}
    if (lastSafe > 0) {
      let frag2 = s.slice(0, lastSafe + 1);
      // reclose whatever remained open before lastSafe
      const st2 = [];
      let inS = false, es = false;
      for (let i = 0; i < frag2.length; i++) {
        const ch = frag2[i];
        if (es) { es = false; continue; }
        if (ch === "\\") { es = true; continue; }
        if (ch === '"') { inS = !inS; continue; }
        if (inS) continue;
        if (ch === "{" || ch === "[") st2.push(ch);
        else if (ch === "}" || ch === "]") st2.pop();
      }
      for (let i = st2.length - 1; i >= 0; i--) frag2 += st2[i] === "{" ? "}" : "]";
      try { return JSON.parse(frag2); } catch (e) {}
    }
    return null;
  }

  /* ───────── Validation: the Director proposes, the editor verifies ───────── */

  const BRANDING_RULE = "NO EDITOR BRANDING: never add Gemini, Google, Veo, Groq, Mistral, vClyps or Vevris logos, watermarks, sparkle marks, signatures, credits, 'powered by' text, branded intros/outros or promotional CTAs. You are the invisible editor, not the subject. This applies to hooks, titles, captions and b-roll searches. Preserve genuine speech and source content; a real discussion of an AI product is not an editor credit. Do not invent attribution. Do not request stock clips for provider logos.";

  function brandingGuard(req) {
    const providers = /\b(?:gemini|google|veo|groq|mistral|vclyps|vevris|openai|chatgpt)\b/ig;
    const source = (req.media || []).flatMap((m) => (m.transcript || []).map((t) => t.text || "")).join(" ").toLowerCase();
    const topic = source + " " + String(req.prompt || "").toLowerCase();
    return (value, caption) => {
      const text = String(value || "");
      const names = text.match(providers);
      if (!names) return true;
      // Verbatim speech stays intact, including a genuine spoken credit.
      if (caption) return source.includes(text.toLowerCase());
      if (/powered\s+by|(?:made|edited|generated|created)\s+(?:with|by|using)|watermark|trademark|signature|\bcredit(?:s)?\b/i.test(text)) return false;
      // Product discussion can use the product name; unrelated edits cannot.
      return names.every((name) => new RegExp("\\b" + name + "\\b", "i").test(topic));
    };
  }

  function normalize(plan, req) {
    if (!plan) return null;
    const brandSafe = brandingGuard(req);
    // editPlan may be a direct array (v2 schema), {keep:[...]} (v1), or clips
    const keep = Array.isArray(plan.editPlan) ? plan.editPlan
      : (plan.editPlan && Array.isArray(plan.editPlan.keep)) ? plan.editPlan.keep
      : Array.isArray(plan.clips) ? plan.clips
      : null;
    if (!keep || !keep.length) return null;

    const byId = {};
    req.media.forEach((m) => { byId[String(m.id)] = m; });
    const clips = [];
    keep.forEach((sg) => {
      /* Forgiving on purpose. With a single source there is only one thing the
         plan can possibly mean, so a wrong id is a typo rather than an
         ambiguity — discarding the entire edit over it (and falling back to the
         on-device planner) is the worst possible reading of the mistake. */
      const m = byId[String(sg.mediaId)] || (req.media.length === 1 ? req.media[0] : null);
      if (!m) return;
      const dur = m.duration || 3;
      const a = clamp(+sg.in || 0, 0, Math.max(0, dur - 0.3));
      const b = clamp(+sg.out || a + 2, a + 0.3, dur);
      clips.push({ mediaId: m.id, in: a, out: b, reason: sg.reason ? String(sg.reason).slice(0, 200) : "" });
    });
    if (!clips.length) return null;

    const norm = (arr, defPos, defSize) => (Array.isArray(arr) ? arr : [])
      .filter((t) => t && t.text)
      .slice(0, 80)
      .map((t) => ({
        text: String(t.text).slice(0, 90),
        start: Math.max(0, +t.start || 0),
        dur: clamp(+t.dur || 2, 0.4, 15),
        pos: ["top", "center", "bottom"].includes(t.pos) ? t.pos : defPos,
        size: clamp(+t.size || defSize, 14, 88),
        color: "#ffffff"
      }));

    const effects = (Array.isArray(plan.effects) ? plan.effects : [])
      .filter((e) => e && ["punch-in", "slow-mo", "speed-up"].includes(e.type))
      .slice(0, 12)
      .map((e) => ({ clip: Math.max(0, Math.floor(+e.clip || 0)), type: e.type }));

    // texts must include the chosen hook line even if the model only put it in `hook`
    let texts = norm(plan.texts, "top", 38).filter((t) => brandSafe(t.text));
    if (!texts.length && plan.hook && brandSafe(plan.hook)) {
      texts = [{ text: String(plan.hook).slice(0, 90), start: 0.1, dur: 2.2, pos: "top", size: 40, color: "#ffffff" }];
    }
    const storySummary = typeof plan.story === "string" ? plan.story
      : (plan.story && plan.story.summary) ? plan.story.summary : null;

    /* Capped at 3. Each item costs a search AND a file download, and Klipy's
       free test key allows 100 searches an hour — an unbounded list would burn
       that on a single generate, and more than a few cutaways stops reading as
       editing anyway. */
    /* `after` MUST be clamped against the real clip count here, where we know
       it. It was only floored at 0, so a Director that said "after clip 5" on a
       3-clip edit sailed through and app.js clamped it to the end of the
       timeline — every cutaway piled up after the video finished, which is
       exactly as useless as it sounds.
       Out-of-range values are SPREAD rather than clamped: clamping would stack
       them all on the last clip, which is the same bug wearing a hat. */
    const last = clips.length - 1;
    const rawBroll = (Array.isArray(plan.broll) ? plan.broll : [])
      .filter((b) => b && b.query && brandSafe(b.query))
      .slice(0, 3);
    const taken = {};
    const broll = rawBroll.map((b, i) => {
      let after = Math.floor(+b.after);
      if (!isFinite(after) || after < 0 || after > last) {
        // evenly through the middle of the timeline, never trailing off the end
        after = Math.min(last, Math.floor(((i + 1) * clips.length) / (rawBroll.length + 1)));
      }
      // two cutaways on the same clip play back to back, which reads as a
      // glitch rather than an edit — nudge to the next free slot
      while (taken[after] && after < last) after++;
      while (taken[after] && after > 0) after--;
      taken[after] = true;
      return {
        after: after,
        query: String(b.query).slice(0, 60),
        kind: ["gif", "photo", "video"].indexOf(b.kind) >= 0 ? b.kind : "gif",
        mode: b.mode === "cover" ? "cover" : "square",
        dur: clamp(+b.dur || 1.6, 0.6, 4)
      };
    });

    return {
      clips: clips,
      broll: broll,
      look: plan.look,
      captions: norm(plan.captions, "center", 30).filter((t) => brandSafe(t.text, true)),
      texts: texts,
      effects: effects,
      story: storySummary,
      confidence: typeof plan.confidence === "number" ? clamp(plan.confidence, 0, 1) : null,
      reasons: Array.isArray(plan.reasoning) ? plan.reasoning.slice(0, 6).map(String) : [],
      raw: plan // full director output — becomes training data
    };
  }

  /* ───────── Routing ───────── */

  async function plan(req) {
    for (const p of ORDER) {
      let ok = false;
      try { ok = p.available(); } catch (e) { ok = false; }
      /* Every provider reports, not just Gemini. With a chain, a silent
         fallback is worse than no fallback: you cannot tell a working
         redundancy from a broken one, and "why is this edit worse today"
         becomes unanswerable. */
      if (!ok) {
        DIAG.last[p.id] = !navigator.onLine ? "offline" : "not configured";
        continue;
      }
      try {
        const r = await p.plan(req);
        if (r && r.clips && r.clips.length) {
          r.provider = p.id;
          r.providerLabel = p.label;
          DIAG.last.provider = p.id;
          DIAG.last[p.id] = "ok";
          return r;
        }
        DIAG.last[p.id] = "returned no usable plan";
      } catch (e) {
        DIAG.last[p.id] = (e && e.message) || String(e);
      }
    }
    DIAG.last.provider = "unavailable";
    throw directorError("No AI Director is available. Your timeline has not been changed. Gemini: " + (DIAG.last.gemini || "unavailable") + ". Check the connection/settings and retry.");
  }

  /* ───────── Training dataset (local, exportable) ───────── */

  function record(entry) {
    try {
      const arr = JSON.parse(localStorage.getItem(DS_KEY) || "[]");
      // stamped from version.js — training data has to say which build produced
      // it, or a later model cannot tell good examples from ones made by a bug
      const stamp = window.VevrisVersion
        ? window.VevrisVersion.stamp()
        : { app: "vClyps", version: "unknown", build: 0 };
      arr.push(Object.assign({ t: new Date().toISOString() }, stamp, entry));
      while (arr.length > 300) arr.shift();
      localStorage.setItem(DS_KEY, JSON.stringify(arr));
    } catch (e) { /* storage full or blocked — training data is best-effort */ }
  }

  function datasetCount() {
    try { return JSON.parse(localStorage.getItem(DS_KEY) || "[]").length; } catch (e) { return 0; }
  }

  function exportDataset() {
    const blob = new Blob([localStorage.getItem(DS_KEY) || "[]"], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "vclyps-training-data.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }

  function clearDataset() {
    localStorage.removeItem(DS_KEY);
  }

  window.IntelligenceEngine = {
    checkAccess: checkAccess,
    plan: plan,
    record: record,
    datasetCount: datasetCount,
    exportDataset: exportDataset,
    clearDataset: clearDataset,
    hasGemini: () => !!PROXY_URL || !!getKey(),
    // media.js needs the same worker for b-roll search; one source of truth
    proxy: () => PROXY_URL
  };

  // Fold the distilled editing-knowledge corpus into the training dataset
  // (once per corpus version). Collection only — behavior unchanged.
  try {
    if (window.VEVRIS_KNOWLEDGE && !localStorage.getItem("vclyps-knowledge-v" + window.VEVRIS_KNOWLEDGE.version)) {
      record({ kind: "knowledge", corpus: window.VEVRIS_KNOWLEDGE });
      localStorage.setItem("vclyps-knowledge-v" + window.VEVRIS_KNOWLEDGE.version, "1");
    }
  } catch (e) {}
})();
