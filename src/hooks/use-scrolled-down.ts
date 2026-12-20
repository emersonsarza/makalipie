"use client";

import { useEffect, useState } from "react";

const topZone = 80;
const downAfter = 24;
const upAfter = 12;

/** True while the visitor is moving down the page; false near the top and once they head back up. */
export function useScrolledDown() {
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    let frame = 0;
    const position = () => Math.min(Math.max(0, window.scrollY), Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
    let previous = position();
    let turn = previous;
    let down = true;
    const update = () => {
      frame = 0;
      const current = position();
      if (current !== previous && current > previous !== down) {
        down = current > previous;
        turn = previous;
      }
      previous = current;
      if (current <= topZone) setScrolledDown(false);
      else if (down && current - turn > downAfter) setScrolledDown(true);
      else if (!down && turn - current > upAfter) setScrolledDown(false);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
    };
  }, []);

  return scrolledDown;
}
