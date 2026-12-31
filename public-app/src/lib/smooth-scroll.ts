import type Lenis from "lenis";

let activeLenis: Lenis | null = null;

export function setLenis(instance: Lenis | null) {
  activeLenis = instance;
}

export function getLenis(): Lenis | null {
  return activeLenis;
}

export function smoothScrollToTop(immediate = false) {
  if (activeLenis) {
    activeLenis.scrollTo(0, immediate ? { immediate: true, force: true } : undefined);
    return;
  }
  window.scrollTo({ top: 0, behavior: immediate ? "instant" : "smooth" });
}
