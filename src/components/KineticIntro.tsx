"use client";
import { Box, Typography } from "@mui/material";
import type { AnimationItem, AnimationSegment } from "lottie-web";
import { useEffect, useRef } from "react";
import intro from "@/animations/intro-liquid.json";
import after from "@/animations/intro-liquid-after.json";

const TEXT = "Hi, I'm Sunny.";
const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;
// The comp is 2x the 96px heading it replaces; see animations/intro-liquid.jsx.
const WIDTH = intro.w / 2;
// lottie's <svg> is inline: left alone it sits on the h1's baseline, below its box.
const layer = { position: "absolute", inset: 0, "& svg": { display: "block" } } as const;

// Segments of intro-liquid-after.json, by the comp markers its .jsx sets.
function segment(name: string): AnimationSegment {
  const m = after.markers.find((mk) => mk.cm === name);
  if (!m) throw new Error(`intro-liquid-after.json has no "${name}" marker`);
  return [m.tm, m.tm + m.dr];
}

type Phase = "intro" | "idle" | "hover" | "scroll";

// Plays the intro, then hands off to the "after" animation, whose segments all
// start on the intro's last frame: an idle loop, a reaction to hover (or a
// tap), and a burst scrubbed by scrolling the heading away. A click replays
// the intro.
export default function KineticIntro() {
  const root = useRef<HTMLSpanElement>(null);
  const introEl = useRef<HTMLSpanElement>(null);
  const afterEl = useRef<HTMLSpanElement>(null);
  const api = useRef({ hover: () => {}, replay: () => {} });
  const lastPointer = useRef("mouse");

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    // lottie-web touches `document` on import, so it loads in the browser only.
    import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      const box = root.current, iEl = introEl.current, aEl = afterEl.current;
      if (cancelled || !box || !iEl || !aEl) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const introAnim = lottie.loadAnimation({
        container: iEl,
        renderer: "svg",
        loop: false,
        autoplay: !reduce,
        animationData: intro,
      });
      if (reduce) {
        introAnim.goToAndStop(introAnim.totalFrames - 1, true);
        cleanup = () => introAnim.destroy();
        return;
      }

      const idle = segment("idle"), hover = segment("hover"), scroll = segment("scroll");
      // Preloaded and hidden, parked on its first frame (the intro's last).
      const afterAnim: AnimationItem = lottie.loadAnimation({
        container: aEl,
        renderer: "svg",
        loop: false,
        autoplay: false,
        animationData: after,
      });
      afterAnim.goToAndStop(idle[0], true);

      let phase: Phase = "intro";
      let onScreen = true;
      let progress = 0;
      const mark = () => {
        box.dataset.phase = phase;
        box.dataset.playing = String(phase === "intro" ? !introAnim.isPaused : !afterAnim.isPaused);
      };
      const show = (which: "intro" | "after") => {
        aEl.style.visibility = which === "after" ? "visible" : "hidden";
        iEl.style.visibility = which === "intro" ? "visible" : "hidden";
      };
      const startIdle = () => {
        phase = "idle";
        if (onScreen && !document.hidden) {
          afterAnim.loop = true;
          afterAnim.playSegments(idle, true);
        } else {
          afterAnim.goToAndStop(idle[0], true);
        }
        mark();
      };
      // The scroll burst runs from 10% to 90% of the way to the heading's bottom
      // leaving the top of the viewport.
      const readProgress = () => {
        const r = box.getBoundingClientRect();
        const distance = r.top + window.scrollY + r.height;
        return Math.min(1, Math.max(0, (window.scrollY - 0.1 * distance) / (0.8 * distance)));
      };
      const applyScroll = () => {
        if (phase === "intro") return; // the intro finishes first; the hand-off reads the scroll
        if (progress > 0) {
          phase = "scroll";
          afterAnim.loop = false;
          afterAnim.goToAndStop(scroll[0] + progress * (scroll[1] - scroll[0]), true);
          mark();
        } else if (phase === "scroll") {
          startIdle();
        }
      };

      introAnim.addEventListener("complete", () => {
        show("after");
        progress = readProgress();
        if (progress > 0) applyScroll();
        else startIdle();
      });
      afterAnim.addEventListener("complete", () => {
        if (phase === "hover") startIdle();
      });

      api.current.hover = () => {
        if (phase !== "idle") return;
        phase = "hover";
        afterAnim.loop = false;
        afterAnim.playSegments(hover, true);
        mark();
      };
      api.current.replay = () => {
        if (phase === "intro" || phase === "scroll") return;
        phase = "intro";
        afterAnim.pause();
        afterAnim.goToAndStop(idle[0], true);
        show("intro");
        introAnim.goToAndPlay(0, true);
        mark();
      };

      let frame = 0;
      const onScroll = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          progress = readProgress();
          applyScroll();
        });
      };
      const resume = () => {
        if (phase !== "idle") return;
        if (onScreen && !document.hidden) startIdle();
        else {
          afterAnim.pause();
          mark();
        }
      };
      const observer = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        resume();
      });
      observer.observe(box);
      window.addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("visibilitychange", resume);
      show("intro");
      mark();

      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        window.removeEventListener("scroll", onScroll);
        document.removeEventListener("visibilitychange", resume);
        introAnim.destroy();
        afterAnim.destroy();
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
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") api.current.hover();
        }}
        // A tap is a hover on touch screens; a click replays the intro.
        onClick={() => (lastPointer.current === "touch" ? api.current.hover() : api.current.replay())}
        sx={{
          display: "block",
          position: "relative",
          mx: "auto",
          width: `min(${WIDTH}px, 100%)`,
          aspectRatio: `${intro.w} / ${intro.h}`,
        }}
      >
        <Box ref={introEl} component="span" sx={layer} />
        <Box ref={afterEl} component="span" sx={{ ...layer, visibility: "hidden" }} />
      </Box>
    </Typography>
  );
}
