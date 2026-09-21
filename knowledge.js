/* ================================================================
   vClyps knowledge corpus v1 — short-form editing expertise
   Distilled, structured principles of what makes short-form content
   hold attention. Stored into the VevrisModel training dataset (once
   per version) so the future model learns the craft, not just the
   examples. NOT used to change editing behavior yet, per the owner's
   instruction — collection only.
   ================================================================ */

window.VEVRIS_KNOWLEDGE = {
  // CORPUS version, not the app version (that is version.js alone). Bumping
  // this re-folds the corpus into the training dataset under a new key.
  version: 2,
  domain: "short-form video editing (Reels / Shorts / TikTok) and story-driven editing",
  principles: {

    structure: [
      "The proven spine is Hook -> Context -> Body/Payoff -> CTA; ~70-90% completion comes from getting this order right",
      "CONTEXT is the most-skipped beat: immediately after the hook, orient the viewer in one quick line (who/what/where/why it matters) or a strong hook still loses them",
      "Promise in second one, deliver by second ten; the payoff must answer the hook's exact question",
      "Filler between beats kills retention — every second must advance hook, context, payoff, or CTA"
    ],

    hooks: [
      "The first 1-3 seconds decide most of retention; open mid-action or mid-sentence-of-intrigue, never with logos, greetings, or setup",
      "Strong hook types: open question, bold claim, visible stakes, pattern interrupt, result-first (show the payoff, then explain how)",
      "Cold-open works: tease the single best moment first, then restart the story in order",
      "Text hooks amplify audio hooks; a hook line on screen should create a curiosity gap, not summarize",
      "Never answer the hook's question immediately; the gap between question and answer IS the video"
    ],

    retention: [
      "Retention comes from open loops: the viewer must always be waiting for something specific",
      "Every scene must either advance the story or raise a new question; anything else gets cut",
      "Re-hook every 5-10 seconds with a new development, reveal, or escalation — development, not a camera cut",
      "Dead air, repeated information, and filler words are the biggest droppers; remove ruthlessly",
      "The payoff must match or exceed the hook's promise, or viewers punish the account on future videos"
    ],

    pacing: [
      "Pacing is information rate, not cut rate; a 20-second uncut monologue with high information density outperforms rapid empty cuts",
      "Over continuous speech, cut BETWEEN thoughts, never inside them; jump-cuts remove pauses between sentences, not words",
      "Vary rhythm: fast sections feel faster after a deliberate slow beat; constant speed reads as monotone",
      "Speed ramps and punch-in zooms mark emphasis moments; more than one every ~8 seconds dilutes them to noise",
      "Silence is a tool: a 0.5s hold before a reveal multiplies its impact"
    ],

    story: [
      "Understand the whole story before cutting anything; editors remove what the story does not need, they do not collect highlights",
      "Minimum viable story: someone wants something, something resists, something resolves; find those three in any footage",
      "Setup earns the payoff: cutting context to save time makes the climax meaningless",
      "Chronology is default; only reorder for a cold-open tease or a deliberate flashback structure",
      "One video, one story; a second storyline is a second video"
    ],

    captions: [
      "Captions sit center-screen or just below center for vertical video; bottom captions collide with platform UI",
      "One short phrase at a time (3-5 words), synchronized to speech; full sentences on screen read as walls of text",
      "Captions emphasize, not duplicate: keywording, emojis sparingly, emphasis color on the single key word",
      "High contrast bold sans-serif with strong shadow or outline; must be readable on any background",
      "85 percent of short-form is watched with sound available but captions still lift retention — caption everything spoken"
    ],

    audio: [
      "Cut on beats when music drives; cut on sentence boundaries when speech drives; speech wins conflicts",
      "Loudness spikes, laughter, and pitch rises mark emotional peaks — prime hook and re-hook material",
      "Keep natural audio under B-roll: real sound sells authenticity",
      "Trending or high-energy music raises perceived pace without extra cuts"
    ],

    cta: [
      "One CTA per video, at the end, over a stable shot: follow, comment bait, or watch-next",
      "Comment-bait questions outperform generic 'follow for more' for algorithm engagement",
      "Loop-friendly endings (final frame flows into the first) exploit rewatch-count ranking"
    ],

    formats: {
      talking: "Sentences are atomic; edit = drop filler sentences + tighten pauses + caption everything + hook cold-open",
      vlog_story: "Chronological with time compression; keep transitions between locations short; narrate over B-roll",
      montage: "Beat-synced 1-2.5s cuts, escalating energy, best shot placed at the musical climax",
      tutorial: "Result first as the hook, then steps in order, each step captioned; never skip a step viewers need",
      reaction: "The reaction face is the payoff; cut to it early and often, keep the trigger visible in split or before"
    }
  }
};
