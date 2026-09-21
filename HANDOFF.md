# vClyps — Project Handoff

> Read this first in a new chat. It captures what vClyps is, how it's built, what
> works, and what still needs doing. Last updated 2026-09-21, at **v0.19.0**.
>
> **Start here:** read section 0 (Current state) for what is live, what is
> mid-flight, and what the owner is waiting on. Then section 2 for working rules.

---

## 0. Current state (read first)

**Version 0.19.0.** The version is the ONLY release identifier — there is no build
number, by the owner's instruction. Bump the PATCH in `version.js` on every change
handed over, and **state the version at the end of every reply that touched
files**, changed or not. This is not ceremony: an entire debugging round was lost
to an error that was impossible in the current code, because the browser was
serving an older file. The status line ends with the version from `version.js` so a stale build shows
at a glance.

### Director access and unwanted branding (v0.18.1)

Local changes only; NOT deployed. Publish `index.html`, `intelligence.js`,
`brain.js`, `app.js`, and `version.js` together (plus the preceding 0.18.0 files
if those have not been published). No new ZIP or application folder was created.
No Cloudflare worker changes were made; no secret was read or altered.

- Live non-generative checks on 2026-09-19: the deployed proxy accepts origins
  https://vclyps.com, https://www.vclyps.com and https://vevris.github.io (GET 405).
  It refuses http://vclyps.com and https://vevris.com (origin allowlist 403).
  An empty POST on the approved origin reached the signature guard, indicating
  a server key is configured, NOT proving the key is valid or Gemini usable.
- The user's exact second-device denial is NOT yet confirmed. Asked for its
  URL and error. Device-local personal keys can also make devices take different
  routes. No footage was uploaded or paid/generative request made in diagnosis.
- Production apex/www HTTP links now redirect to HTTPS, preserving path/query/
  fragment; localhost and other hosts are untouched. Restricted localStorage
  no longer prevents the shared provider from being considered available.
- A GET access check runs before analysis (unless a personal key is selected).
  Origin, offline, network and Gemini auth errors are actionable and persistent.
  Provider failure propagates through brain.js and app.js; the timeline is not
  replaced by a silent heuristic edit. Cloud provider backups still work.
  The old heuristic planner remains for explicit `allowHeuristic` callers only
  when no cloud result/error exists; the UI does not opt into it.
- Both director passes prohibit editor/provider branding. Normalization rejects
  unsolicited provider text/hook/caption and b-roll search branding, while allowing
  actual source speech and product discussion. This is not an image recognizer
  or watermark remover: existing/baked-in source or stock logos are unaffected.
  Asked whether the reported logo is an overlay/end card or inside footage.
- `node --test tests/director.test.cjs tests/notifications.test.cjs`: 15 passing
  tests. Modified application JS syntax checks passed. No real-device or visual
  checks of this patch yet. A successful real Gemini edit remains unverified.

### Background export and notification redesign (v0.18.0)

This section supersedes the historical background and notification descriptions
below. Changes are local, not deployed. Upload the changed `app.js`, `styles.css`,
`index.html`, `version.js` plus NEW `notifications.js`, `notification-sw.js`,
`render-clock.js`, `render-clock-worker.js`, and `manifest.webmanifest` together.
`worker.js` is still the separate Cloudflare AI proxy; it was not changed.

- `render-clock.js` owns a dedicated worker clock during export. The worker
  allows at most one outstanding tick. Visible playback still uses rAF; the two
  clocks never advance the export together. Explicit canvas `requestFrame()`
  removes reliance on display repaint for supporting browsers.
- Unsupported hidden export pauses. Freeze/pagehide and suspended audio pause
  recording too. Scheduling gaps over one second abort with an explicit retry
  message instead of reporting a frozen-frame export as successful. Run IDs
  isolate old callbacks from cancel/restart; finalization keeps the recorder owned.
- These are LOCAL jobs. Closing the browser/tab, OS sleep, mobile suspension and
  phone lock still prevent guaranteed completion. The service worker does not
  perform video editing. A backend renderer and push service remain necessary
  for guaranteed processing and notification after the app is closed.
- Opt-in device notifications now go through a service worker, with the desktop
  Notification constructor as fallback. A user click requests permission. Alerts
  send in foreground too when enabled; tapping one focuses its originating tab.
  Settings show blocked/unavailable permission states and offer a test notification.
  HTTPS/localhost required; iPhone/iPad needs Home Screen installation.
- AI completion waits for b-roll followed by captions. The generation button and
  wake lock remain owned during finishing; export/reset are blocked during that job.
- Latest export is retained in IndexedDB under `last-export` when quota allows.
  The completion card and Settings offer download links, including after reload.
  Never claim the file is already in Downloads: browsers can block auto-download.
- Fullscreen/compact notices and completion cards share responsive glass styling,
  close buttons, sideways/upward swipe, focused Escape handling, inert hidden
  controls, reduced-motion support and hover/focus/hidden-tab timer pause.
- Regression tests: `node --test tests/notifications.test.cjs` (five passing tests).
  `tests/browser.html` is a developer-only synthetic moving-video/audio fixture.
  Do not upload tests or `serve.js`. Syntax checks and actual browser checks are
  available now; the older blanket statements about no browser access are historical.

Verified so far: desktop/fullscreen/390px mobile notice rendering, close control,
image export, moving-image MP4 export with distinct decoded frames and expected
duration. Device notifications are blocked by the embedded test browser, so an
actual operating-system banner still needs checking in Chrome/Edge/Safari using
Settings → Send a test notification. No OS notification delivery claim is made.
The synthetic 11-second timeline produced a decodable 720×1280 MP4 (11.38s,
1.8 MB) with different sampled frames after switching to another browser tab.
Latest-export storage survived a reload. The embedded browser connection later
failed during audio inspection; audio correctness and an exact hidden-at-completion
measurement were not confirmed. Phone lock and real OS suspension are untested.

### Sound effects — judged, then rebuilt (v0.10.3)

The owner listened on **2026-08-22**. Verdict: *"I guess they work but they
ain't the most accurate sounds."* Not a failure — they play, they are clean —
but they do not convince. He named **whoosh and riser** as the two that miss.
Notably he did **not** flag the airhorn, so it was left alone.

**The plan on 2026-08-22 was hybrid; that was reversed on 2026-08-23.** The
original answer was to replace those two voices with CC0 recordings the owner
would go and fetch. Instead they were **rebuilt**, and the download requirement
is gone — **there is nothing for the owner to fetch.** All ten voices are still
code, still offline, still unlicensed.

The reasoning that made the rebuild worth trying: the gap was never "synthesis
versus recording" in the abstract. An 808 boom IS a sine sweep, and so are the
sub drop, the coin, the ding and the riser's tone layer. What a recording has
that a naive oscillator patch does not is three specific things, and all three
are free:

- **Pink noise, not white.** White noise puts half its energy in the top
  octave, and the ear hears that as *hiss* — which is precisely the complaint
  a synthetic whoosh attracts. Real moving air is pink. `noiseBuffer(ctx, true)`
  is a Paul Kellet filter bank, peak-normalised so downstream gains stay
  comparable with the white buffer.
- **A room.** Every recorded effect was captured in a space, and the ear reads
  perfectly dry as fake long before it can say why. `impulse()` generates a
  decaying-noise impulse response that darkens as it falls (air absorbs treble
  first — a tail that stays bright sounds like a spring reverb, not a room) and
  feeds a `ConvolverNode`. No file, a few KB of arithmetic. `Voice.verb()`
  returns `null` where ConvolverNode is missing and every caller stays dry
  rather than failing.
- **Irregularity.** Real air flutters, so a perfectly smooth envelope is the
  tell. The whoosh wobbles at 11Hz accelerating to 27Hz; the riser's tremolo
  accelerates 3.5→21Hz, which is the part the ear reads as *something is
  coming*. The riser's pulse rides its own gain node rather than the amplitude
  ramp — added onto a ramp that starts at zero it would swing the gain
  negative, and a gain crossing zero inverts phase instead of going quiet.

Both also move across the stereo field (`Voice.pan()`, with a mono passthrough
where StereoPanner is missing).

**New registry field: `tail`.** Reverb rings on past the sound's body. `dur`
stays the BODY — what the editor reserves on the timeline — and `tail` is
reported separately by `info(name).tail`, because a riser is *supposed* to have
its tail hanging over the drop that follows. Reserving the tail as well would
push the next event too late and undo the effect. Voices with no reverb have no
`tail`.

**`load()` is unchanged and now dormant — nothing calls it.** If these two
still miss on a real listen, dropping in a CC0 file remains a one-line change:
`VevrisSFX.load({ whoosh: "sfx-whoosh.mp3", riser: "sfx-riser.mp3" })`, saved in
the project root. A loaded recording replaces that voice outright and is
**level-matched automatically** (`load()` measures the decoded buffer's peak and
trims to 0.85 — never add manual gain values); a missing one leaves the
synthesised voice, so the app still works offline. `play(name, {synth:true})`
forces the built-in version, which is the soundboard's A/B. `info(name).source`
reports `"recording"` or `"synth"`.

Sources, if it ever comes to that — all confirmed CC0, no attribution, no
sign-up: **MixClap** `https://www.mixclap.com/en/blog/transition-sound-effects`
(has both), **VideoEditingSFX**
`https://videoeditingsfx.com/free-whoosh-transitions-sound-effects/` (26 CC0
whooshes, direct MP3), **Freesound** filtered `license:"Creative Commons 0"`
(needs a free account, but carries per-file licence metadata, so it is the most
auditable if provenance ever has to be proved).

**Only CC0.** CC-BY and CC-BY-NC are both unusable: vClyps users make
commercial content, and an attribution requirement cannot be honoured by
someone who exports a video and posts it. Same rule as the music work below.

### Music (v0.19.0)

**Where it comes from, and why not somewhere else.** TikTok and Instagram can
offer popular songs because they pay record labels. There is no free API that
does that legally, so the honest target is royalty-free music usable
commercially. That means **CC0 only**: CC-BY needs a credit a posted video
cannot carry, and CC-BY-NC forbids the commercial use that is the whole point.

Source: **Openverse** (the Creative Commons search engine), which indexes
Freesound. Verified live on 2026-09-21, all of it in a real browser:

- `GET https://api.openverse.org/v1/audio/?q=…&license=cc0&page_size=20`
- **No key, no account, and CORS is open (`*`)**, so the browser calls it
  directly. **The worker needed no new route and nothing was pasted into
  Cloudflare.**
- Files come from `cdn.freesound.org/previews/…-hq.mp3`, also CORS `*`, which
  is what lets Web Audio tap them and put them in the export.
- **`page_size` may not exceed 20 anonymously.** Asking for 40 is not rounded
  down, it is refused with a **401**, and the whole library looked
  unreachable. Shell tests with small page sizes passed, which is exactly why
  this only showed up in the browser.
- **200 searches a day per visitor** (per IP), 20 a minute burst. Results are
  cached per query for the session and the search box is debounced, so a
  half-typed word does not spend the allowance.
- `category=music` returns **nothing** for CC0, because Freesound items are
  uncategorised. Do not add it back.

Every result is filtered again client-side, and each filter matters:

- `license === "cc0"` re-checked, not just trusted from the query string
- the URL must be on **`cdn.freesound.org`**, the host verified to send CORS.
  A track from any other host could play in the preview and then be SILENT
  in the export, which is the worst possible way for this to fail
- **20 seconds or longer**, which separates music beds from the one-shot hits
  and whooshes that share the catalogue

**Shape.** One bed per project (`S.music`), looping under the whole edit, as
TikTok does it. It has its own lane (`#musicTrack`) below the effects lane,
because a full-length bar on the effects lane would sit behind every effect
and steal their clicks. It lives in the Audio sheet on a **Music** tab, next
to **Sound effects**; Audio opens on Music. Default level 35%: a bed, not a
lead. Undo, redo, reload and "start a new video" all carry it, and because
it is a remote URL nothing has to come back out of IndexedDB on resume.

**Routing, which is the part that has to be right.** `#musicEl` is its own
media element with `crossorigin="anonymous"`. Without that attribute the
browser treats the audio as opaque and **Web Audio outputs silence** for it.
`ensureMusicRoute()` taps it into the same graph as the video, through a gain
node, into both the speakers and `audioDest`, the node the recorder captures.

It is deliberately a SEPARATE guarded step, not part of
`ensureAudioGraph()`: an element can be tapped exactly once, and if the music
tap sat inside that try, one failure there would take the video's audio down
with it. A failure here costs only the music in the export, and is written to
`VevrisDiag.last.music`. The export calls it before recording starts.

Loudness is set in one place and which place depends on routing: once tapped,
the element stays at volume 1 and the gain node does the work, because
browsers disagree about whether an element's volume applies after tapping.

`syncMusic()` runs in `frameTick`, so it follows the same clock as the video
whether rAF or the render clock is driving. Position is the playhead modulo
the track length, corrected only on real drift (0.3s), because seeking audio
every frame makes it stutter. Previews use a separate `Audio()` so an
audition can never end up in an export.

**Verified.** In a real browser: the library loads, searches return 15 to 18
tracks, a track loads to `readyState 4` over CORS, the lane and inspector
render, no console errors in a fresh tab. The routing was tested against the
REAL functions extracted from app.js with a fake graph that records every
connection: 13 checks, including that music reaches both the speakers and the
export node and that the element is never tapped twice. **Not verified: an
audible export.** The preview pane cannot produce one; that is the owner's
test.

