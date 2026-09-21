# vClyps — edit videos your way

*The editing app by **Vevris**.* Black, white, and crimson; light and dark
themes; runs entirely in your browser. Tell it what you want and it edits for
you — or take full control yourself.

## Architecture: built to outgrow Gemini

VevrisBrain is always the orchestrator. It never hands control to an external
model — it builds a structured request and asks the **Intelligence Layer**
(`intelligence.js`), which routes to the best available provider:

```
User → VevrisBrain → IntelligenceEngine → VevrisModelProvider (ours, future)
                                        → GeminiProvider      (temporary, opt-in)
                                        → built-in heuristics (always available)
```

- **Gemini is temporary — and now story-driven (Director v2).** The Director
  runs a strict 10-stage pipeline (understand the full footage → extract the
  story → map narrative structure → viewer psychology → hooks → strategy →
  justified timeline → captions → restrained effects → confidence score) and
  answers only in structured JSON. It receives transcripts AND sampled
  keyframe images, so it genuinely sees the footage. Every cut carries a
  written reason; VevrisBrain validates and executes the plan.
- **Keys are never in the app.** The owner's Gemini key lives only on a free
  Cloudflare Worker proxy (`worker.js` — 5-minute deploy, instructions
  inside; then paste the worker URL into `PROXY_URL` at the top of
  `intelligence.js`). Users cannot extract the key because the browser never
  receives it. A user's own key saved in Settings goes direct to Google and
  takes priority. With neither proxy nor key, the on-device brain plans
  everything. ⚠ If an older build ever shipped a key in source, revoke that
  key — anything once published is compromised.
- **Every AI edit becomes training data.** Prompts, footage metadata,
  transcripts, the chosen plan, and export-approved final timelines are stored
  locally as a structured dataset (Settings → download as JSON) — built
  specifically to train Vevris's own editing model later. Swapping Gemini for
  VevrisModel is a one-line provider change; nothing else in the app moves.
- **Editorial rules are enforced regardless of provider:** never cut
  mid-sentence, keep clips chronological (a cold-open hook is the only
  sanctioned reorder), and caption all speech.

## Short-form engine (Reels / Shorts / TikTok)

Pick the **Reels / Shorts** format (or just mention "reel"/"shorts" in the
prompt) and the Vevris brain scores every instant of your footage on three
point systems — **hook points** (loudness spikes, motion bursts, high-pitch
excitement, hook wording in the transcript), **retention points** (sustained
energy, variety, sharpness), and **engagement points** (speech and delivery).
It then builds the proven short-form structure:

1. **Hook** — the single highest-hook-scoring moment opens the video,
   started mid-action with a hook text overlay
2. **Retention** — rapid 1–2.5s cuts with escalating energy and pattern
   interrupts (punch-in zooms, speed ramps), beat-locked when the audio is musical
3. **Call to action** — a stable closing shot with a "Follow for more ✦" overlay

Shorts export **vertical 9:16 (720×1280)** with smart cropping that follows
where the motion is in frame. Other formats (Recap, Film, Story) ride the same
scoring pathway with their own structure rules. User wishes always beat format
defaults — say "slow" and a Short stays slow.

## One flow, best of both worlds

A landing page explains the app, then the **+** gateway drops you
straight into the editor. Add footage, tell vClyps what you want (or
leave the prompt empty and let it decide) — the AI drafts the whole edit, and
every cut lands on a real timeline where you can trim, split, reorder, and
restyle by hand before exporting. Format and speech-understanding controls
sit right under the prompt bar.

## What actually works (no back-end, no build step)

- Upload videos & photos (TikTok-style **+** button; files never leave your browser)
- Real timeline editing: tap to select, drag to reorder, pull edges to trim,
  split at the playhead, duplicate, delete
- Per-clip speed (0.25×–3×), volume, mute, and 8 color looks; per-text content,
  size, color, position, and timing
