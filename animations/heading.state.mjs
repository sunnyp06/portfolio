// The heading's dotLottie state machine, packed into src/animations/heading.lottie by
// package-lottie.mjs. State names are what KineticIntro shows as data-phase.
//
//   intro -> idle            the intro plays once, then the calm loop
//   idle  -> poke-N          the pointer enters (or presses) glyph N: it hops, the hop
//                            ripples out, sparks fly; the full stop pops a sun
//   idle  -> party           every fifth poke instead: a jumping wave and confetti
//   idle  -> calm -> idle    after two quiet idle loops (~12 s untouched), the poke
//                            count resets; calm passes straight through
//   any   -> intro           a mouse click (React fires `replay`)
//   any   -> scroll          scrubbed by scrolling away (React sets `scroll`, and the frame)
//
// A poke or party plays to its end; touches meanwhile are ignored, since one playhead
// can't run two reactions and cutting one short would snap its letters home.

// Must match animations/intro-liquid-after.jsx: per non-space glyph, an invisible hit
// area layer "hit <index in TEXT> <glyph>" and a "poke-<index>" marker.
const TEXT = "Hi, I'm Sunny.";
const glyphs = [...TEXT].map((ch, index) => ({ ch, index })).filter(({ ch }) => ch !== " ");
const PARTY_EVERY = 5;
// Idle is a 6 s loop that restarts whenever a reaction ends, so two completed loops
// mean about 12 s without a touch.
const QUIET_LOOPS = 2;
const settle = [
  { type: "SetNumeric", inputName: "quiet", value: 0 },
];

const scrollAway = { type: "Transition", toState: "scroll", guards: [{ type: "Numeric", inputName: "scroll", conditionType: "GreaterThan", compareTo: 0 }] };
const replay = { type: "Transition", toState: "intro", guards: [{ type: "Event", inputName: "replay" }] };
const done = (toState) => ({ type: "Transition", toState, guards: [{ type: "Event", inputName: "done" }] });
// Leaving idle mid-loop tweens the drifting gradient and the rolling dot back to the
// rest frame every reaction starts on, instead of jumping. The reaction waits for the
// tween, so it's as short as hides the jump.
const fromIdle = (toState, guards) => ({ type: "Tweened", toState, duration: 0.06, easing: [0.4, 0, 0.2, 1], guards });
const poke = { type: "Event", inputName: "poke" };

const touch = glyphs.flatMap(({ ch, index }) =>
  // PointerEnter for a mouse passing over; PointerDown for a tap, which has no hover.
  ["PointerEnter", "PointerDown"].map((type) => ({
    type,
    layerName: `hit ${index} ${ch}`,
    actions: [
      { type: "SetNumeric", inputName: "letter", value: index },
      { type: "Fire", inputName: "poke" },
    ],
  })),
);

export default {
  initial: "intro",
  inputs: [
    { type: "Event", name: "done" },
    { type: "Event", name: "poke" },
    { type: "Event", name: "replay" },
    { type: "Numeric", name: "letter", value: -1 },
    { type: "Numeric", name: "pokes", value: 0 },
    { type: "Numeric", name: "quiet", value: 0 },
    { type: "Numeric", name: "scroll", value: 0 },
  ],
  interactions: [
    ...touch,
    { type: "OnLoopComplete", stateName: "idle", actions: [{ type: "Increment", inputName: "quiet", value: 1 }] },
    ...["intro", "party", ...glyphs.map(({ index }) => `poke-${index}`)].map((stateName) => ({
      type: "OnComplete",
      stateName,
      actions: [{ type: "Fire", inputName: "done" }],
    })),
  ],
  states: [
    {
      type: "PlaybackState",
      name: "intro",
      animation: "intro",
      autoplay: true,
      transitions: [
        { ...done("scroll"), guards: [...done("scroll").guards, ...scrollAway.guards] },
        done("idle"),
      ],
    },
    {
      type: "PlaybackState",
      name: "idle",
      animation: "after",
      segment: "idle",
      loop: true,
      autoplay: true,
      transitions: [
        // Checked in order: the party wins over the poke it replaces.
        fromIdle("party", [poke, { type: "Numeric", inputName: "pokes", conditionType: "GreaterThanOrEqual", compareTo: PARTY_EVERY - 1 }]),
        ...glyphs.map(({ index }) =>
          fromIdle(`poke-${index}`, [poke, { type: "Numeric", inputName: "letter", conditionType: "Equal", compareTo: index }]),
        ),
        replay,
        scrollAway,
        { type: "Transition", toState: "calm", guards: [{ type: "Numeric", inputName: "quiet", conditionType: "GreaterThanOrEqual", compareTo: QUIET_LOOPS }] },
      ],
    },
    // Entered on a loop boundary, where idle is on its first frame again, and left at
    // once for idle, which restarts on that same frame: nothing moves.
    {
      type: "PlaybackState",
      name: "calm",
      animation: "after",
      segment: "idle",
      autoplay: true,
      entryActions: [{ type: "SetNumeric", inputName: "pokes", value: 0 }, ...settle],
      transitions: [{ type: "Transition", toState: "idle" }],
    },
    ...glyphs.map(({ index }) => ({
      type: "PlaybackState",
      name: `poke-${index}`,
      animation: "after",
      segment: `poke-${index}`,
      autoplay: true,
      entryActions: [{ type: "Increment", inputName: "pokes", value: 1 }, ...settle],
      transitions: [done("idle"), replay, scrollAway],
    })),
    {
      type: "PlaybackState",
      name: "party",
      animation: "after",
      segment: "party",
      autoplay: true,
      entryActions: [{ type: "SetNumeric", inputName: "pokes", value: 0 }, ...settle],
      transitions: [done("idle"), replay, scrollAway],
    },
    {
      type: "PlaybackState",
      name: "scroll",
      animation: "after",
      segment: "scroll",
      transitions: [
        { type: "Transition", toState: "idle", guards: [{ type: "Numeric", inputName: "scroll", conditionType: "Equal", compareTo: 0 }] },
      ],
    },
  ],
};