**Not built yet: ducking.** Music does not dip under speech. `analyzeAudio()`
already records `voiced` segments, so it is mostly a matter of automating
`musicGain.gain` from them. It is the obvious next step for this.

### The overlay and sound panels never opened (fixed in v0.19.0)

Found while building the music panel, and it had been broken since **v0.11.0**.
Selecting an overlay or a sound effect was supposed to open its inspector
(panel or full frame, length, volume). It never did.

Those panels had been inserted into **`duplicateSelection()`** instead of
`renderInspector()`. Both functions opened their clip branch with the same
two lines, and the patch helper of that era replaced the FIRST match without
checking the match was unique. Inside `duplicateSelection()` the overlay and
sound panels were unreachable (earlier branches had already returned), and
they referenced `ins`, a variable that only exists in `renderInspector()`, so
the music panel that was then added beside them would have **thrown** on
pressing Copy with music selected.

All three panels now live in `renderInspector()`, `duplicateSelection()` no
longer references `ins` at all, and Copy on music says a video has one music
track. Verified in the browser: the sound inspector ("Boom", with Volume)
and the overlay inspector (with Size) both open.

**The lesson is about the tooling, not the feature: every patch script must
refuse a match that is not unique.** The current ones do. The v0.11.0 ones
did not, and a silent wrong-place insert is invisible to `node --check`.

### The fullscreen mark was behind the fullscreen (v0.17.1)

Reported as "no text when I press fullscreen, only when I come out of it",
which named the bug precisely. Entering raises `#previewWrap` to `z-index:
300` and fills the screen; the mark sat at 120, so it was painted behind.
Leaving drops that layer, which is why the EXIT mark showed and the ENTER
mark never did. Both the mark and the completion card are now at 400, above
`#previewWrap` (300) and its exit button (310).

**Anything that speaks about the app belongs above every surface the app
puts up.** Worth checking against the z-index table before adding another.

### Why the completion notice kept not arriving (v0.17.1)

The 0.17.0 fix (an in-app card, not only a system notification) was correct
and the card was verified working end to end this time: a real 1.5s webm was
recorded in the page, pushed through `#filePicker`, added to the timeline and
generated, and the card fired with the real summary while the Edit button
released properly. So the mechanism is not in doubt.

Two things were still wrong around it:

- **The announcement sat behind three other calls.** `applyGenerated()`,
  `renderAiStatus()` and friends ran first, and any one of them throwing took
  the notification with it AND left `generating` true, which locks the Edit
  button on "Working…" for the rest of the session with no way back. The
  announcement now happens as soon as the edit exists, and the tidy-up runs in
  a `finally` so the button is always released.
- **It only stayed up 5.2 seconds.** A render can take minutes and nobody is
  staring at the tab when it lands. Nine seconds now, click to dismiss early.

**If the owner reports this again, ask which one he means.** The card is the
primary notice and needs no permission. The SYSTEM notification is separate:
it requires the setting in Settings to be on, the browser permission granted,
AND the tab to be genuinely hidden. Firing a desktop notification for
something that just happened in front of you is noise, and browsers commonly
suppress it for the focused tab anyway, so that gate stays.

### ⚠ The preview pane lies about layout when it is collapsed

Half an hour went into a non-bug here. With the pane collapsed,
`innerWidth`/`innerHeight` read **0**, which makes every `vw` unit and every
width-based media query resolve against nothing: a 340px card measured 36px
wide and reported `opacity: 0` while the compositor was visibly painting it
at full opacity in the screenshot.

**Check `innerWidth` before trusting `getComputedStyle` or
`getBoundingClientRect` in that pane**, and prefer a screenshot when the two
disagree. `preview_start` reopens the pane at a real size when this happens.

### Settings became a page, and five other things (v0.17.0)

**Settings is a screen now, not a bottom sheet.** A sheet is for a quick
choice you make and dismiss; settings are somewhere you go, read and change
deliberately, and a sheet made that feel cheap. `#screen-settings` uses the
same composition as the modes screen (eyebrow, large heading, sections
separated by rules) so the three screens read as one product. Every control
kept its id, so no handler in app.js had to change.

`showScreen()` now walks a `SCREENS` list of five and skips any screen that
is not in the document, and `cameFrom` remembers where you were: settings and
admin are a detour, not a level, so leaving one returns you to what you were
doing rather than to a fixed parent.

**A reload lands on the landing page.** It used to call `enterEditor()` and
drop you into someone's half-finished project. The session still restores
silently, so the "+" puts you back exactly where you were, and the resume
notice moved to the moment you actually enter the editor. `window.vcHasSession`
is now always false because landing.js reads it to SKIP the intro, and the
intro should play on a reload again; `hadSession` is the local flag that
drives the restore.

**The cloud director key bar is gone** from settings, along with its handler.
Asking a video editor's users to paste an API key is asking them to be
developers. The proxy serves everyone.

**Why no completion notification ever arrived.** `notifyDone()` required
`document.hidden`. Watching a render finish means you are, by definition, not
hidden, so the one moment you most want to be told was the one moment it
stayed silent, and it also needed a setting that is off by default plus a
permission most people never grant. It is now two things: an in-app card that
always shows (mark, heading, one line, dismisses itself, no permission
needed), and the system notification only when you are genuinely elsewhere.
The export used to fire a toast AND a notification, which would have been
three announcements for one event; it is one now.

**Fullscreen no longer triggers the browser's popup**, because vClyps no
longer calls `requestFullscreen()`. Every browser shows an unsuppressable
"press Esc to exit full screen" toast when you do, and a page cannot turn it
off. The CSS class was always what guaranteed the fill and the controls on
every phone; the API only added chrome-hiding, and its popup with it. The
trade is real and deliberate: **no browser chrome hiding on desktop**, in
exchange for our own quiet mark on entry and exit. Esc is handled by us now.

**The sound list is searchable**, on name and on tag, so "hype" finds the
airhorn without anyone knowing it is called that. It focuses on a real
keyboard only, never on touch, where it would throw the on-screen keyboard
over the list you came to look at.

### The admin panel (v0.17.0)

Type `/clypsadmin` anywhere to open it, passphrase `ADMIN_PASS` in app.js
(currently `vevris`). It shows the training data: counts, a breakdown by
kind, when the last record landed, the newest record in full, and export or
clear.

**The gate is soft and the panel says so.** Everything it shows lives in this
browser's own localStorage, so it already belongs to whoever is sitting
there, and a constant in a public script protects nothing. It stops the panel
being stumbled into; it is not security. Do not describe it as security to
the owner, and do not put anything behind it that would matter if read.

One bug worth remembering: the recorder writes its timestamp as `t`, not
`at`. Reading `at` made "last entry" say "none" for every dataset that
actually had records in it.

### House rules, and the launch gate (v0.16.1)

Sean set a standing ban list and a launch checklist on 2026-09-06. Both are
in memory (`no-vibe-coded-design`, `launch-checklist`). They apply to what is
already built, not only to new work, so the codebase was audited against them
rather than the rules just being noted.

**Banned:** purple gradients, pill-shaped buttons, fake reviews, fake
metrics, fake customer counters, vague hero text, emoji icons, em dashes,
over-the-top scroll animations, AI stock photos, AI stock copy, cursor
animations.

**Already clean, verified by audit:** no purple gradients anywhere, no fake
metrics or counters or reviews, no made-with-AI tag, favicon present and
linked.

**Fixed in this release:**

- **Emoji icons are gone from every shipped file.** The mode label, the
  speech chip and the photo marker in the inspector. An emoji is drawn in
  someone else's art style at someone else's colour, which is how a crimson
  product ended up with a violet clapperboard. The typographic marks that
  remain are glyphs, not pictures: they take `currentColor` and belong to the
  type. `emoji.js` is untouched, being an emoji corpus by definition.
- **Em dashes are gone from everything a visitor reads**: the page title, all
  meta and Open Graph tags, body copy, tooltips, empty states, settings notes
  and 23 toasts in app.js. Each was rewritten rather than having the dash
  swapped for a hyphen, because a dash almost always marks a join a full stop
  or comma makes cleaner. Code comments keep theirs; the ban is about copy.
  **One em dash must never be removed:** `CLAUSE_END` in captions.js uses it
  to find clause boundaries in the SPEAKER'S transcript. That is parsing
  someone else's words.
- **Six pill-shaped buttons squared** (`.begin-btn`, `.chip`, `.ins-seg` and
  its buttons, `.fchip`, `.ins-toggle`). Deliberately NOT squared: `.seek`,
  the two range inputs, `.exp-track` and `.exp-bar`. A fully rounded slider
  track or progress bar is the correct shape for a track, not a pill button,
  and circles stay circles (slider thumbs, play buttons, the skip control).

**Open, and needing Sean's decision, not a guess:**

- **Cursor animations are banned, but he asked for pointer interaction two
  requests earlier** ("mouse animations like it repels things"). Three things
  do it today: the magnetic "+" in experience.js, the hero parallax in
  landing.js, and the WebGL pointer pressure field in landing-world.js. Left
  in place and raised rather than silently deleted or silently kept.
- **Purple is still in the editor**, not as a gradient but as the audio
  track's identity colour (`#6d4cd6`, `#b7a2f5`, `#4a2fa8`). Only gradients
  were banned, but the palette is black, paper and crimson, so it is worth a
  decision.
- **"The story was always there"** is arguably the vague hero text the rules
  forbid. It is also the brand line running through the whole site, so it is
  not something to rewrite unasked.

**Launch gate:** custom domain (owner action) and the privacy policy and
terms pages (buildable here) are the three outstanding items. Favicon and the
made-with-AI tag are done.

### Three typographic bugs, one shared cause (v0.16.0)

All reported by the owner from screenshots, all found by measuring rather
than by looking.

**The triad had dividers between its own words and was entirely crimson.**
`.lp-triad span` is a DESCENDANT selector, and the typesetter wraps every
word in `<span class="lp-word">`. So `span + span` put a border and 32px of
padding BETWEEN THE WORDS — "One | upload." read as two columns — and
`span:last-child` turned the last word of EVERY phrase red instead of the
last column. The child combinator is the whole fix. **Any rule targeting
`span` inside a typeset block will hit the word wrappers; use `>`.**

**The 's' in "always" was being shaved off.** Not a font bug and not
visible in layout metrics — `getBoundingClientRect` reported zero overflow.
Canvas ink metrics found it: at 112px the painted glyphs overhang their
advance width by up to 7.5px ("story"), 4.8px ("always", "was"), because
these headings run at `-.067em` tracking and negative letter-spacing applies
after the LAST character too — pulling the box edge inside the glyph, where
`overflow: hidden` cut it. Fixed with `padding-right: .09em; margin-right:
-.09em`, the same trick already used on the vertical axis. Verified: every
word now has 10.08px of clearance against a 7.5px worst case.

**The phone caption read "every story deserves".** Deserves what. It is the
site's own line and it now finishes: "every story deserves to be seen".

### The odometer (v0.16.0)

The triad's words used to slide in from the left behind a clip, which meant
that at most scroll positions they were literally half-letters — the owner's
screenshot caught "ne ad." Replaced with what he asked for: every letter is
a reel that starts at the top of the alphabet and spins down to the
character it is meant to be, staggered left to right, like an age picker
coming to rest. It lives in `experience.js`; `landing.js` no longer typesets
`.lp-triad > span` (one selector removed from its list) because a per-letter
reel has to own its own characters.

**Two things had to be exactly right and both were wrong first time:**

- **The window must be EXACTLY one item tall.** Padding it for descenders
  made it 1.16 items and the next letter peeked through — two rows of
  letters at once. Reel height, item height and travel distance are now all
  the same `--cell`.
- **The baseline.** An inline-block with `overflow: hidden` takes its bottom
  margin edge as its baseline, not its text, so reels and punctuation sat at
  different heights. Every cell is now the same box, bottom-aligned.

`.lp-reel-size` is an invisible copy of the final glyph in normal flow: it
gives each reel its width and baseline BEFORE the spin ends, so the row never
reflows as letters land. And `.lp-fixed { white-space: pre }` — a space
inside an inline-block collapses to nothing, which welded the line into
"Oneupload."

Verified: every reel lands within 1px of its target letter.

### The ribbon: faceted, tangled, and invisible where it mattered (v0.16.0)

- **Faceted.** The hero loops had 128 segments and the six trailing strips
  had **48 across 31 world units**. Those strips also carry the pointer
  displacement field, and a field sampled at 48 points is a chain of straight
  lines. Now 256 and 224 (halved on coarse pointers). That takes the mesh
  from ~13k vertices to ~45k, which is nothing — it is built once and never
  touched again.
- **Tangled.** The second loop sat almost inside the first (`ry(.9)`, scale
  `.81`, `z-.7`) so they crossed and read as one knot. Now `ry(1.15)`, scale
  `.62`, `z-2.35` — clearly behind, a composition rather than a tangle.
- **Invisible where it becomes the point.** The ribbon unspools from a loop
  into a straight timeline as you scroll, which is the entire idea, and the
  walkthrough was sitting on top of it at 91% opacity so the payoff arrived
  as a smudge. `.lp-walk` is now `#111210cc`. Both are dark, so no text
  contrast worth measuring was spent, and the film strip with frames on it is
  now legible right beside the "Edit" step.

**Not verified: frame rate.** The preview pane runs no animation frames, so
the tessellation increase could not be measured live. 45k vertices is
objectively trivial, but it is an argument, not a measurement.

