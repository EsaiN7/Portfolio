import Lenis from "lenis";

// Guardrail: native scrolling for reduced-motion users, always.
if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // autoRaf: lenis drives its own requestAnimationFrame loop internally.
    new Lenis({ autoRaf: true });
}
