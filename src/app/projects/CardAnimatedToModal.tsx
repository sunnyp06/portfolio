"use client";
import { Box, CardActionArea, Modal, useMediaQuery, useTheme } from "@mui/material";
import { animate, MotionValue, useMotionValue, useReducedMotion } from "framer-motion";
import { ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";

export type CardAnimatedToModalProps = {
  /** Accessible name of the dialog. */
  label: string;
  preview: ReactNode;
  renderModal: (args: { fullScreen: boolean; handleClose: () => void }) => ReactNode;
};

type Rect = { x: number; y: number; width: number; height: number };

const RADIUS = 20;
const GUTTER = 32;
const MAX_WIDTH = 900;
const REST_SHADOW = "0 8px 40px -12px rgba(0,0,0,0.3)";
// A spring keeps its velocity when reversed, so a close mid-open turns around smoothly.
// restDelta is in progress units: 0.001 of a 900 px modal is under a pixel of snap at rest.
const SPRING = { type: "spring", bounce: 0, restDelta: 0.001, restSpeed: 0.01 } as const;
const OPEN_S = 0.5;
const CLOSE_S = 0.42;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ramp = (v: number, start: number, end: number) => clamp01((v - start) / (end - start));

/**
 * A preview card that grows into a modal (a "container transform"): one opaque surface
 * moves from the card's rect to the modal's while the preview fades out and the modal's
 * content fades in. Everything is derived from a single progress value, so any toggle
 * mid-flight simply retargets it.
 */
export default function CardAnimatedToModal({ label, preview, renderModal }: CardAnimatedToModalProps) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("md"));
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const openRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const progress = useMotionValue(0);

  const handleOpen = useCallback(() => {
    openRef.current = true;
    setOpen(true);
    setMounted(true);
  }, []);
  const handleClose = useCallback(() => {
    openRef.current = false;
    setOpen(false);
  }, []);
  const handleClosed = useCallback(() => {
    if (!openRef.current) setMounted(false);
  }, []);

  return (
    <>
      <CardActionArea
        ref={triggerRef}
        onClick={handleOpen}
        aria-haspopup="dialog"
        sx={{
          // The surface sits exactly over it while the modal is up. Opacity, not visibility:
          // a visibility-hidden button drops focus, and the modal must hand it back on close.
          opacity: mounted ? 0 : 1,
          // A <button> doesn't inherit the page font, and the overlay's copy of the card must match it.
          font: "inherit",
          textAlign: "inherit",
          borderRadius: `${RADIUS}px`,
          boxShadow: REST_SHADOW,
          transition: "transform 0.25s cubic-bezier(0.2, 0, 0, 1), box-shadow 0.25s",
          "&:hover": {
            transform: "translateY(-4px)",
            boxShadow: "0 16px 40px -12px rgba(0,0,0,0.35)",
          },
        }}
      >
        {preview}
      </CardActionArea>

      <Modal open={mounted} onClose={handleClose} hideBackdrop>
        <Box sx={{ outline: "none" }}>
          <Overlay
            label={label}
            open={open}
            fullScreen={fullScreen}
            progress={progress}
            triggerRef={triggerRef}
            preview={preview}
            onOpen={handleOpen}
            onClose={handleClose}
            onClosed={handleClosed}
          >
            {renderModal({ fullScreen, handleClose })}
          </Overlay>
        </Box>
      </Modal>
    </>
  );
}

type OverlayProps = {
  label: string;
  open: boolean;
  fullScreen: boolean;
  progress: MotionValue<number>;
  triggerRef: React.RefObject<HTMLElement>;
  preview: ReactNode;
  children: ReactNode;
  onOpen: () => void;
  onClose: () => void;
  onClosed: () => void;
};