### The film world, and why it had never rendered (v0.15.0)

Codex Astra added `landing-world.js` — a native WebGL film ribbon with real
perspective, thickness, normals and studio lighting, which unspools into a
timeline as you scroll — and rebuilt the landing's typography and transitions
around it. It is the best thing on the site.

**It had never once appeared.** `create()` returned null on every load and the
canvas sat at its default 300×150, invisible behind `opacity: 0` because
`.lp-webgl-ready` was never applied. Nothing in the console; WebGL 2.0 was
fully supported. Codex had stored the reason on the canvas itself —
`lpWorld.dataset.rendererError` — which is the only reason it was findable:

> Precisions of uniform 'uTime' differ between VERTEX and FRAGMENT shaders.

The vertex shader declared `precision highp float`, the fragment `mediump`.
`uTime`, `uScroll` and `uPointer` are declared in BOTH stages, and the five
varyings are shared by definition — so every one of them disagreed. **GLSL ES
makes that a LINK error, not a compile error**, which is exactly why both
shaders compiled cleanly and the program still refused to link. A shader that
compiles is not a shader that runs.

Hard-coding `highp` in both is the usual fix and is wrong where it matters:
fragment `highp` is OPTIONAL in GLSL ES 1.00, so a phone without it would
fail to COMPILE instead — trading a broken desktop for a broken mobile. The
precision is now chosen at runtime from `getShaderPrecisionFormat` and
injected into both sources through a `PREC` token, so the two stages cannot
disagree whatever the device answers. Verified: link status true, `highp`
chosen here, canvas sized 1440×900, `.lp-webgl-ready` applied.

The generic `"Landing shader link failed"` now carries `getProgramInfoLog()`
with it. The driver knew precisely what was wrong and the message was
throwing that away.

### Two motion systems were fighting (v0.15.0)

`experience.js` (mine, 0.14.0) and Codex's rebuilt `landing.js` had both
grown a background, a word-splitter and a screen transition. Because
`experience.js` loads LAST it was winning, and that was not a stylistic
duplication — it was a bug:

- **It re-split headings Codex had already typeset.** Confirmed in the DOM:
  `.lp-h2` carried my `.lp-w` spans with fixed transition delays instead of
  Codex's `.lp-word` / `.lp-word-ink`, whose reveals are driven by SCROLL
  POSITION with rotation. The better system was being destroyed by the worse
  one every load.
- **A single click would have played two transitions**, Codex's five-blade
  shutter and then my two-bar curtain, because `go()` in app.js called
  `window.vcCurtain` after their handler had already re-dispatched the click.
- **Two backgrounds**, my 2D lattice in front of their WebGL ribbon.

**The owner's instruction was explicit: Codex's work is better, fix mine.**
So `experience.js` lost the field, the word reveals and the curtain, and kept
only the two things nothing else does — the film grain and the magnetic
"+". Its header records what was removed and why, so nobody restores half of
it by accident.

One of my CSS rules was actively overriding theirs and is gone: I had
appended `.lp-hero, .lp-story, .lp-walk { z-index: 3 }`, which sat later in
the file at equal specificity and silently beat Codex's deliberate
`z-index: 1` — the layering that lets the ribbon read through `.lp-walk`'s
translucent `#111210e8` ground. The grain moved to `z-index: 40` to state its
own depth instead of relying on that override.

The dead rules were removed by exact anchors, never patterns, and the script
counted every one of Codex's selectors before and after and refused to cut
any block that mentioned one. `window.vcCurtain` is now undefined, so `go()`
in app.js is a documented passthrough rather than a live second transition.

**Verified after, live:** entering the editor through Codex's shutter leaves
`#tlInner` with 720px of padding at a 1440 viewport — exactly half, so the
centre-locked timeline still measures correctly through the transition — with
all four tracks, all nine tools, ten sounds loaded and no console errors.

### experience.js — the atmosphere layer (v0.14.0)

The owner asked for Lusion-grade motion: parallax, scroll-triggered type,
cursor interaction, real transitions between screens, and a background worth
looking at rather than a colour behind text.

**It is a separate file on purpose.** `experience.js` owns no state the app
depends on, is loaded LAST, and every hook into it is guarded — if it fails
to load or throws, the site is exactly what it was, only calmer. That is the
deal that makes it safe to be ambitious inside it.

**THE FIELD.** A lattice of film perforations that drifts, parallaxes by depth
with the scroll, and is shoved out of the way by the cursor on a spring.
The obvious choice was a particle cloud with lines between neighbours —
everyone has seen it, it means nothing, and it would say nothing about this
product. vClyps is about film, so the background is the EDGE of film: the
sprocket strip that runs down every cut piece of stock. It reads as texture
until you move the pointer, and then it turns out to be made of objects that
get out of your way.

Three depths, each parallaxing and drifting at its own rate — that is the
whole of what makes a flat plane read as deep. Displacement BRIGHTENS a mark,
so the cursor leaves a glow rather than a hole. About 3% are crimson: sparse
enough to be a discovery rather than a pattern.

**Performance was a design constraint, not an afterthought.** One canvas, one
rAF, no library, nothing fetched. DPR capped at 2 (a 3x phone renders 2.2x
the pixels for no visible gain). Coarse pointers get a sparser lattice and no
repulsion — there is no cursor to repel from. `prefers-reduced-motion` turns
off drift, parallax, repulsion and the word reveals, and shortens the
transition to a near-instant fade.

**THE CUT.** Screens now change behind a clapperboard: two bars sweep
together, a crimson line snaps across the join, the screen changes in the
dark, and the bars part again.

**The dangerous part was where the navigation runs, and it is worth
understanding.** `enterEditor()` shows the screen and then measures the
timeline one line later — and a hidden element measures ZERO, which would
leave the centre-locked playhead computing its offset against nothing. So the
whole navigation runs SYNCHRONOUSLY inside the curtain's callback, at the
closed moment, rather than having its steps deferred individually. Verified
live afterwards: entering the editor through the transition leaves
`#tlInner` with 720px of padding at a 1440 viewport — exactly half, i.e.
measured correctly. `window.vcRelayout` exists as a second chance for
anything else that measures itself while covered.

`go()` in app.js routes every screen change through the transition when one
is available and straight through when it is not. `window.vcEnterEditor`
deliberately stays direct: it is the session-resume path, and someone
reopening a tab should land in their edit, not be shown a transition they did
not ask for.

**WORD REVEALS.** Headings rise a word at a time out of a clipped line. The
clip is the point — type that fades in looks like it was always there and
someone turned the lights up; type that rises past a hard edge looks like it
was set. It reuses the `.lp-in` class landing.js already applies, so the two
files stay independent.

### ⚠ requestAnimationFrame does not run in the preview pane

Worth knowing before wasting an hour on it, as happened here: **the browser
pane fires ZERO animation frames** — measured, 0 in 400ms — even with the tab
fronted and `document.visibilityState === "visible"`. CSS transitions and
compositor animations DO run; anything driven by rAF does not.

So the canvas renders its first frame and then freezes, which looks exactly
like a broken animation loop. It is not.

**Test rAF work in Node instead.** `test-field.js` in the scratchpad loads the
real `experience.js` against a stubbed DOM and a fake 2D context that records
every `fillRect`, and CAPTURES the rAF callback so frames can be stepped by
hand — which is how physics should be tested anyway. Eleven checks: it draws,
it drifts, the cursor clears a space around itself, displaced marks brighten,
they settle back, the crimson ones stay sparse, nothing is drawn off-screen,
and `vcCurtain` always runs the navigation it was handed.

Two of those assertions were wrong before they were right, and both mistakes
are instructive: counting marks inside a box missed the displacement
entirely (the spring settles well within the repulsion radius), and measuring
distance to the nearest mark could not detect spring-back because the whole
lattice DRIFTS past a fixed point regardless. Brightness is the drift-
independent probe — a mark is only bright while it is displaced.

### One design across the product (v0.13.0)

**A browser was available for this pass, and it changed the work.** Every
previous visual change on this project was made blind and handed to Sean to
check. This one was made against `node serve.js` on localhost with real
screenshots, and it immediately found things no amount of reading the CSS had:
the fixed "+" was covering body copy, and the modes screen was composed
entirely differently from everything around it. **Check for the browser tools
before assuming blindness** — see the memory note.

**The problem was three design languages in one product.** The landing was
rebuilt twice and ended up refined; the editor and the modes screen were
never revisited. Measured, not felt:

| | landing | editor (before) |
|---|---|---|
| ground | warm `#111210` | cold `#070708` / `#141417` |
| red | `#dc143c` | `#e8244b` — a third one |
| type | Switzer | the system font stack |
| geometry | square (`border-radius: 0`) | 12px rounded |

Crossing from one to the other felt like leaving the product. The fix was to
make the editor inherit the landing's system rather than restyle it piecemeal:

- **`--font` is now Switzer**, already loaded for the landing so it costs
  nothing. This single line did more than any spacing work — the system stack
  is what made the editor read as a default dark theme.
- **The dark palette is warm**, every step on the same hue as `#111210`, and
  the light theme is the landing's paper `#edeae2` rather than white.
- **`--r` 12px → 3px.** The landing is literally square; an app needs a hair
  of softening at small sizes, and 3px reads drawn rather than bubbly.
- **One red everywhere**, `#dc143c`, including the dark theme.

**What was cheap-looking, specifically** — worth naming because these are
habits, not one-off mistakes:

- **A 135° gradient between two shades of the brand red**, used on four
  buttons. It is the most recognisable "made quickly" tell in a UI. Flat
  colour now; shape, spacing and type carry the hierarchy.
- **A coloured glow** under the add button — decoration standing in for
  hierarchy. Gone, with the one under the landing mark.
- **A page-wide radial wash** that bloomed cold purple in the corner of the
  modes screen. Flat ground now.
- **An emoji as a product icon.** `🎬` renders PURPLE on Windows, which is how
  a crimson product had a violet icon on its second screen. An emoji is drawn
  in someone else's style at someone else's colour; a drawn mark inherits
  `currentColor`. Replaced with a film frame, the landing's own language.
- **The prompt bar was a full-width crimson pill** — the loudest thing on
  screen, above the footage it is meant to serve. It is an input, so it now
  reads as a surface, and the crimson arrives on focus.

**The timeline draws its lanes now**, empty or not, because the empty lane is
what tells you where a thing can go. First attempt tinted each lane with its
content's colour and that was wrong — three colour bands read as a chart.
Premiere, DaVinci and CapCut all keep lanes NEUTRAL and give colour to
content, so the eye reads colour as "something is here". Copied.

**The "+" was covering words.** Measured at 1440px: the dock sits at x1327,
story copy reached x1339 and the step list x1352 — 12px and 25px underneath a
solid button. A fixed element over a text column needs its width RESERVED, so
`--dock-clear` is derived from the same expression that places the dock and
the two cannot drift apart. Verified after: both columns end at x1301, 26px
clear.

**Nothing structural was touched in the editor.** Colour, type, spacing and
radius only; no class or id that JS reads was renamed, and clip positioning
(absolute `left`/`width` set by app.js) is untouched. Verified live in the
browser afterwards: all four tracks present, all nine tools present, the SFX
engine loaded with ten sounds, the centre-padding still computing (720px at a
1440 viewport), and **no console errors**.

### The landing was rebuilt by another tool (v0.12.0)

On 2026-09-06 the owner had **Codex Astra** rebuild the front end — the
landing only, explicitly not the editor — and then handed it back here to
continue. `index.html`, `landing.css` and `landing.js` were replaced and
`landing-frame.svg` added.

**It came back clean, and the reason is worth recording.** `index.html` was
rewritten wholesale, which is the change most likely to break this app
silently: app.js addresses 81 elements by id and a single renamed one takes a
feature down with no error. All 81 survived, the script load order (including
`sfx.js`) was preserved, and the `vcBegin` / `vcEnterEditor` / `vcHasSession`
contract was honoured. **The boundary in §2 is what made a whole-file rewrite
safe** — landing.js touching no editor state means the two halves can be
replaced independently.

**Check this first after any outside rebuild**, before reading a line of the
design: ids referenced by JS against ids present in the HTML, both files, and
the script tags. It takes seconds and it is the failure that hides.

What was fixed on top:

- **`#lpGen` removed** — `display: none`, scripted by nothing, and its only
  child class had no rule at all. A leftover from the previous landing's
  "generate" label that survived the rebuild.
- **Three unguarded DOM lookups hardened** in landing.js (`.lp-root`/`.lp-hero`,
  `#lpWalk` inside `measure()`, `#lpStory` passed to `observe()`). All three
  exist, so none was a live bug — but `measure()` runs on every scroll and
  resize, and a throw there freezes the composition while showing the user
  nothing but a page that will not move. Same silent-failure class as the
  soundboard's deleted checkbox.

**Four `lp-` classes have no CSS rule and that is correct**, so do not "fix"
them: `.lp-seg`, `.lp-scene-upload`, `.lp-scene-understand`, `.lp-scene-edit`
are base classes whose modifiers carry everything. The design is deliberately
SQUARE — `.lp-plus` sets `border-radius: 0` explicitly — so adding rounding to
the timeline segments would fight it.

### Dragging did nothing, and why (v0.11.5)

`startFreeDrag()` is handed the element it is moving. Selecting an unselected
clip called `renderTimeline()`, which **rebuilds every track from scratch** —
so the element the drag was holding was detached from the document a moment
after the drag began, and every `el.style.left` for the rest of the gesture
wrote to a node nobody could see. `item.start` updated correctly the whole
time, so the clip jumped to its new home on release: the state was never
wrong, only invisible.