- **The Vevris Brain (brain.js)** — the AI genuinely studies your footage
  before cutting, all in the browser:
  - *Watches* every clip: samples frames and measures motion, sharpness,
    brightness, color, and scene changes to find highlights and skip
    dark/blurry/chaotic moments
  - *Listens* to the audio: energy mapping, beat/BPM detection for
    beat-synced cut lengths, and voice detection so it never cuts someone
    off mid-sentence
  - *Transcribes speech* (optional toggle): loads a Whisper speech model
    on demand and transcribes what's said, favoring complete sentences
  - *Decides on its own*: vague prompts — or **no prompt at all** — work;
    pacing, look, length, story arc (calm opening → energy peak → gentle
    ending), Ken Burns motion on photos, and fades are inferred from the
    footage itself, and the summary explains every decision it made
- Prompt understanding on top: length ("30 seconds"), pacing ("fast",
  "calm"), looks ("cinematic"/"vintage"/"noir"…), slow motion, quoted titles
- Full playback engine with playhead, scrubbing, seek, zoomable timeline
- **Real export**: the timeline is rendered in-browser (with looks and text
  baked in) and saved as a video file via MediaRecorder — Chrome/Edge
  recommended
- Undo / redo with keyboard shortcuts (Space, S to split, Del, Ctrl+Z / Ctrl+Y)

Known limits: export renders in real time (a 30s edit takes ~30s), output is
WebM in most browsers (MP4 where supported), and there's a brief flicker when
playback crosses between two different source files.

## Run it

### Background work and notifications

Keep the tab open while a job runs. Exports use a worker clock and explicit
canvas capture on supported desktop browsers, allowing work to continue when
you switch tabs or minimize the window. A browser that cannot support this
pauses the export until you return. An interrupted recording is stopped with a
retry message rather than reported as successfully completed.

In **Settings → Notify me when it's ready**, select **On**, allow the browser
permission, then **Send a test notification**. Completion alerts appear through
the device's notification system as well as inside the app. Browser or system
notification settings, including Do Not Disturb, can suppress banners.
HTTPS (or localhost for development) is required. On iPhone/iPad, open the app
from its Home Screen installation for notification support.

Fullscreen, compact-preview and completion notices support a close button,
horizontal/upward swipe, and Escape while focused. Their timers pause when the
tab is hidden or the notice is hovered/focused. Finished exports offer **Save
video**, and the most recent export is retained in browser storage when space
allows, accessible through **Settings → Save latest video**.

Closing the tab, browser suspension, OS sleep and phone lock can stop local
processing. The notification service worker does not render video and there
is no server job queue or remote push delivery. Guaranteed processing after
closing the app would require a backend renderer and push infrastructure.

Upload `notifications.js`, `notification-sw.js`, `render-clock.js`,
`render-clock-worker.js`, and `manifest.webmanifest` alongside the updated
`app.js`, `styles.css`, `index.html`, and `version.js`. Keep the browser service
worker separate from `worker.js`, which is the existing Cloudflare AI proxy.
No new Cloudflare deployment or paid service is needed for these changes.

Development checks: `node --test tests/notifications.test.cjs`. The optional
`tests/browser.html` fixture generates local moving footage for manual export
checks on an isolated localhost port; do not upload the tests to the live site.

All files sit flat in one folder — no subfolders, no dependencies.

- Open `index.html` in a browser, **or**
- Upload the 5 files to a GitHub repo root and enable
  **Settings → Pages → Deploy from a branch → main / (root)** for a live URL.

```
index.html   # Landing + editor + shared preview & sheets
styles.css   # Vanta-black theme, responsive layout
app.js       # Editing engine, playback, export, history, UI
brain.js     # Footage analysis (vision + audio), transcription, edit planner
README.md
```

Note: the speech-transcription toggle fetches the Whisper model from a CDN the
first time it's used (everything else works fully offline). If it can't load,
Vevris quietly falls back to voice-detection-only editing.
