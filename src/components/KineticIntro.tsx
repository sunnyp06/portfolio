"use client";
import { Box, Typography } from "@mui/material";
import { useEffect, useRef } from "react";
import intro from "@/animations/intro-liquid.json";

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

export default function KineticIntro() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let destroy = () => {};
    let cancelled = false;
    // lottie-web touches `document` on import, so it loads in the browser only.
    import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      if (cancelled || !container.current) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const anim = lottie.loadAnimation({
        container: container.current,
        renderer: "svg",
        loop: false,
        autoplay: !reduce,
        animationData: intro,
      });
      if (reduce) anim.goToAndStop(anim.totalFrames - 1, true);
      destroy = () => anim.destroy();
    });
    return () => {
      cancelled = true;
      destroy();
    };
  }, []);

  return (
    <Typography variant="h1" align="center">
      <Box component="span" sx={visuallyHidden}>
        {TEXT}
      </Box>
      <Box
        ref={container}
        component="span"
        aria-hidden
        sx={{
          display: "block",
          mx: "auto",
          width: `min(${WIDTH}px, 100%)`,
          aspectRatio: `${intro.w} / ${intro.h}`,
        }}
      />
    </Typography>
  );
}
