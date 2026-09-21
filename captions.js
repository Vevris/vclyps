/* ═══════════════════════════════════════════════════════════════════════════
   vClyps — word-timed karaoke captions
   The editing app by Vevris.

   Short-form captions: two or three words on screen at a time, the spoken word
   lit in crimson. Burned into the picture at export, so they survive every
   platform rather than relying on a sidecar subtitle file nobody renders.

   Nothing here needs a build step, a server, or an API key. Word timings come
   from the Whisper model brain.js already loads on demand; the only change is
   asking it for word granularity instead of segments.

   Three parts, in the order they run:

     transcribeWords()   media  → word timings, in SOURCE time
     buildCues()         words  → short cues, in SOURCE time
     mapCuesToTimeline() cues   → the same cues in TIMELINE time
     drawCaptions()      cues   → pixels, called once per exported frame

   The source→timeline split matters: Whisper times a word against the original
   file, but the editor trims and reorders clips underneath it. Mapping late,
   rather than re-transcribing per clip, keeps one transcript per media item no
   matter how many times it appears on the timeline.
   ═══════════════════════════════════════════════════════════════════════════ */

(function (global) {
  "use strict";

  /* ═══════════ STYLE ═══════════ */

  /* Sizes are fractions of the canvas width, never pixels, so a 360px preview
     and a 1080p export are the same picture. */
  var STYLES = {
    punch: {
      label: "Punch",
      font: '"Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif',
      weight: 900,
      size: 0.078,          /* of canvas width */
      upper: true,
      tracking: 0.01,
      idle: "#ffffff",
      active: "#dc143c",    /* Vevris crimson */
      stroke: "#000000",
      strokeScale: 0.16,
      shadow: 0.55,
      pill: null,
      baseline: 0.76,       /* of canvas height */
      pop: 1.08
    },
    block: {
      label: "Block",
      font: '"Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif',
      weight: 900,
      size: 0.072,
      upper: true,
      tracking: 0.012,
      idle: "#ffffff",
      active: "#ffffff",
      stroke: "#000000",
      strokeScale: 0.14,
      shadow: 0.45,
      pill: "#dc143c",      /* solid crimson behind the spoken word */
      baseline: 0.76,
      pop: 1.0
    },
    clean: {
      label: "Clean",
      font: '"Helvetica Neue", Arial, system-ui, sans-serif',
      weight: 700,
      size: 0.056,
      upper: false,
      tracking: 0,
      idle: "#f2f2f2",
      active: "#dc143c",
      stroke: "#000000",
      strokeScale: 0.1,
      shadow: 0.7,
      pill: null,
      baseline: 0.8,
      pop: 1.0
    }
  };

  /* ═══════════ CHUNKING ═══════════ */

  var DEFAULTS = {
    maxWords: 3,
    maxChars: 24,
    pause: 0.35,      /* a silence this long forces a new cue */
    minDur: 0.5,      /* stops one-frame flashes */
    hold: 0.4         /* how long a cue lingers past its last word */
  };

  var SENTENCE_END = /[.!?…]["')\]]?$/;
  var CLAUSE_END = /[,;:—–]["')\]]?$/;

  /* Words → cues. This is what makes captions read like short-form rather than
     a caption track: a cap on words AND characters (one long word can fill a
     line on its own), breaks at punctuation and real pauses, and no orphans. */
  function buildCues(words, opts) {
    var cfg = Object.assign({}, DEFAULTS, opts || {});

    var clean = (words || [])
      .map(function (w) { return { text: String(w.text || "").trim(), start: +w.start, end: +w.end }; })
      .filter(function (w) { return w.text && w.end > w.start; });

    if (!clean.length) return [];

    var groups = [], cur = [];

    function widthWith(group, word) {
      var n = word.text.length;
      for (var i = 0; i < group.length; i++) n += group[i].text.length;
      return n + group.length; /* spaces */
    }

    for (var i = 0; i < clean.length; i++) {
      var w = clean[i];
      var prev = cur.length ? cur[cur.length - 1] : null;
      var gap = prev ? w.start - prev.end : 0;

      var overflow = cur.length >= cfg.maxWords || widthWith(cur, w) > cfg.maxChars;
      var afterStop = prev && SENTENCE_END.test(prev.text);
      var afterPause = prev && gap >= cfg.pause;
      /* Only honour a comma once the line is carrying its weight, or every
         fragment becomes a one-word cue. */
      var afterClause = prev && CLAUSE_END.test(prev.text) && cur.length >= 2;

      if (cur.length && (overflow || afterStop || afterPause || afterClause)) {
        groups.push(cur); cur = [];
      }
      cur.push(w);
    }
    if (cur.length) groups.push(cur);

    foldOrphans(groups, cfg);
    return toCues(groups, cfg);
  }

  /* A trailing one-word cue reads as a mistake. Merge it backwards where the
     caps allow — a four-word line beats a one-word flash. */
  function foldOrphans(groups, cfg) {
    for (var i = groups.length - 1; i > 0; i--) {
      if (groups[i].length !== 1) continue;
      var prev = groups[i - 1];
      var last = prev[prev.length - 1];

      /* Never fold across a sentence end or a real pause — those breaks are
         intentional. */
      if (SENTENCE_END.test(last.text)) continue;
      if (groups[i][0].start - last.end >= cfg.pause) continue;

      var merged = prev.concat(groups[i]);
      var chars = merged.reduce(function (n, w) { return n + w.text.length; }, 0) + merged.length - 1;
      if (merged.length > cfg.maxWords + 1 || chars > cfg.maxChars) continue;

      groups[i - 1] = merged;
      groups.splice(i, 1);
    }
  }

  function toCues(groups, cfg) {
    var cues = groups.map(function (words) {
      return { words: words, start: words[0].start, end: words[words.length - 1].end };
    });

    for (var i = 0; i < cues.length; i++) {
      var c = cues[i], next = cues[i + 1];
      c.end = next ? Math.min(c.end + cfg.hold, next.start) : c.end + cfg.hold;
      if (c.end - c.start < cfg.minDur) {
        var want = c.start + cfg.minDur;
        c.end = next ? Math.min(want, next.start) : want;
      }
      if (c.end <= c.start) c.end = c.start + 0.1;  /* degenerate model timings */
    }
    return cues;
  }

  /* ═══════════ TRANSCRIPTION (word-level) ═══════════ */

  var asr = null, asrLoading = null;

  var ASR_MODEL = "Xenova/whisper-tiny.en";
  var ASR_FLAG = "vclyps-asr-ready";

  /* Ask the browser to KEEP our storage. transformers.js caches the model in
     Cache Storage, which survives reloads and sessions — but by default it is
     "best-effort" and a phone low on space may quietly evict it, throwing away
     a download the user already waited through. Persistent storage is granted
     silently to engaged/installed sites; a refusal costs nothing. This also
     protects the IndexedDB copies of the user's footage that back
     session-resume, so it is worth asking for either way. */
  function keepStorage() {
    try {
      if (global.navigator && navigator.storage && navigator.storage.persist) {
        navigator.storage.persist();
      }
    } catch (e) {}
  }

  function flagged() {
    try { return global.localStorage.getItem(ASR_FLAG) === "1"; } catch (e) { return false; }
  }

  /* Is the model ACTUALLY on this device right now? The localStorage flag alone
     is not trustworthy: it and Cache Storage are evicted independently, so the
     flag can survive while the 40 MB model is gone. Everything that promises
     "transcription is free from here" must ask the cache itself, or it will
     eventually promise free and deliver a long download. */
  async function modelReady() {
    if (asr) return true;
    try {
      if (!global.caches || !global.caches.keys) return flagged();
      var names = await global.caches.keys();
      for (var i = 0; i < names.length; i++) {
        if (names[i].indexOf("transformers") < 0) continue;
        var reqs = await (await global.caches.open(names[i])).keys();
        for (var k = 0; k < reqs.length; k++) {
          if (reqs[k].url.indexOf("whisper-tiny.en") >= 0) return true;
        }
      }
      return false;
    } catch (e) { return flagged(); }
  }

  /* Same model brain.js uses, asked for word timings instead of segments.
     Loaded on demand so the editor stays light until captions are wanted. */
  function loadASR(say) {
    if (asr) return Promise.resolve(asr);
    if (!asrLoading) {
      asrLoading = (async function () {
        say("Downloading the speech model (first time only)…");
        var T = await import("https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2");
        T.env.allowLocalModels = false;
        asr = await T.pipeline("automatic-speech-recognition", "Xenova/whisper-tiny.en", {
          progress_callback: function (p) {
            if (p.status === "progress" && p.progress) {
              say("Downloading the speech model… " + Math.round(p.progress) + "%");
            }
          }
        });
        /* Fast hint for later sessions; modelReady() still verifies against the
           real cache, because this flag can outlive the files it describes. */
        try { global.localStorage.setItem(ASR_FLAG, "1"); } catch (e) {}
        keepStorage();   // now there IS something worth not evicting
        return asr;
      })();
    }
    return asrLoading;
  }

  /* Decodes to 16 kHz mono — Whisper's native rate, so anything richer is
     wasted work — then returns one entry per word with its offset. */
  async function transcribeWords(item, say) {
    if (item.words !== undefined) return item.words;
    say = say || function () {};

    var model = await loadASR(say);
    say("Timing words in “" + (item.name || "clip") + "”…");

    var buf = await (await fetch(item.url)).arrayBuffer();
    var probe = new (window.AudioContext || window.webkitAudioContext)();
    var audio = await probe.decodeAudioData(buf);
    probe.close();

    var off = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
    var src = off.createBufferSource();
    src.buffer = audio;
    src.connect(off.destination);
    src.start();
    var mono = (await off.startRendering()).getChannelData(0);

    var out = await model(mono, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: "word"
    });

    item.words = (out.chunks || [])
      .map(function (c) {
        var t = c.timestamp || [];
        return { text: String(c.text || "").trim(), start: t[0] || 0, end: t[1] || (t[0] || 0) + 0.3 };
      })
      .filter(function (w) { return w.text && w.end > w.start; });

    return item.words;
  }

  /* ═══════════ SOURCE TIME → TIMELINE TIME ═══════════ */

  /* Each clip shows a window of its source. A word is visible only if it falls
     inside that window, and its on-screen moment is shifted by where the clip
     sits on the timeline. Cues are rebuilt per clip so a trim never leaves a
     half-spoken line stranded. */
  function mapCuesToTimeline(clips, opts) {
    var out = [];

    (clips || []).forEach(function (clip) {
      var words = clip.words || (clip.media && clip.media.words);
      if (!words || !words.length) return;

      var inPoint = clip.in || 0;
      var outPoint = clip.out != null ? clip.out : Infinity;
      var atTimeline = clip.timelineStart || 0;
      var rate = clip.speed || 1;

      var visible = words
        .filter(function (w) { return w.end > inPoint && w.start < outPoint; })
        .map(function (w) {
          /* Clamp to the trim so a word cut in half still shows for the part
             that survives, rather than vanishing or overhanging. */
          var s = Math.max(w.start, inPoint);
          var e = Math.min(w.end, outPoint);
          return {
            text: w.text,
            start: atTimeline + (s - inPoint) / rate,
            end: atTimeline + (e - inPoint) / rate
          };
        });

      buildCues(visible, opts).forEach(function (c) { out.push(c); });
    });

    out.sort(function (a, b) { return a.start - b.start; });

    /* Emojis are chosen only once the whole timeline exists, because the
       neighbouring cues are what disambiguate a three-word line — "watch"
       alone is a coin flip, "watch" next to "we're late" is not. Opt out with
       {emoji:false}. */
    if (global.VevrisEmoji && (!opts || opts.emoji !== false)) {
      global.VevrisEmoji.attachToCues(out, opts && opts.emojiCfg);
    }
    return out;
  }

  /* ═══════════ LOOKUP ═══════════ */

  function cueAt(cues, t) {
    var lo = 0, hi = cues.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1, c = cues[mid];
      if (t < c.start) hi = mid - 1;
      else if (t >= c.end) lo = mid + 1;
      else return c;
    }
    return null;
  }

  function activeIndex(cue, t) {
    for (var i = 0; i < cue.words.length; i++) {
      if (t >= cue.words[i].start && t < cue.words[i].end) return i;
    }
    /* Between words, keep the last one lit so the line never goes flat. */
    var last = -1;
    for (var j = 0; j < cue.words.length; j++) if (t >= cue.words[j].start) last = j;
    return last;
  }

  /* ═══════════ DRAWING ═══════════ */

  /* Call once per frame, after the video is drawn. Safe to call with no cue
     at this moment — it simply does nothing. */
  function drawCaptions(ctx, cues, t, styleName) {
    if (!cues || !cues.length) return;
    var cue = cueAt(cues, t);
    if (cue) drawCue(ctx, cue, t, styleName);
  }

  function drawCue(ctx, cue, t, styleName) {
    var st = STYLES[styleName] || STYLES.punch;
    var W = ctx.canvas.width, H = ctx.canvas.height;
    if (!W || !H) return;

    var size = W * st.size;
    var tracking = size * st.tracking;
    var active = activeIndex(cue, t);

    /* The emoji rides along as one more token so it inherits the existing
       measure/fit/centre logic. activeIndex only ever indexes into cue.words,
       so it can never light up as the "spoken" token. */
    var words = cue.words.map(function (w) { return st.upper ? w.text.toUpperCase() : w.text; });
    var emojiAt = cue.emoji ? words.length : -1;
    if (cue.emoji) words = words.concat([cue.emoji]);

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    function setFont(scale) {
      ctx.font = st.weight + " " + (size * scale) + "px " + st.font;
    }

    /* Measure with each word's own scale, or the active word's pop shifts the
       line sideways as it advances. */
    var widths = words.map(function (w, i) {
      setFont(i === active ? st.pop : 1);
      return ctx.measureText(w).width;
    });

    setFont(1);
    var space = ctx.measureText(" ").width + tracking;

    var total = widths.reduce(function (a, b) { return a + b; }, 0) + space * (words.length - 1);

    /* Shrink rather than clip if a cue still overflows. */
    var fit = total > W * 0.9 ? (W * 0.9) / total : 1;
    var y = H * st.baseline;
    var x = (W - total * fit) / 2;

    for (var i = 0; i < words.length; i++) {
      var isActive = i === active;
      var isEmoji = i === emojiAt;
      setFont((isActive ? st.pop : 1) * fit);
      var wWidth = widths[i] * fit;

      if (isActive && st.pill && !isEmoji) {
        roundRect(ctx, x - size * 0.12, y - size * 0.51, wWidth + size * 0.24, size * 1.02, size * 0.16, st.pill);
      }

      if (st.shadow > 0) {
        ctx.shadowColor = "rgba(0,0,0," + st.shadow + ")";
        ctx.shadowBlur = size * 0.18;
        ctx.shadowOffsetY = size * 0.05;
      }

      /* No outline on the emoji — a colour glyph traced in black reads as a
         rendering fault rather than a design choice. */
      if (st.strokeScale > 0 && !isEmoji) {
        ctx.lineWidth = size * st.strokeScale;
        ctx.strokeStyle = st.stroke;
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;
        ctx.strokeText(words[i], x, y);
      }

      /* Drop the shadow before filling, or the glyph edges go muddy. */
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.fillStyle = isActive ? st.active : st.idle;
      ctx.fillText(words[i], x, y);

      x += wWidth + space * fit;
    }

    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r, fill) {
    ctx.save();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.restore();
  }

  /* ═══════════ EXPORTS ═══════════ */

  global.VevrisCaptions = {
    STYLES: STYLES,
    DEFAULTS: DEFAULTS,
    loadASR: loadASR,          // shared so brain.js does not build a second one
    modelReady: modelReady,    // async, truthful — see the note above flagged()
    keepStorage: keepStorage,
    transcribeWords: transcribeWords,
    buildCues: buildCues,
    mapCuesToTimeline: mapCuesToTimeline,
    drawCaptions: drawCaptions,
    cueAt: cueAt,
    activeIndex: activeIndex,
    cueText: function (cue) {
      return cue.words.map(function (w) { return w.text; }).join(" ");
    }
  };
})(window);