function Overlay({
  label,
  open,
  fullScreen,
  progress,
  triggerRef,
  preview,
  children,
  onOpen,
  onClose,
  onClosed,
}: OverlayProps) {
  const reducedMotion = useReducedMotion();
  const backdropRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const previewLayerRef = useRef<HTMLDivElement>(null);
  const contentLayerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const from = useRef<Rect | null>(null);
  const to = useRef<Rect | null>(null);
  const fullScreenRef = useRef(fullScreen);
  fullScreenRef.current = fullScreen;

  // Styles are written straight to the DOM each frame; React renders this tree once.
  const apply = useCallback((raw: number) => {
    const a = from.current;
    const b = to.current;
    const surface = surfaceRef.current;
    const previewLayer = previewLayerRef.current;
    const contentLayer = contentLayerRef.current;
    const backdrop = backdropRef.current;
    if (!a || !b || !surface || !previewLayer || !contentLayer || !backdrop) return;
    const v = clamp01(raw);
    const endRadius = fullScreenRef.current ? 0 : RADIUS;
    surface.style.transform = `translate3d(${lerp(a.x, b.x, v)}px, ${lerp(a.y, b.y, v)}px, 0)`;
    surface.style.width = `${lerp(a.width, b.width, v)}px`;
    surface.style.height = `${lerp(a.height, b.height, v)}px`;
    surface.style.borderRadius = `${lerp(RADIUS, endRadius, v)}px`;
    surface.style.boxShadow = `0 ${lerp(8, 24, v)}px ${lerp(40, 80, v)}px ${lerp(-12, -16, v)}px rgba(0,0,0,${lerp(0.3, 0.4, v)})`;
    previewLayer.style.opacity = String(1 - ramp(v, 0, 0.3));
    const contentIn = ramp(v, 0.3, 0.9);
    contentLayer.style.opacity = String(contentIn);
    contentLayer.style.transform = `translateY(${(1 - ramp(v, 0.3, 1)) * 16}px)`;
    // Interactive once mostly faded in, so a quick tap on close works mid-open; below it,
    // clicks fall to the surface, which reopens while closing.
    contentLayer.style.pointerEvents = v > 0.6 ? "auto" : "none";
    backdrop.style.opacity = String(v);
  }, []);

  const measure = useCallback(() => {
    const trigger = triggerRef.current;
    const contentLayer = contentLayerRef.current;
    const content = contentRef.current;
    const previewLayer = previewLayerRef.current;
    if (!trigger || !contentLayer || !content || !previewLayer) return;
    const r = trigger.getBoundingClientRect();
    from.current = { x: r.left, y: r.top, width: r.width, height: r.height };
    previewLayer.style.width = `${r.width}px`;

    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    let target: Rect;
    if (fullScreenRef.current) {
      target = { x: 0, y: 0, width: vw, height: vh };
    } else {
      const width = Math.min(MAX_WIDTH, vw - 2 * GUTTER);
      contentLayer.style.width = `${width}px`;
      const height = Math.min(content.offsetHeight, vh - 2 * GUTTER);
      target = { x: (vw - width) / 2, y: (vh - height) / 2, width, height };
    }
    to.current = target;
    contentLayer.style.width = `${target.width}px`;
    contentLayer.style.height = `${target.height}px`;
  }, [triggerRef]);

  useLayoutEffect(() => {
    measure();
    apply(progress.get());
    const unsubscribe = progress.on("change", apply);
    const onResize = () => {
      measure();
      apply(progress.get());
    };
    window.addEventListener("resize", onResize);
    return () => {
      unsubscribe();
      window.removeEventListener("resize", onResize);
    };
  }, [apply, measure, progress]);

  useLayoutEffect(() => {
    measure();
    apply(progress.get());
  }, [fullScreen, measure, apply, progress]);

  useLayoutEffect(() => {
    const target = open ? 1 : 0;
    // The card is where the surface must land, so measure again before every close.
    if (!open) measure();
    if (reducedMotion) {
      progress.set(target);
      if (!open) onClosed();
      return;
    }
    const controls = animate(progress, target, {
      ...SPRING,
      duration: open ? OPEN_S : CLOSE_S,
      onComplete: open ? undefined : onClosed,
    });
    return () => controls.stop();
  }, [open, reducedMotion, measure, progress, onClosed]);

  return (
    <>
      <Box
        ref={backdropRef}
        onClick={open ? onClose : undefined}
        sx={{ position: "fixed", inset: 0, backgroundColor: "rgba(15, 15, 20, 0.5)", opacity: 0 }}
      />
      <Box
        ref={surfaceRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        // While it shrinks back, the surface is where the card was: a click there reopens it.
        onClick={open ? undefined : onOpen}
        sx={{
          position: "fixed",
          top: 0,
          left: 0,
          overflow: "hidden",
          // Not background.paper: the theme sets it to a gradient, invalid as a color.
          backgroundColor: "#fff",
          willChange: "transform, width, height",
          cursor: open ? "auto" : "pointer",
        }}
      >
        <Box ref={previewLayerRef} aria-hidden sx={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}>
          {preview}
        </Box>
        <Box
          ref={contentLayerRef}
          sx={{ position: "absolute", top: 0, left: 0, overflowY: "auto", overscrollBehavior: "contain", opacity: 0 }}
        >
          <Box ref={contentRef}>{children}</Box>
        </Box>
      </Box>
    </>
  );
}
