import * as React from "react";
import Lenis from "lenis";
import { useLocation } from "react-router-dom";
import { getLenis, setLenis } from "@/lib/smooth-scroll";

function isScrollLocked() {
  return (
    getComputedStyle(document.body).overflowY === "hidden" ||
    getComputedStyle(document.documentElement).overflowY === "hidden"
  );
}

function shouldPrevent(node: Element) {
  if (isScrollLocked()) return true;
  if (!(node instanceof HTMLElement)) return false;
  if (node === document.body || node === document.documentElement) return false;
  if (node.hasAttribute("data-lenis-prevent")) return true;
  const ov = getComputedStyle(node).overflowY;
  return (ov === "auto" || ov === "scroll") && node.scrollHeight > node.clientHeight + 1;
}

export function SmoothScroll() {
  const { pathname } = useLocation();

  React.useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    let rafId = 0;
    let observer: MutationObserver | null = null;

    const teardown = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (lenis) {
        setLenis(null);
        lenis.destroy();
        lenis = null;
      }
    };

    const syncLock = () => {
      if (!lenis) return;
      if (isScrollLocked()) lenis.stop();
      else lenis.start();
    };

    const setup = () => {
      teardown();
      if (motionQuery.matches) return;

      lenis = new Lenis({
        lerp: 0.1,
        smoothWheel: true,
        wheelMultiplier: 1,
        syncTouch: false,
        prevent: shouldPrevent,
      });
      setLenis(lenis);
      syncLock();

      const onFrame = (time: number) => {
        lenis?.raf(time);
        rafId = requestAnimationFrame(onFrame);
      };
      rafId = requestAnimationFrame(onFrame);

      observer = new MutationObserver(syncLock);
      observer.observe(document.body, { attributes: true, attributeFilter: ["style", "class"] });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["style", "class"],
      });
    };

    setup();
    motionQuery.addEventListener("change", setup);
    return () => {
      motionQuery.removeEventListener("change", setup);
      teardown();
    };
  }, []);

  React.useEffect(() => {
    const lenis = getLenis();
    if (lenis) {
      lenis.scrollTo(0, { immediate: true, force: true });
      lenis.resize();
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname]);

  return null;
}
