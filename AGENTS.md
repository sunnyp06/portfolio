# portfolio

Sunny Ughareja's personal site, [iamsunnyu.com](https://iamsunnyu.com): a home page
(an animated heading, skills, project cards that open into modals) and an about page.
Next.js 14 (App Router) with MUI 5 and Emotion, framer-motion for the cards, and an
animated heading made with EffectCraft and played with dotLottie
(`@lottiefiles/dotlottie-web`). This is a public repo.

- **Never add `Co-Authored-By: Claude` or any AI attribution to commit messages or
  PR descriptions.**

## Run it

```sh
npm ci
npm run dev            # http://localhost:3000; `npx next dev -p 3100` for another port
```

- Node 24 (`engines` in `package.json`).
- One env var, optional: `NEXT_PUBLIC_GA_MEASUREMENT_ID` for Google Analytics. Vercel
  Analytics needs nothing.
- **Restart the dev server after deleting or renaming a module.** Hot reload keeps the
  old module and the page throws `Cannot read properties of undefined (reading 'call')`
  from `webpack.js`. A production build doesn't.

## Verify a change

Verify by running, not by reading: run the gate, then exercise the change the way it
is used, and say what you ran and what it said. Never claim a pass you didn't see.

| Touched | Gate | Exercise it |
|---|---|---|
| anything under `src/` | `npx tsc --noEmit -p .`, `npm run lint`, `npm run build` | dev server, then `ab` screenshots at desktop width and at 390 px |
| `animations/*.jsx` | `npm run animations`, then the gate | the frame sheets and GIFs from the `effectcraft` skill, then the page in `ab` |
| `KineticIntro.tsx` | the gate | in `ab`, read `data-phase`/`data-playing` on the heading's animation box while you load, hover, click and scroll; also check with `ab set media light reduced-motion` |

There are no tests.

## The animated heading

- **The `.jsx` files and `animations/heading.state.mjs` are the source.**
  `animations/*.jsx` are EffectCraft scripts; `npm run animations`
  (`animations/build.sh`) rebuilds `src/animations/*.json` from them, then
  `animations/package-lottie.mjs` packs the two liquid ones and the state machine into
  `src/animations/heading.lottie`. Never edit the JSON or the `.lottie` by hand.
  Running the build on an unchanged checkout leaves the tree clean, and must keep
  doing so: dotlottie-js stamps zip entries with the current time, so the packer
  re-zips them with a fixed one.
  - It needs `effectcraft-cli` on `PATH`; the workspace's `effectcraft` skill
    installs and updates it.
  - It installs Montserrat when it's missing, because EffectCraft silently swaps in
    another font without it.
- **What plays:** `heading.lottie` holds two animations and one state machine.
  - `intro` (`intro-liquid.json`) is the 4.2 s intro.
  - `after` (`intro-liquid-after.json`) holds segments named by comp markers, which
    states name in `segment`:
    - the idle loop
    - a `poke-N` reaction per glyph, where N is the glyph's index in the text
    - `party`, which every fifth poke plays instead
    - the scroll exit
  - `heading.state.mjs` generates the behaviour: intro → idle, poke, party, replay,
    scroll. Its state names are what `data-phase` shows. After two quiet idle loops
    (about 12 s), `calm` resets the poke count and hands straight back to idle.
  - A `phone` theme, which `KineticIntro` applies below 600 px, enlarges the sparks
    and spreads them apart.
  - `intro.json` is the first version, built but not packed.
- **The glyph list is written twice.** `intro-liquid-after.jsx` names a `hit N x`
  layer and a `poke-N` marker for each non-space glyph of its `TEXT`, and
  `heading.state.mjs` derives the same names from its own copy of `TEXT`. Change both
  or the touches silently stop matching.
- **The machine hit-tests the invisible `hit N x` rectangles, not the glyphs.** A
  glyph's own bounds are a sliver for `I`, `,` or `.`, about 2 px wide on a phone. The
  rectangles must stay at 0 opacity.
