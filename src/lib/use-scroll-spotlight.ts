"use client";

import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";

/**
 * Updates CSS custom properties (--mx, --my, --spot-x, --spot-y) directly on the
 * hovered element without triggering React re-renders, creating a silky cursor torch effect.
 */
export function useCursorTorch() {
  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const pctX = (px / rect.width) * 100;
    const pctY = (py / rect.height) * 100;

    el.dataset.torchHover = "true";
    el.style.setProperty("--mx", `${px.toFixed(1)}px`);
    el.style.setProperty("--my", `${py.toFixed(1)}px`);
    el.style.setProperty("--spot-x", `${pctX.toFixed(1)}%`);
    el.style.setProperty("--spot-y", `${pctY.toFixed(1)}%`);
    el.style.setProperty("--spot-opacity", "0.95");
  }, []);

  const onPointerLeave = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    delete el.dataset.torchHover;
    el.style.setProperty("--spot-x", "90%");
    el.style.setProperty("--spot-y", "10%");
    el.style.setProperty("--spot-opacity", "0.58");
  }, []);

  return { onPointerMove, onPointerLeave };
}

/**
 * Drives Combo 1 (Laser Horizon Sweep + Staggered Edge Spotlight + Dot Mesh Parallax)
 * smoothly via passive scroll + rAF damping without triggering React re-renders.
 */
export function useScrollSpotlight(cardCount: number, cyclePx = 280) {
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const meshRefs = useRef<Array<HTMLDivElement | null>>([]);

  const setCardRef = useCallback(
    (index: number) => (el: HTMLDivElement | null) => {
      cardRefs.current[index] = el;
    },
    []
  );

  const setMeshRef = useCallback(
    (index: number) => (el: HTMLDivElement | null) => {
      meshRefs.current[index] = el;
    },
    []
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId = 0;
    let active = false;
    let targetP = 0;
    let currentP = 0;

    function computeWave(scrollY: number): number {
      const phase = (scrollY / cyclePx) % 2;
      return phase <= 1 ? phase : 2 - phase;
    }

    function applyFrame() {
      currentP += (targetP - currentP) * 0.22;

      for (let i = 0; i < cardCount; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;

        const stagger = i * 0.08;
        const p = Math.min(1, Math.max(0, currentP * 1.24 - stagger));
        const beamCenter = 90 - p * 80;

        card.style.setProperty("--beam-center", `${beamCenter.toFixed(1)}%`);

        if (card.dataset.torchHover !== "true") {
          card.style.setProperty("--spot-x", `${(94 - p * 82).toFixed(1)}%`);
          card.style.setProperty(
            "--spot-y",
            `${(6 + Math.sin(p * Math.PI) * 26).toFixed(1)}%`
          );
          card.style.setProperty(
            "--spot-opacity",
            `${(0.48 + Math.sin(p * Math.PI) * 0.42).toFixed(2)}`
          );
        }

        const mesh = meshRefs.current[i];
        if (mesh) {
          mesh.style.transform = `translate3d(${(-p * 12).toFixed(1)}px, ${(p * 5).toFixed(1)}px, 0)`;
        }
      }

      if (Math.abs(targetP - currentP) > 0.002) {
        rafId = window.requestAnimationFrame(applyFrame);
      } else {
        active = false;
      }
    }

    function onScroll() {
      targetP = computeWave(window.scrollY);
      if (!active) {
        active = true;
        rafId = window.requestAnimationFrame(applyFrame);
      }
    }

    targetP = computeWave(window.scrollY);
    applyFrame();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [cardCount, cyclePx]);

  return { setCardRef, setMeshRef };
}