Picking up an unselected clip is how a drag normally starts, so this was the
common path, not an edge case. Worth remembering as a shape: **anything that
holds a DOM reference across a gesture is broken by a full re-render.**

The fix splits by what selection actually needs to draw:

- **A sound has no trim handles**, so its selection is purely a CSS class.
  No redraw at all — the element under the finger is never replaced, which is
  also the smoothest possible outcome. The highlight is cleared from the other
  tracks by hand, which is the small price for not redrawing.
- **An overlay grows handles when selected**, so it must redraw — and then
  re-acquires the replacement through a new `data-id` attribute on both
  `.oclip` and `.aclip`.

`setPointerCapture` is also taken on the dragged element. Without it a touch
drag ends the moment the finger crosses out of the clip, and at a normal zoom
a sound is 26px wide, so that is immediately.

**The sound sheet was cut back to a name, a play button and an add button.**
The descriptions and tag chips are gone at the owner's request — ten sounds is
a list you scan, and prose about what a whoosh is for is prose nobody reads
twice. The duration stays: it is the one fact that changes what you do with a
sound on a timeline. `snd-pad`, `snd-top`, `snd-about` and `snd-tags` were
removed from both the JS and the CSS — no dead rules left behind.

### Why timeline sounds were silent (v0.11.4)

Sounds could be added, dragged and previewed, and then playback produced
nothing. Three separate faults, and the first one is the one worth
remembering.

**1. The audio graph was built inside the animation loop.** `sfxTarget()`
called `ensureAudioGraph()` lazily on the first sound fired, which happens in
a `requestAnimationFrame` callback. **rAF is never user activation**, however
many clicks led to it — so `new AudioContext()` was born SUSPENDED and
everything scheduled into it was inaudible.

It is worse than silent effects. `ensureAudioGraph()` also runs
`createMediaElementSource(pv)`, which permanently re-routes the preview's own
audio through that context, and an element can only be tapped once. Building
it suspended therefore takes the VIDEO's sound down with it, irreversibly for
that element.

`primeAudio()` now builds and resumes it from the actual click — the play
button, the stage tap, the spacebar, and the Add on the sound sheet. It is a
**no-op while `S.sfx` is empty**, deliberately: a project with no sound
effects should never have its audio re-routed at all, so the risk is carried
only by projects that asked for it. `addSfxAt()` primes directly rather than
through `primeAudio()`, because on the click that creates the FIRST sound the
array is still empty and the no-op guard would skip it.

**2. A sound at 0.0s never fired.** The cursor test is `start > from`, and
`resetSfxCursor()` set the cursor to exactly `S.time`. Press play at 0 with a
sound at 0 and `0 > 0` is false — the single most likely thing anyone tries
first. The cursor now sits a hair behind the playhead.

**3. A sound on the last frame never fired, and was cut off.** `fireSfxUpTo()`
ran after the end-of-timeline check, and that check calls `pause()`, which
clears `S.playing` — so the final frame was always skipped. On an export that
is the stinger the whole edit builds to. Firing now happens before the check,
and reaching the end calls `pause(true)`, which leaves ringing tails alone;
only a deliberate pause stops them.

There is a Node test for the cursor walk that pulls the REAL `fireSfxUpTo`
and `resetSfxCursor` out of app.js with `new Function` and drives them at a
jittery frame rate: fires exactly once each, survives a 1.5s frame, does not
replay on a backward scrub, passes gain through. Worth rebuilding — it caught
faults 2 and 3, which no amount of reading found. It cannot test whether the
browser lets the audio through; that is still only confirmable by ear.

### Every Director failed at once — model ids rot (v0.11.3)

On 2026-09-05 the status line showed all three providers refusing every
request. Three different messages, one root cause: **a model id is not a
stable thing, and all four in the codebase had gone stale at the same time.**

- **Gemini** — 404 on all three attempts. `gemini-flash-latest` has left
  Google's published model list, `gemini-3-flash-preview` was shut down when
  the stable landed, and `gemini-2.5-flash-lite` answers "no longer available
  to new users". Google's own 404 text names the replacement, which is how
  this was diagnosed.
- **Mistral** — "not available in your subscription tier". Mistral dropped the
  `-latest` aliases for DATED ids, and `mistral-large-latest` resolved to a
  paid model.
- **Groq** — "does not exist or you do not have access to it" for
  `llama-3.3-70b-versatile`, which Groq's own docs still list as a production
  model. Unresolved: most likely the key's org lacks access to that one.

**The alias experiment is over, and the reversal is the lesson.**
`gemini-flash-latest` was chosen precisely so a model could not be retired out
from under us. It was retired out from under us anyway — and worse, silently:
an alias that stops resolving leaves nothing to grep for. Explicit current ids
fail loudly and the 404 names its own replacement. Chain is now
`gemini-3.8-flash → gemini-3.7-flash → gemini-3.5-flash-lite`.

**Both fallbacks now walk a model chain.** They each had ONE hardcoded id, so
a provider whose entire job is to be the backup carried a single point of
failure of its own. `chatPlan()` walks the list and `chatPlanOn()` does one
attempt; only a MODEL_GONE-class message advances, because a bad key or a rate
limit would hit every id identically and walking the list would just multiply
the wait before reporting the same thing.

**⚠ The worker allowlist MUST be updated in the same change.** An id the app
asks for that is missing from the worker's list is not rejected — it is
silently REPLACED with `ALLOWED[0]`. A stale worker therefore turns "try the
next model" into "ask for the same dead model three times", which looks
exactly like the app being broken. worker.js and intelligence.js must be kept
in step, and worker.js only takes effect once it is **pasted into Cloudflare**
— uploading it to GitHub does nothing.

**When this happens again** — and it will — read the error text first: all
three vendors named the problem precisely. Then check each vendor's own model
list rather than trusting the ids already in the file.

### Background work — what is possible and what is not (v0.11.2)

The owner asked on 2026-09-05 for vClyps to "run edits while I am using another
app or my phone is off". **It cannot, and no web page can** — this is worth
recording so it is not attempted again from scratch:

- A hidden tab gets **no requestAnimationFrame at all**, and its timers are
  throttled to roughly one a minute. The playback clock, the export and the
  frame analysis are all driven by rAF.
- **iOS Safari freezes a backgrounded tab within seconds**, and Android Chrome
  can discard it outright to reclaim memory.
- The export is a **MediaRecorder capturing a canvas in real time**. A page that
  is not painting is a file that is not being written — there is no offline
  render path to fall back on, because the frames come from the live canvas.
- A locked phone runs no page JavaScript at all.

Background execution is what a native app is for. **Service workers do not
change this** — they cannot touch the DOM, a canvas, or a media element, so
they cannot render an edit. Do not go down that road.

**What was built instead**, which covers the real failure the owner was hitting:

- **Screen Wake Lock** held for the whole of an export and of an AI edit
  (`stayAwake`/`letItSleep`). A phone sleeping part-way through is the most
  common way a long job actually dies. Owners are NAMED, not counted: a counter
  leaks the moment a path throws between its ++ and its --, and a leaked screen
  lock is a phone that never sleeps again this session. Every export exit path
  releases it — success, abort, cancel, recorder-creation failure, and cancel
  during priming. The browser drops the lock by itself whenever the page hides,
  so it is re-taken on the way back; that is documented behaviour, not an error.
- **An export now survives a glance away.** On `visibilitychange` the RECORDER
  is paused as well as the playback. Leaving the recorder running while the page
  is frozen records however many seconds of the last painted frame the browser
  felt like giving it — a stutter in the middle of the file that nothing later
  can remove. On return it resumes, and `EXP.lastT`/`EXP.stallTs` are reset
  because **the gap while hidden is not a stall**: without that the watchdog
  killed the export the instant the user came back. Resuming deliberately does
  not call `play()`, which rewinds to 0 near the end and would restart a render
  that had nearly finished.
- **An optional completion notification** (Settings → "Tell me when a render
  finishes", key `vclyps-notify`). Permission is requested on that toggle and
  nowhere else — it is the one moment the prompt is not an ambush — and the
  notification only fires when the page is actually hidden.

The visibility handling is a SECOND `visibilitychange` listener, separate from
the one that writes the session, on purpose: losing the session snapshot loses
the user's project, so it must not be able to be taken down by anything here
throwing.

### Starting a new video (v0.11.1)

`resetProject()` in app.js, reached from **Settings → Start a new video**. It
is the only way to end a project: there was previously no route back to an
empty editor short of clearing site data, because the session restores itself
on every visit by design.

**The order inside it matters and is not obvious.** The media must be released
BEFORE `S.media` is emptied — releasing means walking that array for the object
URLs and the IndexedDB keys, so clearing it first strands the blobs and the
browser holds them (tens or hundreds of MB) until the tab closes. It also has
to clear `dataset.mid` on `pv`/`pi`/`pvB`/`piB`: `nextId` resets to 1, so ids
are reused, and a stale `mid` would make the next clip look already-loaded and
never actually swap in.

`hist` is reset rather than appended to — undo must not be able to walk back
into a project whose footage has been deleted. `bootSnapshot` and
`window.vcHasSession` are cleared too, or the landing page would still skip its
intro on the next visit for a session that no longer exists. An export in
flight refuses the reset instead of having the footage pulled out from under
the recorder.

**It is a two-tap button, not a `confirm()`.** confirm() is blockable, looks
like a browser error, and on a phone is a modal you cannot see the app behind.
The arming state disarms after 5s or when the sheet closes — and the backdrop
listener tests `e.target === backdrop`, because without that the button's own
click bubbles up and disarms what it just armed, leaving a button that can
never fire.

**Also fixed here:** `removeMedia()` filtered clips but not `S.broll`, so
deleting footage from the library left overlays pointing at nothing. Invisible
while overlays were Director-only; with a track of their own it renders as an
empty box you cannot explain or remove.

### The timeline is now CapCut-shaped (v0.11.0)

The owner approved the sounds on 2026-09-05 and asked for the editor to become
CapCut with a vClyps twist: a soundboard inside the app, overlay and audio
tracks, free placement, a `+`, and split.

**Four tracks now, top to bottom: overlay, text, video, audio.** That is
CapCut's order and it is not arbitrary — overlays ride above the footage, the
main video is the spine, audio runs underneath.

**The main track is MAGNETIC; overlay and audio are FREE. This is not a
compromise — it is what CapCut does.** Clips on the main track butt up against
each other and reordering shuffles them, because that sequence is what the
exporter walks and what every downstream step assumes: `buildCaptions()` times
cues by accumulating clip durations, `broll.after` is re-anchored against the
clip list, and the Director addresses clips by index. Making the main track
freely positionable would mean gaps in the render and would break all three.
Overlays and sounds carry an absolute `start` in TIMELINE time and go anywhere.

**The playhead no longer travels — the timeline does.** This is the single
change that makes it read as CapCut rather than as a video player with a
progress bar, and it turned out to cost almost nothing: `PADX` appeared in only
four places. `.tl-inner` gets half a viewport of padding at each end (so the
first and last frame can both reach the centre) and then keeping the playhead
centred is exactly `scrollLeft === time × pps`. The inverse is just as cheap,
which is why **scrolling the timeline scrubs it** — one `scroll` listener
closes the loop, so a flick, a trackpad, the scrollbar and a mouse drag all
scrub identically. `padL()` is the single definition of that offset; a local
copy inside `renderTimeline()` shadowed it briefly and was removed.
`scrollLock` keeps the listener quiet while the playhead moves the scroll
itself, and is released on the NEXT frame because the scroll event this causes
is delivered asynchronously.

**Dragging does not re-render the timeline.** Rebuilding every clip, thumbnail
and handle on each `pointermove` is what makes a timeline feel like it is
dragging its feet. The drag handlers move the one element under the finger and
settle up with a single `renderTimeline()` on release. Keep it that way.

**Snapping works on both edges.** `snapSpan()` tries to land either the start or
the end of the dragged item on the playhead or a clip boundary — lining a
whoosh up with a cut is the most common thing anyone does with a sound. The
tolerance is defined in PIXELS (8) and converted to seconds, so it tightens as
you zoom in; a fixed number of seconds cannot be right at both ends of the zoom
range.

**Sounds** (`S.sfx`, `{id, name, start, gain}`) reference no media at all —
sfx.js generates the audio, so a sound costs a name and a moment. They fire
from `fireSfxUpTo()` in the main loop: one cursor walks forward with the
playhead and anything whose start is crossed between two frames fires exactly
once, which is the only way to be sure a sound neither doubles on a slow frame
nor is skipped on a fast one. Seeking moves the cursor WITHOUT firing, so
scrubbing back over a sound does not replay it.

**Sound effects reach the exported file, and that is why `sfxTarget()` exists.**
It calls `ensureAudioGraph()` and hands sfx.js the same `audioDest` the
MediaRecorder is capturing, so anything audible in the preview is in the file.
Where the graph cannot be built it returns `{}` and sfx.js falls back to its own
context — the sounds still play, they just do not record. Auditioning from the
soundboard deliberately does NOT go through this: previewing a sound must never
be able to land in an export that happens to be running.

**Overlays became user-editable.** `S.broll` was Director-only; it now has a
track, drag, trim from either edge, split, duplicate, delete, and an inspector
with the panel/full-frame choice. The library sheet doubles as the overlay
picker (`libPick`) rather than growing a second sheet listing the same media.

**The soundboard is in the editor**, as a sheet off the Audio button — the same
ten voices, each with Preview (plays where you stand) and Add (drops it at the
playhead). `soundboard.html` still exists as the standalone bench.

Track colours carry meaning: crimson is footage you cut, amber sits over it,
violet is sound. Only the text colour flips in dark mode; the fills were picked
to work on both.

**Still to do here:** the Director cannot place sounds yet — it emits `broll`
but has no `sfx` in its plan, so every sound is placed by hand. That is the
obvious next step and the shape is the same as b-roll: a name and a time in the
plan, clamped in `normalize()`, passed through `materialize()`. The other gap
is that the AI never sees the audio track when it re-plans, so a generate
overwrites clips underneath hand-placed sounds without moving them.

### The riser, rebuilt a second time (v0.10.5)

The owner's verdict on 2026-09-05: *"it sounds nothing like the riser in viral
videos."* He asked whether existing code could be used instead.

**There is no code to take. Do not go looking again.** A riser is not a
standard effect with a reference implementation — the open-source JS sound
generators (`jsfx`, `sfxr` and their descendants) are 8-bit game-sound
generators: coins, lasers, explosions. Tone.js is a framework, not a preset
library, and pulling in ~200 KB to build one sound would break the no-framework
rule for nothing. What DOES exist, and what this now follows, is the production
recipe — every riser anyone has heard was built in a DAW the same way.

**Where the first rebuild went wrong, and it is worth understanding.** The
whoosh and the riser were treated as the same problem. They are not:

- A **whoosh** is a RECORDING of air. The target is realism, so pink noise, a
  room and irregularity are the right tools. That one was fine.
- A **riser** is not a recording of anything. It is a PRODUCED sound that only
  ever existed in a DAW. The target is not realism, it is the recipe — and the
  recipe is broadband noise opening up through a filter.

Applying the whoosh's medicine to the riser gave it **pink noise through a
bandpass at Q 5.5**. High Q gives noise a *voice*; a riser must not have one.
Combined with three saws an octave apart sweeping six-fold, the result was a
siren, which is exactly what was reported.

**What it is now** (all of it in `riser()`, with the reasoning inline):

| | was | is | why |
|---|---|---|---|
| noise | pink | **white** | the top octave is the point; pink is for air |
| filter | bandpass Q 5.5 | **lowpass, 24dB (2 stages)**, 140Hz→11kHz | a band has a voice, a sweep opens up |
| tone layer | 3 saws an octave apart, ×6 rise | **5 unison saws, ±14 cents**, ×2.8 rise | unison is thickness; octaves are a melody, and a riser must not have one |
| length | 1.92s | **2.80s** | tension needs time; production risers run 4–8 bars |
| reverb | 1.0s decay, 26% | **2.6s decay, 30%** | the tail is what makes it fill a space |
| envelope | linear | **exponential, then a −3dB dip, then a dead cut** | the dip is the trick — the drop is measured against where the riser left off, not against its peak |
| tremolo | 3.5→21Hz, fixed depth | **3→14Hz, depth 0.06→0.34** | past ~16Hz tremolo stops being rhythm and becomes buzz; fixed depth announces itself and then means nothing |

Sources for the recipe: unison.audio's riser guide (concrete numbers — 100–150Hz
to 10kHz, 24dB slope, 15–20% resonance, 12–24 semitones, 2–3s reverb decay at
20–30% wet, −3 to −6dB cut before the drop) and the FL Studio / Screech House
white-noise build-up tutorial.

