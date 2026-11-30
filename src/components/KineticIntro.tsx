"use client";
import { Box, Typography } from "@mui/material";
import { useEffect, useRef } from "react";

const TEXT = "Hi, I'm Sunny.";
const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;
// The comps are 1600×280, 2x the 96px heading they replace; see animations/intro-liquid.jsx.
const COMP = { w: 1600, h: 280 };

// Plays src/animations/heading.lottie under its "heading" state machine
// (animations/heading.state.mjs): the intro, then an idle loop; letters react when the
// pointer touches them, and every fifth touch throws a party; scrolling the heading
// away scrubs a burst, and a click replays the intro. The machine hit-tests the
// letters itself; this file only adds the click and the scroll position.
export default function KineticIntro() {
  const root = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fire = useRef<(event: "replay") => void>(() => {});
  const lastPointer = useRef("mouse");

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    import("@lottiefiles/dotlottie-web").then(({ DotLottie }) => {
      const box = root.current, el = canvas.current;
      if (cancelled || !box || !el) return;
      // Served from this site, not the library's default CDN.
      DotLottie.setWasmUrl(new URL("@lottiefiles/dotlottie-web/dotlottie-player.wasm", import.meta.url).href);
      const src = new URL("../animations/heading.lottie", import.meta.url).href;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const player = new DotLottie({
        canvas: el,
        src,
        autoplay: false,
        animationId: "intro",
        // The library's default is 1 + (dpr - 1) * 0.75, which is soft on a 2x screen.
        // freezeOnOffscreen (the default) pauses it while the heading is off screen.
        renderConfig: { devicePixelRatio: window.devicePixelRatio, autoResize: true },
      });

      const mark = () => {
        box.dataset.phase = player.stateMachineGetCurrentState();
        box.dataset.playing = String(player.isPlaying && !player.isFrozen);
      };
      if (!reduce) {
        for (const type of ["play", "pause", "stop", "complete", "freeze", "unfreeze", "stateMachineStateEntered"] as const) {
          player.addEventListener(type, mark);
        }
      }

      // The burst runs from 10% to 90% of the way to the heading's bottom leaving the
      // top of the viewport. The machine picks the state; scrubbing is a frame we set.
      const readProgress = () => {
        const r = box.getBoundingClientRect();
        const distance = r.top + window.scrollY + r.height;
        return Math.min(1, Math.max(0, (window.scrollY - 0.1 * distance) / (0.8 * distance)));
      };
      const applyScroll = () => {
        const progress = readProgress();
        player.stateMachineSetNumericInput("scroll", progress);
        if (player.stateMachineGetCurrentState() === "scroll" && player.segment) {
          const [start, end] = player.segment;
          player.setFrame(start + progress * (end - start));
        }
      };
      let frame = 0;
      const onScroll = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          applyScroll();
        });
      };

      // The "phone" theme scales the sparks up, which are a few px wide on a narrow screen.
      // A theme applies to the animation loaded when it's set, and the machine switches
      // from "intro" to "after", so it's applied again on the first state after the intro.
      const narrow = window.matchMedia("(max-width: 599.95px)");
      let themed = false;
      const applyTheme = () => {
        if (narrow.matches) player.setTheme("phone");
        else player.resetTheme();
        themed = true;
      };
      const onNarrowChange = () => {
        applyTheme();
        themed = false;
      };

      player.addEventListener("load", () => {
        if (reduce) {
          player.setFrame(player.totalFrames - 1);
          return;
        }
        player.stateMachineLoad("heading");
        player.stateMachineStart();
        narrow.addEventListener("change", onNarrowChange);
        applyScroll();
        fire.current = (event) => player.stateMachineFireEvent(event);
        window.addEventListener("scroll", onScroll, { passive: true });
        // On entering the scroll state from the intro, put it on the right frame at once.
        player.addEventListener("stateMachineStateEntered", ({ state }) => {
          if (state === "scroll") applyScroll();
          if (state === "intro") themed = false;
          else if (!themed) applyTheme();
        });
      });

      cleanup = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("scroll", onScroll);
        narrow.removeEventListener("change", onNarrowChange);
        fire.current = () => {};
        player.destroy();
      };
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return (
    <Typography variant="h1" align="center">
      <Box component="span" sx={visuallyHidden}>
        {TEXT}
      </Box>
      <Box
        ref={root}
        component="span"
        aria-hidden
        onPointerDown={(e) => {
          lastPointer.current = e.pointerType;
        }}
        // The machine's pointer events don't say mouse or touch, and a tap is how touch
        // screens poke a letter, so only a mouse click replays the intro.
        onClick={() => {
          if (lastPointer.current === "mouse") fire.current("replay");
        }}
        sx={{
          display: "block",
          position: "relative",
          mx: "auto",
          width: `min(${COMP.w / 2}px, 100%)`,
          aspectRatio: `${COMP.w} / ${COMP.h}`,
        }}
      >
        <Box ref={canvas} component="canvas" sx={{ display: "block", width: "100%", height: "100%" }} />
      </Box>
    </Typography>
  );
}
