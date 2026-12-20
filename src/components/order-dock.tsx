"use client";

import { useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { savedCartCount } from "@/components/checkout/state";
import { ThemeLink as Link } from "@/components/site-theme";
import { CEBU_BRANCH_ID } from "@/lib/branches/schema";
import { useBottomLift } from "@/hooks/use-bottom-lift";
import { useScrolledDown } from "@/hooks/use-scrolled-down";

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

export function useOrderAction() {
  const count = useSyncExternalStore(subscribeToCart, () => savedCartCount(CEBU_BRANCH_ID), () => 0);
  const label = count ? `View order · ${count} ${count === 1 ? "item" : "items"}` : "Order now";
  return { count, label };
}

/** The persistent phone ordering action. It shrinks on the way down the page and returns on the way up. */
export function OrderDock() {
  const compact = useScrolledDown();
  const { count, label } = useOrderAction();
  useBottomLift();

  return <div className="order-dock" data-compact={compact} data-cart={count > 0}>
    <Link href="/order" className="brand-button order-dock-button">
      <span>{label}</span>
      <ArrowRight size={18} aria-hidden />
    </Link>
  </div>;
}