**`dur` is now 2.80 and `tail` 2.60**, so the timeline reserves 2.8s and lets
2.6s of reverb hang over whatever follows. **`level` went 0.95 → 0.66** — the
rebuild is a much denser sound and at the old trim it peaked 1.21.

### The sound test was dead on arrival, and why (v0.10.4)

The owner opened `soundboard.html` on 2026-09-05 and **no pad made a sound**.
The page rendered perfectly, which is what made it confusing.

`forceSynth()` read `document.getElementById("cmp").checked`, and there is no
element with id `cmp` in the page — the "Compare with synth" checkbox went away
with the hybrid plan, because with nothing loading a recording there is no A/B
to make. The reader function stayed. `getElementById` returns `null`, `.checked`
on `null` throws, and **the throw happened inside the click handler**, so it took
out the sound before `play()` was ever reached. Every pad, and "Play all", and
the number keys. Nothing was wrong with `sfx.js`.

Two things worth keeping from it:

- **`node --check` cannot see this.** The syntax is perfectly valid; the element
  is missing from the HTML, not the JS. §8 already says to cross-check every
  `getElementById("…")` against `id="…"` — that check was run against
  `index.html` and not against `soundboard.html`. **Run it over every page.**
- **A throw in a click handler is silent.** No error banner, no visible failure,
  just a button that does nothing — indistinguishable from "the audio engine is
  broken". `forceSynth()` now reads defensively
  (`var el = …; return !!(el && el.checked)`) so a control that is not there
  means "off" instead of taking the page down. `play()` already returns `null`
  rather than throwing, and the page reports that in its error banner, so from
  here a real audio failure is visible rather than silent.

### What the rebuilt set measures (2026-09-05)

The Node render harness was rebuilt and now covers everything the new voices
use — pink/white buffer sources, RBJ biquads, waveshaper, **FFT convolution
with the spec's impulse-response normalisation**, equal-power panning, and
a-rate param inputs. It renders each voice offline and reports what nobody here
can hear. **All ten render with no illegal automation and no clipping:**

| | boom | whoosh | riser | subdrop | pop | ding | buzz | airhorn | sparkle | coin |
|---|---|---|---|---|---|---|---|---|---|---|
| peak | 0.81 | 0.72 | 0.84 | 0.80 | 0.91 | 0.79 | 0.71 | 0.80 | 0.63 | 0.73 |
| RMS | 0.25 | 0.09 | 0.11 | 0.64 | 0.13 | 0.10 | 0.20 | 0.46 | 0.12 | 0.39 |

(Riser figures are the 0.10.5 rebuild. Its RMS is lower than the old one's
because the build now starts near silence and swells exponentially, which is
the point — the old linear ramp was already loud in its first second.)

It says nothing about whether they now *sound* right — that is still the
owner's ear, on soundboard.html. Caveat on the numbers: the harness's
oscillators are naive rather than band-limited, so square and saw read ~9%
lower here than a browser's Gibbs overshoot.

**⚠ Known headroom finding, unresolved on purpose.** Individually every voice
is safe, but **two loud ones firing close together sum past full scale**:
riser→subdrop back-to-back (the canonical combo, and what the registry itself
describes) peaks **1.11**, riser→boom **1.22**, airhorn+boom together **1.55**.
The riser cases are the 0.10.5 rebuild and are its 2.6s reverb tail ringing
over the next hit — which is exactly what the tail is FOR, so the fix is a
ceiling downstream, not a shorter tail. Fired at the same instant rather than
in sequence, the riser now sums safely (riser+boom 0.84, riser+subdrop 0.91);
it is only the tail overlap that goes over.
There is no limiter in the chain, deliberately — a fast compressor across a
38Hz sub distorts it rather than controlling it. This was NOT fixed by trimming
`level`, because those levels are what the owner judged by ear on 2026-08-22
and dropping them ~20% changes what he approved. **Settle it when SFX are wired
to the timeline**, where the sounds mix under speech anyway and an SFX bus gain
has to exist regardless — that bus is the right place for the ceiling, not the
individual voices.

**`serve.js` — no longer needed for the sound test, keep it for music.** A page
opened by double-clicking runs on `file://`, and a `file://` page is **not
allowed to fetch the files beside it** — every local file is its own origin.
Script tags still work, which is why `sfx.js` loads fine. That only ever
blocked the `.mp3`s, and with nothing to fetch **soundboard.html now opens
straight off the disk by double-clicking**. Keep `serve.js` anyway: music, and
any CC0 file dropped in later, hit the same wall. `node serve.js` in the
project folder, then `http://localhost:8080/soundboard.html`. Zero
dependencies, uses only what Node ships with, and it makes local testing behave
exactly like the live site. It is **dev-only — never upload it to GitHub Pages.**

**Wired in as of 0.11.0.** `index.html` loads `sfx.js`, the Audio button opens
the soundboard, and sounds sit on their own timeline track and reach the
exported file. See the timeline section above.

**Levels were set by measurement, not by ear**, and re-measured after the
rebuild — the numbers are in the section above. The harness is a Node partial
implementation of Web Audio that renders each voice to samples: it catches
clipping and illegal automation (exponential ramps to or from zero, negative
frequencies, stop-before-start), and says nothing about whether they sound
*good*, which the owner already established is a different question. **It lives
in the scratchpad and is gone next chat** — §8 says what a rebuild has to
cover.

**⚠ Heredocs are broken in this environment — this cost a whole file once.**
`cat > f <<'EOF'` in Git Bash on Windows never matches its terminator (CRLF)
and swallows the rest of the command, which is what destroyed the first attempt
at `sfx.js`. Use the Write tool for new files and `node -e` for surgical edits.

**Claude Code's preview pane can never run `soundboard.html`.** It renders any
file outside the project folder as a static snapshot on a `data:` URL — even
when handed a real `file:///…` path — and a `data:` page has no folder to
resolve `sfx.js` against. The page detects this and says so rather than
blaming the folder.

**Music is the other half and is NOT built.** It cannot be synthesised
acceptably. Agreed approach: **Freesound, filtered to CC0 only**. Freesound
serves CC0, CC-BY and CC-BY-NC — only **CC0 is safe**, because vClyps users make
commercial content. Filter with `license:"Creative Commons 0"`. Jamendo needs a
paid commercial licence, Epidemic/Uppbeat are subscription, YouTube's library has
no API. Ducking is nearly free: `analyzeAudio()` already records `voiced`
segments, so music can drop under speech automatically.

### What the owner is waiting on / open items
- **⚠ A run through the new timeline in a real browser.** Four tracks, a moving
  timeline under a fixed playhead, drag, trim, split and snapping — none of it
  can be verified here. It is the largest single change the editor has had.
- **The Director cannot place sounds.** Every sound is placed by hand until
  `sfx` joins the plan alongside `broll`. This is the obvious next step, and it
  is what "CapCut but the AI does it for you" actually means for audio.
- **⚠ A second listen on the rebuilt whoosh and riser.** `node serve.js` is no
  longer needed — double-click `soundboard.html`. Those two are the only voices
  that changed; the other eight are exactly what was heard on 2026-08-22.
- **Sound effects on the timeline.** The engine is done and awaiting that
  listen; wiring is the next step if it passes. Shape: add `sfx.js` to
  index.html's load order, let the Director name a sound and a time in its plan,
  draw it as a marker on the timeline, and fire `VevrisSFX.play(name, {ctx:
  audioCtx, dest: audioDest, when: …})` from the same clock the export already
  runs on. Reserve `info(name).duration` on the timeline and let `tail` overhang.
  **Put the headroom ceiling on the SFX bus while doing it** — see the overlap
  finding above.
- **Hook SCENE selection.** Two live tests both reported
  `Opens: chronological (from 0.0s)`. The prompt now *requires* searching the
  whole clip including the final seconds, and that was verified on a synthetic
  transcript — but never on the owner's real footage. Likely gated by transcript
  quality more than by wording.
- **`whisper-tiny.en` mishears**, and everything downstream (hooks, cuts,
  captions, b-roll queries) is built on that text. Upgrading to
  `whisper-base.en` was offered and not taken up — bigger one-time download,
  materially better accuracy. This is probably the highest-leverage quality fix
  left.
- **Manual editing of the AI's work** — the owner asked for this next, once
  b-roll was confirmed working.
- **Overlay `mode: "cover"`** exists, but the default square panel has not been
  seen on real footage yet.
- **Aspect ratio, awaiting an answer.** The owner asked for "16:9 default for
  short form". Short-form is **9:16**; 16:9 would letterbox on every platform.
  Defaulted to 9:16 and flagged it — `S.aspect` makes it a one-value change if
  he did mean landscape.

### Uploading
No git repo; the owner uploads flat files by hand to GitHub Pages. `.gitignore`
exists (blocks `.claude/`) but **only applies to git-based methods** — the web
uploader ignores it, so never drag the whole folder in. Re-uploading a file
simply replaces it; nothing needs deleting first. After uploading the owner must
hard-refresh, and **`worker.js` changes need a separate paste into Cloudflare** —
uploading it to GitHub does nothing on its own.

---

## 1. What this is

**vClyps** — a browser-based **AI video editor**. Brand relationship: *vClyps by
**Vevris*** (like "ChatGPT by OpenAI"). Vevris is the company/brand; vClyps is the app.

The pitch: you upload raw footage, and vClyps **watches the video, listens to the
audio, understands the story, and edits it for you** — then every cut lands on a
**real timeline** you can polish by hand. One upload, one story, one click.

Hard product constraints (these are non-negotiable — see §7):
- **100% free to run, at any scale.** Everything happens on the *user's own device*.
  No server doing work. Hosted free on **GitHub Pages**.
- **Vanilla JS, no build step, no framework, no npm.** Plain HTML/CSS/JS files.
- **Flat file structure, no subfolders** (owner uploads to GitHub by hand — keep it drag-drop simple).
- **No git repo** currently (manual web uploads). Can set one up if asked.

---

## 2. Who / working style

