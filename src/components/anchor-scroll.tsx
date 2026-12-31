"use client";

import { useEffect } from "react";
import { ScrollSmoother } from "gsap/ScrollSmoother";

/**
 * Makes in-page anchors work together with <SmoothScroller>.
 *
 * ScrollSmoother keeps the page in a fixed wrapper and moves it by transform.
 * A native jump to "#id" scrolls that wrapper instead of the window, which
 * leaves the page offset for good: everything above the target becomes
 * unreachable. So same-page hash links are routed through the smoother when it
 * is active, and through a normal window scroll when it is not (touch).
 */
export function AnchorScroll() {
  useEffect(() => {
    const offset = () => document.querySelector("header")?.offsetHeight ?? 0;

    const undoNativeJump = () => {
      const wrapper = document.getElementById("smooth-wrapper");
      if (wrapper) wrapper.scrollTop = 0;
    };

    const go = (hash: string, animate: boolean) => {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const smooth = animate && !reduced;
      const el = hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
      if (hash.length > 1 && !el) return;
      undoNativeJump();

      const smoother = ScrollSmoother.get();
      if (smoother) {
        if (el) smoother.scrollTo(el, smooth, `top ${offset()}px`);
        else smoother.scrollTo(0, smooth);
        return;
      }
      const top = el
        ? el.getBoundingClientRect().top + window.scrollY - offset()
        : 0;
      window.scrollTo({ top, behavior: smooth ? "smooth" : "instant" });
    };

    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname)
        return;
      // Capture phase + preventDefault: next/link skips its own navigation.
      e.preventDefault();
      if (url.hash !== location.hash) {
        window.history.pushState(null, "", url.pathname + url.hash);
      }
      go(url.hash, true);
    };

    const onPopState = () =>
      requestAnimationFrame(() => go(window.location.hash, false));

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);

    // Arriving with a hash (direct link, or from /app): wait for layout.
    const arrive = window.location.hash
      ? window.setTimeout(() => go(window.location.hash, false), 250)
      : 0;

    return () => {
      window.clearTimeout(arrive);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  return null;
}
