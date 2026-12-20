import { useEffect } from "react";

/** Keeps fixed bottom controls above in-app browser toolbars by publishing --in-app-bottom. */
export function useBottomLift() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const inApp = /Instagram|FBAN|FBAV|FB_IAB/i.test(navigator.userAgent);
    const lift = () => {
      // Pinch zoom also shrinks the visual viewport, but nothing is covering the page then.
      const zoomed = viewport ? viewport.scale > 1.01 : false;
      const occluded = viewport && !zoomed ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      document.documentElement.style.setProperty("--in-app-bottom", `${inApp ? Math.max(occluded, 56) : occluded}px`);
      document.documentElement.classList.toggle("in-app-browser", inApp);
    };
    lift();
    viewport?.addEventListener("resize", lift);
    viewport?.addEventListener("scroll", lift);
    return () => {
      viewport?.removeEventListener("resize", lift);
      viewport?.removeEventListener("scroll", lift);
    };
  }, []);
}