- Primary owner: **Sean** (bonseansri@gmail.com). A second developer has also joined the chat.
- **This is a text-only Claude Code session — no voice.**
- **I cannot run a browser in this environment.** The in-app preview only renders
  static snapshots for external folders and localhost is blocked. So: JS is
  syntax-checked (`node --check`) and a Node test harness exercises the planning
  engine, but **anything visual/interactive (the landing animations, playback,
  export, Whisper) can only be verified by the owner in a real browser.** Always
  say so; never claim visual things are confirmed.

### Saved rules (in memory, always apply)
1. **Free-only rule** — never use anything that might cost money without explicit
   owner approval first. If a paid option is the only way, stop and ask; otherwise
   use the best free alternative. (Neue Montreal is paid → Switzer. Tenor is dead,
   Giphy is now paid → Klipy. Music must be CC0 → Freesound filtered.)
2. **Flag manual steps upfront** — anything only the owner can do (Cloudflare,
   GitHub uploads, editing secrets, pasting keys) gets a clear
   "⚠ YOU need to do this" callout with step-by-step, and an offer to verify after.
3. **Report plainly, then give exact steps** — say simply what changed, then
   exactly what the owner must do. Reasoning belongs in code comments, not the reply.
4. **Keep this file current** — anything that would affect a future chat goes into
   HANDOFF.md as part of the same change, including fixing lines the change makes
   wrong. There is no git history to recover context from; this file is the memory.
5. **State the version after every file-touching reply**, changed or not.
6. **Never claim visual things are verified** — no browser is available here.

---

## 3. Architecture (the important part)

```
User
  ↓
VevrisBrain  (brain.js)      ← the orchestrator/editor. Analyzes footage, builds a
  ↓                            structured request, validates & executes the plan.
IntelligenceEngine (intelligence.js)  ← provider abstraction / routing
  ↓
  1. VevrisModelProvider  (our future model — stub, available()===false today)
  2. GeminiProvider       (primary Director; 3 attempts across 3 Gemini models)
  3. MistralProvider      (fallback — mistral-large-latest)
  4. GroqProvider         (fallback — llama-3.3-70b-versatile)
  5. built-in heuristics  (always-available last resort in brain.js)
```

**Why more than one vendor.** Google returns 503 "high demand" often enough to
matter, and without a peer vendor the next stop is the heuristic planner — a
visibly worse cut with no b-roll. Redundancy across VENDORS is the point;
matching Gemini's quality is not. Any competent model beats the heuristics,
which is the bar that actually matters.

Groq and Mistral are both OpenAI-compatible, so `openAiCompatProvider()` and
one worker relay (`/groq`, `/mistral`) serve both. They get a **lean payload** —
`footageText()`, transcripts only, ~3,500 chars, **no keyframes** — because
Groq's free tier allows 6,000 tokens/minute and a full Gemini pass 1 is ~11,000.
The cost is that fallbacks design the story from words alone without seeing the
footage: a real downgrade, acceptable on a path that should rarely run.

Every provider writes `DIAG.last[id]`, and app.js names which one ran plus why
the preferred one didn't — a silent fallback is worse than none, because you
cannot tell working redundancy from broken redundancy.

- **Gemini is temporary.** The long-term goal is to train **our own model
  (VevrisModel)** on collected data and drop Gemini. Swapping providers is a
  one-line change; nothing else in the app moves.
### Session persistence (app.js) — the editor survives being discarded
Phones throw away background tabs, so the editor auto-resumes. Two stores:
- **localStorage `vclyps-session`** — project structure (clips, texts, captions,
  ids, format, project name). A few KB.
- **IndexedDB `vclyps-media` / `files`** — the original `File` objects, keyed
  `m<id>`, capped at 400 MB total. Necessary because `createObjectURL` blob URLs
  die with the page and cannot be serialised; fresh URLs are made on restore.

`commit()` saves (debounced 500ms); `visibilitychange` + `pagehide` force a write,
since a discarded tab gets no unload event. On boot app.js reads the snapshot
**synchronously** into `bootSnapshot` and sets `window.vcHasSession` — landing.js
reads that flag and skips the intro so a resumed edit doesn't replay it. A
`booting` guard blocks all writes until the async restore settles, otherwise the
first empty `commit()` would delete the snapshot being read back.

Other storage keys: `vclyps-theme`, `vclyps-gemini-key`, `vclyps-dataset`,
`vclyps-speech`, `vclyps-knowledge-v*`, `vclyps-asr-ready`, `vclyps-notify`.

### Editing modes — the app's actual shape
Two categories, shown on `#screen-modes` between the landing and the editor:
- **Short videos** → **Entertainment** ← everything built so far IS this mode
- **Long videos** → deliberately empty ("nothing here yet"), no long-form mode exists

Navigation: landing "+" → `window.vcBegin()` → modes → a `.mode-card` → editor.
Back steps one level (editor → modes → landing). `window.vcEnterEditor` still jumps
straight in and is what the session-resume uses. `S.mode` persists in the session.
**The Shorts/Recap/Film/Story format picker is deleted** — Auto behaviour is the
point of Entertainment mode, so the brain infers format from footage + prompt via
`detectFormat()`. `planShort()` is retained: it is what produces hook → retention →
CTA, and is an internal planner now, not a user-facing choice.

### B-roll: GIFs and images (wired)
Goal: the Director inserts a GIF/photo where it helps, either **filling the frame**
as a cutaway clip or **overlaid** centre-screen for a meme beat. Owner chose both,
context-dependent.

Worker routes added: `/klipy?q=` and `/pexels?q=&type=photo|video` (search), plus
`/media?url=` (byte relay, strict host allowlist).
**The `/media` relay is not optional** — the
export draws b-roll onto a canvas, and a cross-origin image taints that canvas,
after which `captureStream()` throws and the export produces no file at all.
Relaying makes every asset same-origin so it can be held as a blob, which also
means b-roll survives the IndexedDB session-resume like uploaded footage.

**Do not try to use Tenor.** Google closed it to new API clients 2026-01-13 and
shut the API off entirely 2026-06-30. **Giphy is not free** any more either
(paid tiers post-divestiture). The intended GIF source is **Klipy** (lifetime
free, unlimited on a production key; what Discord/WhatsApp/Bluesky migrated to,
built by ex-Tenor people). Its endpoint is `api.klipy.com/api/v1/{KEY}/gifs/search`
— the key sits in the URL PATH, so it can never appear client-side. Results carry
formats under a `files` object; whether that includes mp4 is UNCONFIRMED
(docs.klipy.com 403s to automated fetches), so the client adapter must LOOK for a
video format and fall back to `.gif` rather than assume. That matters: an animated
GIF drawn to canvas exports as one frozen frame, an mp4 exports properly.
**Confirmed schemas** (probed live 2026-08-12):
- Klipy `data.data[]` → `file.{hd,md,sm,xs}.{gif,webp,jpg,mp4,webm}.{url,width,height,size}`.
  **mp4 and webm ARE provided** — always take those; an animated gif drawn to a
  canvas exports as one frozen frame. Host: `static.klipy.com`.
- Pexels photos `photos[].src.{original,large2x,large,medium,small,portrait,…}`.
- Pexels videos `videos[].video_files[].{link,file_type,quality,width,height}`.
  Take the SMALLEST rendition ≥540p, not the best: these are whole stock clips,
  and 720p pulled 16.5 MB for a two-second cutaway (5.3 MB at 540p).

**Prompt wording is load-bearing.** The BROLL instruction originally ended
"skip b-roll entirely rather than forcing it" — the model accepted that offer on
*every* generate and returned `broll: []`, so the whole feature looked broken
when it was merely being declined. It is now phrased as an expectation
("include 2-3 items"). Measured effect on the same footage: 2 clips → 5,
5 captions → 12, 0 b-roll → 2. If b-roll ever goes quiet again, suspect the
wording before the plumbing.

**B-roll geometry — square, centred, above the captions.** `BROLL_SIZE` 0.60 of
frame WIDTH gives a square occupying ~1:5 of frame AREA (measured 1:4.94 on
720×1280), which is the proportion short-form editors actually use for a
reaction panel — readable on a phone, small enough that the speaker stays the
subject. `BROLL_CY` 0.42 places it clear of two things: platform top chrome
(TikTok reserves ~160/1920 for username and track) and the caption band at 0.76.
Measured clearances on 720×1280: 215px below top chrome, 219px above captions.
`mode: "cover"` still exists for a full-frame beat; **square is the default**.

**Export aspect is `S.aspect`, default `9:16`** (`ASPECTS` map). Short-form IS
vertical — TikTok/Reels/Shorts all render 1080×1920. 720×1280 keeps the ratio
but encodes reliably in real time on a phone, where 1080×1920 drops frames.
B-roll crops re-frame automatically when the aspect changes because
`brollRect()` is computed from the frame each draw, and the crop follows
`avgMcx` (where brain.js measured the motion) rather than the geometric centre —
a wide GIF squeezed into a square otherwise loses the face that was the point.
The preview mirrors this via `objectPosition`, or preview and export disagree.

**B-roll is an OVERLAY (`S.broll`), never a clip.** This was got wrong first
time: inserting b-roll into `S.clips` meant the speaker's clip stopped playing
for its duration, so the narration cut out every time a GIF appeared — the exact
opposite of what b-roll is for. Entries are `{id,mediaId,start,dur,mode}` in
TIMELINE time, drawn over the footage while the audio underneath keeps running.
The overlay elements (`#pvB`, `#piB`) are permanently muted — two audio sources
fighting is never wanted. Two modes: `cover` (fills the frame) and `inset`
(corner, speaker stays visible — for when their face IS the moment). Rects come
from `brollRect()` against the PICTURE box, and both `syncBroll()` and
`drawExportFrame()` call it, so preview and export cannot drift.
`S.broll` travels with undo/redo and the session snapshot.

**`after` is clamped in `normalize()`, where the clip count is known.** It was
only floored at 0, so a Director saying "after clip 5" on a 3-clip edit passed
straight through and app.js clamped it to the timeline end — **every cutaway
piled up after the video finished**. Out-of-range values are SPREAD, not
clamped (clamping stacks them all on the last clip, same bug), and duplicates
nudge to the next free slot so two GIFs never play back to back.

**`broll.after` must be re-anchored AFTER `snapToSentences()`.** `normalize()`
sizes those indices against its own clip list, then `materialize()` runs
`snapToSentences()`, which SPLICES merged clips out — so every index past a
merge pointed at a different clip and cutaways landed on unrelated moments.
`materialize()` re-clamps them once the list is final. Any future step that
changes clip COUNT must do the same.

**`snapToSentences()` may only extend a boundary by `MAX_SNAP` (1.5s).**
Extending a cut out to a sentence edge is right; doing it without a ceiling is
not. Speech units run to 11s (`SEG_MAX_S`), so an uncapped snap dragged several
seconds of deliberately-removed speech back into the edit — which is how words
the Director had cut appeared as captions on screen. Past that ceiling the
Director's decision to drop material beats tidiness at the boundary.

**A wrong GIF is worse than no GIF.** `find()` takes the best RELEVANT result,
not the first that downloads — `relevance()` scores what fraction of the query's
meaningful words survive in the result's title, and `MIN_RELEVANCE` is 0.5.
One shared word is not enough (that is how "Kid Jumping On Trampoline" arrived
for "shocked reaction"); half tolerates the noise real GIF titles carry
("Byuntear Cachorro Smiling Dog" still matches "happy dog"). Nothing relevant →
**no b-roll at all**, reported via `VevrisDiag.last.broll`.

**Overlays never land in the closing stretch.** `clipStart()` used to return the
TAIL of a clip, which made sense when b-roll was a spliced cutaway "after" it —
as an overlay it put a GIF in the last quarter-second of the video. It now
starts a moment INTO the clip, and anything that would still fall within the
final ~1.2s is dropped rather than shuffled onto an unrelated moment.

**b-roll must finish BEFORE captions are built.** `buildCaptions()` times every
cue by walking the timeline accumulating clip durations, so splicing clips in
during that walk drifts every later caption out of sync with the speech. They
ran concurrently at first; app.js now chains them.

**Flow:** Director pass 2 emits `broll:[{after,query,kind,dur}]` (capped at 3 in
`normalize()` — each item costs a search AND a download, and Klipy's free test key
allows 100 searches/hour). `materialize()` passes it through untouched; `addBroll()`
in app.js fetches and splices AFTER the draft is on screen, so a failed download
costs one cutaway, never the generate. Inserts run back-to-front so splices don't
shift pending indices. B-roll clips are `muted:true` — they must never talk over
the speaker. Verified live: gif→627 KB mp4, photo→119 KB, video→699 KB.

Still to build: **overlay placement**. Cutaways (fill-frame) work today; the owner
also wants centre-screen picture-in-picture for meme beats. That needs a second
media element plus matching compositing in BOTH `syncOverlays()` and
`drawExportFrame()` — and those two must agree exactly, or it reproduces the
preview-vs-export drift that the heading geometry fix eliminated.

### Generate speed — where the time actually goes
Measured 2026-08-12. **Gemini is NOT the bottleneck**: ~6s per call, ~12s for the
two-pass Director. Everything slow is local and on-device:
- **Whisper** is the slowest step by far. It used to run TWICE per video —
  segment-level in brain.js, word-level in captions.js, same audio. Now one
  word-level pass feeds both: `transcribe()` calls
  `VevrisCaptions.transcribeWords()` and `groupWords()` rebuilds segments from
  the word timings. Never reintroduce a second pass.
