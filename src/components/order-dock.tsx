"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { savedCartCount } from "@/components/checkout/state";
import { ThemeLink as Link } from "@/components/site-theme";
import { CEBU_BRANCH_ID } from "@/lib/branches/schema";
import { useBottomLift } from "@/hooks/use-bottom-lift";

const topZone = 80;
const shrinkAfter = 24;
const expandAfter = 12;

function subscribeToCart(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener("pageshow", notify);
  window.addEventListener("focus", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("pageshow", notify);
    window.removeEventListener("focus", notify);
  };
}

/** The persistent phone ordering action. It shrinks on the way down the page and returns on the way up. */
export function OrderDock() {
  const [compact, setCompact] = useState(false);
  const count = useSyncExternalStore(subscribeToCart, () => savedCartCount(CEBU_BRANCH_ID), () => 0);
  useBottomLift();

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
      if (current <= topZone) setCompact(false);
      else if (down && current - turn > shrinkAfter) setCompact(true);
      else if (!down && turn - current > expandAfter) setCompact(false);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
    };
  }, []);

  return <div className="order-dock" data-compact={compact} data-cart={count > 0}>
    <Link href="/order" className="brand-button order-dock-button">
      <span>{count ? `View order · ${count} ${count === 1 ? "item" : "items"}` : "Order now"}</span>
      <ArrowRight size={18} aria-hidden />
    </Link>
  </div>;
}