- **`KineticIntro.tsx` adds only the mouse click and the scroll position.**
  - The machine's pointer events don't carry the pointer type, and a tap pokes where a
    click replays, so React fires `replay` on mouse clicks only.
  - Scroll sets the `scroll` input, and React sets the frame while in the `scroll`
    state: `SetProgress` only runs on entering a state, and counts across the whole
    animation, not the segment.
- **One playhead means one reaction at a time.** Poke and party states have no `poke`
  transition, so touches during a reaction are dropped: fired events don't queue.
  Count pokes in a state's `entryActions`, not in the pointer interaction, because a
  tap fires both `PointerEnter` and `PointerDown`.
- **The packer adds the Lottie slots, because EffectCraft can't export them.**
  `package-lottie.mjs` tags each spark's static group scale and position with a slot
  id, and declares slot defaults equal to the exported values. Desktop renders
  pixel-identically to an unslotted file only while those defaults match.
- **A theme applies to the animation that was loaded when it was set.** The machine
  loads `after` when it leaves the intro, which drops a theme set at load, so React
  sets it again on the first state after each intro.
- **A `Tweened` transition enters its target state when the tween ends**, so
  `data-phase` still reads `idle` for the tween's 0.06 s. Read the phase after it.
  The reaction waits for it, so it adds straight to the delay a touch feels.
- **A guardless transition fires at once**, not when the state's animation ends. To
  wait for the end, an `OnComplete` interaction fires the `done` event.
- **Set `renderConfig.devicePixelRatio` to `window.devicePixelRatio`.** The player
  defaults to `1 + (dpr - 1) * 0.75`, which is visibly soft on a 2x screen.
- **The WASM renderer is served from this site** (`DotLottie.setWasmUrl` with a
  `new URL(..., import.meta.url)` asset). Without that call the player fetches it from
  jsDelivr.
- **The layout is fixed.** The comps are 1600×280, twice the 96 px `<h1>`. Their final
  frame must match the heading's text exactly (Montserrat Light, `#212121`, the
  per-glyph positions computed in the scripts).
- **Every rest frame must be pixel-identical to the after-animation's frame 0**, or
  a handoff visibly jumps. That covers the intro's last frame, and the first and last
  frame of every segment except the scroll exit's end. After a change, render them
  with `effectcraft-cli render-frame` (the frame numbers are the markers' `tm` and
  `tm + dr` in the exported JSON) and diff them with Pillow, converting to RGB first.
  Anything used twice must be reset in between: the sun's rays are trimmed back to
  0/0 one frame after each use.
- **One text layer per glyph.** Lottie's text export bakes per-character animation at
  frame 0.
- **The player clips to the comp's edges.** On the page those edges are invisible, so
  a shape crossing one is cut off flat in open white space.
- The heading keeps its text in a visually hidden span for screen readers; the
  animation itself is `aria-hidden`. The `<canvas>` needs `display: block`, or it
  sits on the text baseline and overlaps the subtitle on phones.

## Deploys

- Vercel project `portfolio`, team `sunny-ugharejas-projects`. **A push to `main` is a
  production deploy** to iamsunnyu.com.
- Deploy status: `gh api repos/sunnyp06/portfolio/commits/<sha>/status`.
- Build logs: `npx vercel inspect <deployment> --logs --scope sunny-ugharejas-projects`.
- **Node is pinned in `package.json`** because Vercel stopped building the project's
  old Node 20 setting and failed every deploy. Keep `engines` on a version Vercel
  supports.

## Source control

- Branch before committing: `feat/`, `fix/`, `refactor/`, `docs/`, `chore/` and a
  short kebab-case description.
- Pushing to `main`, opening PRs and merging need asking.
- A PR is a few bullet points with before and after screenshots of the change.

## Keeping a record

Decisions and traps go here, briefly, as rules a reader could break. This file is not
a changelog; the commit message carries the story.