- **`analyzeFrames`** costs one seek+decode per sample (50–200ms on a phone).
  `step = max(0.5, duration/90)`, and the stall guard is 45s (was
  `25s + 1.2s×duration`, i.e. five minutes on a long clip).
  **Do not economise on the /90 divisor.** It was briefly /45; on a 5-minute
  clip that cut the heuristic planner's candidate moments from 25 to 12 —
  visibly flatter edits — and saved about four seconds. The savings belong in
  the 0.5s floor instead: peaks are gated by `cutMin` (~2s), so sampling a short
  clip every 0.35s bought nothing. Net effect: clips ≤30s are faster than they
  ever were, ≥60s keep full resolution.
  Note the Director never sees this curve — it gets averages plus 6 keyframes —
  so sampling density only affects the on-device fallback path.
- **The ~40 MB model download** must never start by itself. Both entry points
  gate on `VevrisCaptions.modelReady()` (async): brain.js's `wantSpeech`, and
  `autoCaption()` in app.js — the second was missed initially and pulled the
  model on every first generate, right after the draft appeared.
  **`modelReady()` probes Cache Storage, not the `vclyps-asr-ready` flag.**
  transformers.js caches the model itself and it survives sessions, so a
  returning user never re-downloads — but Cache Storage and localStorage are
  evicted independently, so the flag can outlive the files and promise a free
  transcription that is actually a 40 MB wait. The flag is only a fallback for
  browsers with no Cache API. `keepStorage()` calls
  `navigator.storage.persist()` once there is something worth keeping (first
  footage stored, or the model finishing) — without it the cache and the
  IndexedDB session copies are both merely best-effort and a phone low on space
  can drop them.
- Progress writes to the **`#aiStatus` line with elapsed seconds**, not toasts
  (which vanish after 4s), and the Generate button disables while running.

### Loading / first paint
Scripts are `defer`red (parallel fetch, order preserved). ~310 KB total ships up
front, of which only ~69 KB (index/landing.css/landing.js/logo) is needed to
paint. Staged on-demand loading was considered and **deliberately deferred** —
not worth the complexity below ~700 KB. Revisit if the emoji corpus grows a lot.

**Whisper is the only real wait: ~40 MB, one-time.** Two rules now protect it:
one shared pipeline (`VevrisCaptions.loadASR`, delegated to by brain.js — they
used to build one model each), and speech only auto-enables when
`vclyps-asr-ready` shows the model is already cached. Otherwise a first-time
user's first Generate stalled on a 40 MB download with the 🎙 toggle visibly off.

- **Every AI edit is recorded as training data** (localStorage key `vclyps-dataset`),
  including the Director's full reasoning, export-approved edits, and the user's
  manual corrections. Downloadable in Settings. This is the fuel for VevrisModel.
  **No model has actually been trained yet** — we're in the data-collection phase.

### On-device "perception" (all free, in-browser)
- **Transcription:** Whisper (`Xenova/whisper-tiny.en`) via **transformers.js**,
  loaded on demand from the jsDelivr CDN. Segment-level in brain.js; word-level in captions.js.
- **Vision:** our own Canvas code (`brain.js` → `analyzeFrames`) — samples frames,
  measures motion/brightness/sharpness/scene-cuts, and grabs keyframe JPEGs sent to
  Gemini's vision input.
- **Audio:** Web Audio API — energy map, beat/BPM, zero-crossing (pitch proxy),
  speech-vs-silence segments.

### The AI Director (two-pass, in intelligence.js)
- **Pass 1** designs the STORY only (beats: hook → context → payoff → CTA, no timestamps).
- **Pass 2** executes that locked story into precise cuts + captions.
- Splitting the job stopped it "losing the plot" halfway. Output is strict JSON with
  a `salvageJSON()` recovery for truncation; `maxOutputTokens: 8192`.
- Model: **`gemini-flash-latest`** (auto-tracks Google's current flash so free-tier
  quota doesn't vanish when a version retires — that's why `gemini-2.0-flash` broke earlier).
  It resolves to a **thinking** model today, which changes two things:
  reasoning tokens come out of `maxOutputTokens` (pass 1 raised 2048 → 4096
  after a candidate came back with *no content* because thinking consumed the
  budget), and thinking bills at the output rate.
- **`callWithRetry`: 3 attempts, backing off ~1.2s then ~3.5s (plus jitter),
  each on a DIFFERENT model** — `MODEL_CHAIN = [gemini-flash-latest,
  gemini-2.5-flash, gemini-3-flash-preview]`. Only transient classes retry
  (5xx / 429 / empty / truncated / network); a bad key or refused origin fails
  on the first attempt rather than making the user wait 5s for the same answer.
  Google returns **HTTP 503 "high demand"** on the popular default often enough
  to matter — four consecutive live calls once gave 503, 503, 200, 503. The
  failure is intermittent, so retrying works, and separate models sit in
  separate capacity pools so *moving* model works better than repeating.
  Jitter matters: without it every client hit by one spike retries in lockstep.
  `lastGoodModel` sticks for the session so pass 2 doesn't reopen on the model
  pass 1 just proved busy. **Requires the worker's `?model=` allowlist** — with
  an older worker the parameter is ignored and all attempts hit the default
  (still 3 tries, but no pool switching).
  Without any retry, one blip dropped the edit to the heuristic planner — a
  visibly simpler cut with NO b-roll — so a spike was indistinguishable from
  "the app got dumber".

### Three provider failures seen together (2026-08-12) — all fixed
A single status line showed every layer failing for a different reason. Worth
keeping as a map of the failure modes:
- **Gemini `HTTP 404 — gemini-2.5-flash is no longer available`.** That model is
  RETIRED. Worse, 404 was not in `TRANSIENT`, so a dead model in the chain threw
  and killed the retry loop before the third model was ever tried. Removed from
  both `MODEL_CHAIN` and the worker allowlist, and `MODEL_DEAD` now advances to
  the next model rather than aborting. **A dead model in the chain is worse than
  a missing one.**
- **Groq `Failed to validate JSON`.** `qwen3.6-27b` is a THINKING model; its
  reasoning breaks Groq's `json_object` validation on a long prompt — it failed
  pass 1 every time while passing the shorter pass 2. Switched to
  `llama-3.3-70b-versatile` (no thinking phase). **Do not put a thinking model
  behind `response_format: json_object`.**
- **Mistral `director plan had no usable cuts`.** The JSON example hardcoded
  `"mediaId": 1`, but media ids climb with every upload, generate and b-roll
  insert — so from the second session on, the example said 1 while the footage
  was id 7. Models copy the example, `normalize()` matched nothing, and the
  whole plan was thrown away. Now `exampleId(req)` puts a REAL id in the
  example, and `normalize()` falls back to the only source when there is just
  one — a wrong id with a single source is a typo, not an ambiguity. Gemini
  mostly guessed right, which is why this hid for so long.

### Cold opens — permission is not instruction
`HARD_RULES` said "keep chronological order **except** a cold-open hook", which
reads as permission, and the model took the safe chronological path every time —
so a hook recorded at the END of a clip (extremely common: creators work out what
the video is about by making it) never got moved to the front. Pass 1 now
*requires* an active decision: search the whole clip including the final seconds,
judge regions on how well they stop a scroll rather than where they sit, and open
on the best one even if it is last. `HARD_RULES` correspondingly forbids pass 2
from re-sorting the locked beat order back into chronological sequence.
Verified: a transcript with the hook at 49s of 56s now yields beat 1 = 49–55.5s,
then continues from 7s.

**This is the same wording trap as b-roll's "skip it rather than force it".**
Anything phrased as an option gets declined. If a Director behaviour is simply
never happening, check the prompt for permissive wording before anything else.

`VevrisDiag.last.opener` reports "cold open from 49.0s" vs "chronological", and
app.js shows it in the status line.

### The hook — three separate things had to be fixed
It kept failing to appear, and each cause hid the next:
1. **`HOOK_WORDS` had no word boundaries.** `how ` matched inside "s**how** you",
   `stop ` inside "non**stop** ", `what ` inside "some**what** ". A line like
   "let me show you around" therefore out-scored the speaker's real opening
   claim. This fed `hookWordBonus()` and the short-form scorer too, so hook
   *selection* has been quietly wrong everywhere. Keep the boundaries.
2. **The fade veil painted over the text.** `.overlay-layer` shared z-index 3
   with `.fade-veil` and lost on DOM order, while `clips[0].fadeIn` was 0.4s and
   the hook starts at 0.1s — the most important text in the video spent most of
   its life behind a black curtain. Layer is now z-index 5, and the opening fade
   is dropped entirely when a text starts inside the first second.
3. **No guaranteed hook.** If the Director returned no `texts`, nothing was
   generated at all and the video just started. `bestHookLine()` now builds one
   from the speaker's own words as a floor.

`VevrisDiag.last.hook` carries whatever was used and app.js prints it in the
status line — so "the hook is wrong" is answerable by looking rather than
guessing.

### Editorial rules enforced regardless of provider (brain.js)
- Never cut mid-sentence; **silence-aware** boundaries (`nextSilence`, `speechUnits`)
  extend cuts to real audio silence so speakers aren't clipped.
- Whole sentences are **atomic** over continuous talking (no "cut every 3 seconds").
- Chronological order; cold-open hook is the only allowed reorder.
- Shorts default ~60s (cap ~3 min); export **vertical 9:16** with motion-aware crop.
- **Captions = karaoke** (word-timed, captions.js). The old sentence-captions were
  removed; karaoke auto-builds after each AI generation.

---

## 3b. Versioning — vClyps X.Y.Z

**`version.js` is the single source of truth. Never hardcode a version anywhere
else.** It loads first and everything reads from it: Settings → About, the
diagnostics dump, the training dataset stamp, and the session snapshot.

- **X major** — a new generation (UI/UX redesign, editor or AI architecture
  rewrite, a change to how people edit, a pricing model change). Test: would a
  user call it a different generation of vClyps?
- **Y minor** — a meaningful new capability (a new editing mode, a new AI
  ability, new categories, workflows, major settings, significant export or
  integrations). Test: can users do something they could not before?
- **Z patch** — fixes and polish to what already exists (bugs, crashes,
  performance, security, small UI, AI prompt tuning, caption/export fixes).

**AI model swaps do NOT automatically bump anything.** Classify by product
impact: small improvement → patch, new capability → minor, architecture rebuild
→ major. The number tells the user how significant the change is, not which
vendor model is wired up.

`0.x.x` = pre-release; `1.0.0` is the first official production release.
**Currently 0.19.0** — Entertainment mode is close to complete, no other
modes and no Long videos yet. The 0.11 minor is the CapCut-shaped timeline:
overlay and audio tracks are something users could not do before.

**No build number** — deliberate, at the owner's instruction. The version alone
identifies a release, which means the PATCH must be bumped on every change put in
front of anyone: it is the only way to tell "the fix did not work" from "the fix
is not running yet". That distinction cost a whole debugging round once. Do not
reintroduce a build number.

Release process: pick X/Y/Z, then edit `VERSION`, `RELEASED` and `NOTES` in
version.js. That is all of it — no build step, nothing generated.

Note: `VevrisEmoji.VERSION` and `VEVRIS_KNOWLEDGE.version` are **corpus** data
versions, unrelated to the app version — do not bump them for a release.

## 4. Files (all flat in the project root)

| File | Lines | Purpose |
|---|---|---|
| `index.html` | ~458 | App shell: landing (home screen) + editor screen + shared preview + sheets |
| `styles.css` | 1519 | Editor UI theme. Black/white/**crimson**. Light default + dark (Settings) |
| `landing.css` | 235 | Landing styles — "THE CUT". All selectors `lp-`-scoped; palette in the `.lp-root` custom properties |
| `landing-world.js` | 249 | **Codex Astra's WebGL film ribbon** — native GL, no runtime. Perforated, lit, unspools into a timeline on scroll. Shader precision is chosen at runtime so the two stages always match; failures land on `lpWorld.dataset.rendererError` |
| `experience.js` | 113 | **Atmosphere only, landing-scoped, loaded last.** The drifting sprocket field with cursor repulsion, the grain, the magnetic "+", word reveals, and `window.vcCurtain` (the clapperboard transition). Owns no app state; every hook into it is guarded |
| `landing.js` | 215 | Landing behaviour: scroll-driven scenes, step marker, reveals, magnetic "+". No editor DOM or state — `vcBegin`/`vcEnterEditor`/`vcHasSession` is the entire interface |
| `app.js` | 2899 | Editor engine: upload, timeline edit, playback, export, undo/redo, settings, captions button |
| `brain.js` | 1076 | Footage analysis (vision+audio), transcription orchestration, heuristic planner + Director glue |
| `intelligence.js` | 386 | Intelligence Layer: two-pass Gemini Director, routing, JSON salvage, training dataset |
| `knowledge.js` | 83 | Short-form editing knowledge corpus (folded into training data) |
| `captions.js` | 412 | Word-timed karaoke caption engine (`window.VevrisCaptions`) |
| `version.js` | ~95 | **Single source of truth** for the version (`window.VevrisVersion`). Loads first. Full X.Y.Z rules in its header — see §3b. No build number, by design |
| `media.js` | ~200 | B-roll (`window.VevrisBroll`): Klipy GIF + Pexels photo/video search via the worker, then downloads the bytes to a **blob** — mandatory, a cross-origin asset taints the export canvas and kills the export. Always prefers mp4/webm over gif |
| `emoji.js` | ~330 | Emoji intelligence (`window.VevrisEmoji`): 225 emojis, each with triggers, supporting context words, and vetoes so ambiguous words resolve by context (watch=⌚ vs 👀, sick=🔥 vs 🤢, bat=⚾ vs 🦇). Captions call it; it stays silent unless confident |
| `sfx.js` | 995 | Synthesised sound effects (`window.VevrisSFX`): ten short-form SFX built from oscillators, filtered noise and envelopes — **no audio files, no downloads, no licensing, works offline**. `play(name, {ctx, dest, when, gain})`; pass the export's `audioDest` as `dest` and the sound is in the rendered file. Loaded by index.html since 0.11.0; the Audio button and the timeline audio track drive it |
| `soundboard.html` | 350 | Standalone bench for judging `sfx.js` by ear. Opens straight off the disk — not linked from the app, not part of it. Needs `sfx.js` beside it |
| `serve.js` | 114 | **Dev only, never upload.** Zero-dependency static server (`node serve.js` → localhost:8080). Exists because a `file://` page cannot fetch the files next to it, which blocks the sound-effect `.mp3`s and, later, music |
| `sfx-whoosh.mp3` | — | **Not present, and not required.** `load()` picks it up if a CC0 file is ever dropped here, but whoosh was rebuilt in code instead — see §0 |
| `sfx-riser.mp3` | — | **Not present, and not required.** Same as above, for the riser |
| `worker.js` | 74 | Cloudflare Worker proxy code — **deployed separately**, holds the Gemini key server-side |
| `landing-frame.svg` | — | Original artwork for the landing's contact-sheet frames. Landing-only |
| `logo.png` | — | The **real** Vevris mark (black V, transparent). NEVER hand-draw a substitute. |
| `favicon.png` | — | Derived from logo.png |
| `README.md` | — | Public-facing readme |

Load order in index.html: `emoji.js`, `captions.js`, `knowledge.js`,
`intelligence.js`, `media.js`, `sfx.js`, `brain.js`, `app.js`, `landing.js`,
`experience.js` (last — it is the only one nothing else depends on). Fonts: Switzer via Fontshare
CDN for the UI, **Anton** via Google Fonts for the burned-in heading (free, OFL,
weight 400 only — the DOM and the canvas both request 400 so they match). (Lenis
was removed — landing now uses the native scrollbar.)

Heading geometry lives in ONE place: `headingLayout()` in app.js, used by both the
live preview and the canvas export. Sizes are a fraction of the PICTURE, not of the
container — sizing off the stage is what used to inflate headings ~3.4× when you
went fullscreen on a phone. `HEADING_SCALE` is the single dial for overall size.

`window.vcEnterEditor` (exposed by app.js) is how landing.js enters the editor with
no page reload.

---

## 5. What works (built & node-verified; needs the owner's browser to confirm feel)

**Editor**
- Upload video/photo (files never leave the device).
- Semi-auto flow: prompt bar + format chips (Auto/Shorts/Recap/Film/Story) + 🎙 speech toggle.
- Timeline: select, drag-reorder, trim (edge handles), split, delete, duplicate; per-clip
  speed/volume/mute/filter/fades; text overlays.
- Playback engine — **video-clock driven** (fixed the ~1s stutter that came from wall-clock drift).
- **Real export** via MediaRecorder — MP4/H.264/**AAC audio** (audio bug fixed), vertical for shorts.
- Undo/redo (captions included in history). Keyboard shortcuts.
- Settings sheet: **Theme** (light default / dark), **Gemini key** field (overrides the
  shared worker), **training dataset** download/clear.
- Karaoke captions button + **live preview canvas** (what you see == export).
- Fullscreen preview with exit button + red scrubber (phone-friendly).
- A status line under the prompt reports which brain ran: `Director: Gemini ✓` /
  `on-device brain` + the exact Gemini error if it fell back, speech/vision status.

**Landing page — "THE CUT"** (rebuilt 2026-09-06, order top→bottom)

The orb / particle / starfield landing is GONE. It was replaced wholesale by a
film-editing composition: a contact sheet finding its sequence, a darkroom
turning into a working timeline. Do not restore fragments of the old one — the
metaphor is now editing, not space.

1. **Hero** — logo top-left, a three-line title (`The story` / `was always` /
   `there.`, last line in the accent) over a **contact sheet**: three film
   strips, a cut line, a reticle, plus a hairline grid and a cue mark. Pointer
   position parallaxes it on fine pointers only.
2. **Skip** — a circled **→** top-right. It only exists during the short opening
   splice and is `hidden` afterwards; focus moves to the "+" if a keyboard user
   was on it, so the tab order never dead-ends.
3. **Story** — eyebrow, heading, three paragraphs, the *One upload. One story.
   One click.* triad, and splice marks. Each block reveals once, via
   IntersectionObserver.
4. **Walkthrough** (`#lpWalk`) — a phone mock running four scenes
   (upload → understand → edit → export) beside a numbered step list with a
   travelling marker. Around the phone sits a **workspace mock whose tracks
   mirror the real editor**: overlay, text, video, audio, with a playhead.
   Worth keeping true — it is the clearest promise the page makes.
5. **The "+" dock** — fixed, magnetic, square (`border-radius: 0` is
   deliberate; only the skip and play buttons are round). It is the only way in.

**Native scroll is the clock.** No hijacking, no pinning, no scroll libraries:
a `scroll` listener on `#screen-home` feeds one rAF-throttled `render()`, and
`measure()` caches geometry so scrolling never reads layout. `prefers-reduced-motion`
skips the intro and the parallax.

**The contract with app.js is the whole interface, and it survived the rebuild:**
`window.vcBegin()` / `window.vcEnterEditor()` to enter, and `window.vcHasSession`
to know a resumed edit must not replay the intro. landing.js writes no editor
state and touches no editor DOM. **Keep it that way** — the landing has been
rebuilt twice now, and that boundary is why neither rebuild broke the editor.

---

## 6. Things to fix / open items

1. **The Director proxy IS deployed** — `PROXY_URL` is
   `https://vclyps-directory.vevrishq.workers.dev` on the Vevris Cloudflare
   account, and the provider errors seen on 2026-09-05 came back THROUGH it,
   which is the proof it works. Kept below for the history of how it broke,
   and because the redeploy steps are still what to follow if it ever has to
   be rebuilt. Two things had broken it originally: Two separate things broke it, and the second is the real one:
   - the old Gemini keys (`AQ.…`, `AIza…`) were auto-disabled by Google as "leaked"
     after being pasted publicly;
   - **the 2026-08 rebrand moved everything to Vevris.** The old worker address
     `vclyps-director.official-vantra.workers.dev` is on the retired *Vantra*
     Cloudflare account and answers with Cloudflare error 1042 (no Worker deployed
     there). It is NOT recoverable — that namespace is not ours. It was emptied
     rather than left in place because the app POSTs users' transcripts and keyframe
     images to whatever `PROXY_URL` names.

   **Fix:** deploy `worker.js` fresh on the **Vevris** Cloudflare account (header of
   that file has the steps), add Secret `GEMINI_KEY` (a brand-new key) and Text
   `ALLOWED_ORIGIN` = `https://vevris.github.io, https://vclyps.com`, then paste the
   new worker URL into `PROXY_URL`. Never put a key in a file, commit, or chat.
2. **Landing visual tuning** — I can't run a browser. Owner should watch it live and
   report specifics. The old dials (`ORB_AT`, `.lp-orb`, `updateBg()`) are gone with
   the orb. On the current landing: the palette and rhythm live in the `.lp-root`
   custom properties at the top of landing.css (`--paper`, `--ink`, `--accent`,
   `--hair`, `--gutter`, `--ease`); scene switching and the step marker are
   `setPhase()` / `render()` in landing.js; section heights are `svh`-based padding
   on `.lp-steps-col` and `.lp-step`.
   **Settled 2026-09-06: one red, `#dc143c`, everywhere.** The landing arrived with
   a brighter `#f33c46` on the reasonable assumption that crimson goes muddy on
   near-black. It does — but the landing has TWO grounds, `--ink` for the hero and
   walkthrough and `--paper` for the story, so what matters is the WORST of the
   two. Crimson measures 3.76/4.15 (ink/paper); the brighter red 4.96/3.15. The
   brighter one buys contrast on the dark half and spends more of it on the light
   half. Crimson is better balanced AND is the brand, so consistency was free.
   It also reads stronger on the "+": paper-on-crimson 4.15 vs 3.15.
   **If the landing ever goes all-dark, revisit this** — the whole argument rests
   on the story section being on paper.
3. **Font** — owner asked for **Neue Montreal** (paid). Using **Switzer** (Fontshare,
   free) as the closest match. Swap in licensed Neue Montreal `.woff2` if provided
   (self-host it; it's a one-line `@font-face`).
4. **Whisper accuracy** — `whisper-tiny.en` mis-hears some words. Could upgrade to
   `whisper-base.en` (more accurate, bigger one-time download). Everything downstream
   depends on transcript quality.
5. **Training** — data collection is live but **no VevrisModel trained yet.** Needs
   volume, then a training run (Colab/Kaggle free GPU to start). Data is per-device
   (localStorage); centralizing for training later needs a backend (free tier exists —
   must clear cost first per §2 rule).
6. **Export limits** — renders in real time (a 30s edit takes ~30s); brief flicker when
   playback crosses between two different source files.
7. **`HANDOFF.md` and the scratchpad `test-plan.js`** are dev docs — the owner may not
   want HANDOFF.md uploaded to the public repo.

---

## 7. Deploy / setup checklist (owner)

1. Upload all flat files to the GitHub repo root; enable **Settings → Pages → deploy
   from branch → main / (root)**.
2. Deploy `worker.js` to a free **Cloudflare Worker on the Vevris account**
   (instructions in the file header): create worker named `vclyps-director` → paste
   code → deploy → **Settings → Variables and Secrets** → add Secret `GEMINI_KEY`
   (a fresh key) and Text `ALLOWED_ORIGIN` = `https://vevris.github.io, https://vclyps.com`
   → **Deploy again** (variables do not apply until you do).
3. Paste the resulting worker URL into `PROXY_URL` in intelligence.js — it ships
   **empty**, so this step is required, not optional. The URL depends on the account's
   workers.dev subdomain, which changed with the rebrand.
4. Hard-refresh; generate on a real talking clip **on the live Pages URL** (an
   allowlisted `ALLOWED_ORIGIN` refuses `file://` and localhost by design); the status
   line should read **`Director: Gemini ✓`**.

The worker gates on the request as well as the origin — POST/JSON only, 4 MB cap, the
body must name vClyps in its first text part, output forced to JSON and capped at 32768
tokens, plus a soft per-IP rate limit. So the Director briefs in intelligence.js must
keep the product name in them (both open "You are the vClyps AI DIRECTOR"), or the
proxy answers `not a vClyps Director request`.

---

## 8. How to verify changes in a new chat (no browser needed)

```bash
cd C:/Users/admin/Desktop/vClyps
node --check app.js && node --check brain.js && node --check intelligence.js \
  && node --check landing.js && node --check captions.js && node --check knowledge.js \
  && node --check sfx.js && node --check version.js && node --check media.js \
  && node --check serve.js
```
`soundboard.html` has an inline script; pull it out with `sed -n '/^<script>$/,/^<\/script>$/p'`
and `node --check` that too — a syntax error in it fails silently in a browser.
`worker.js` is an ES module, so `node --check` rejects it as CommonJS — copy it to
`worker.mjs` in the scratchpad and check that instead.

**Test harnesses do not survive between chats.** The scratchpad is session-scoped, so
any `test-*.js` a previous handoff mentions is gone; rebuild what the change needs.
Two that are cheap to recreate and worth it:
- **routing** — stub `window`/`localStorage`/`navigator`/`document` as globals, then
  `(0,eval)` knowledge.js and intelligence.js in index.html's load order. Lets you
  assert `hasGemini()`, that `plan()` returns null, and the exact `VevrisDiag.last`
  strings the status line prints.
- **sfx render** — stub `window` with a fake `AudioContext` and `new Function("window",
  "console", "setTimeout", code)` over sfx.js, then render `ctx.destination`. Measures
  what no one here can hear: peak, RMS, clipping, illegal automation. Since the
  whoosh/riser rebuild it must also cover **buffer sources, ConvolverNode (FFT
  convolution plus the spec IR normalisation — omit the normalisation and the wet path
  reads an order of magnitude hot) and StereoPannerNode**, or those two voices render
  as silence and the numbers look healthy while measuring nothing. See §0.
- **worker** — import `worker.mjs` and call `worker.fetch(new Request(...), {GEMINI_KEY,
  ALLOWED_ORIGIN})` directly. Covers origin matching and the request guards; a real
  Director body answering HTTP 400 "API key not valid" proves it cleared every guard
  and reached Google.

Always cross-check that element IDs referenced in JS exist in the page — **every
page, not just index.html**. A loop over `getElementById("…")`/`$("…")` matched
against `id="…"` catches it, and `node --check` never will: the JS is valid, the
element is not there. This is what killed the whole sound test at 0.10.3 (see §0). (`beginBtn`
is a known, guarded miss: a legacy landing button app.js tolerates being absent.)

---

## 9. One-line status

The app is a **working, free, on-device AI video editor with a cinematic landing page**;
the biggest blocker is a **fresh Gemini key in the Cloudflare worker**, after which the
story-driven Director is live. Long-term: collect data → train VevrisModel → retire Gemini.
