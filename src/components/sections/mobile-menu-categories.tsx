"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ThemeLink as Link } from "@/components/site-theme";
import { ArrowRight } from "lucide-react";

type Category = { id: string; name: string };

/** Phone category links that stay under the header while the pies are on screen. */
export function MobileMenuCategories({ categories, regionRef, preorder }: { categories: Category[]; regionRef: RefObject<HTMLDivElement | null>; preorder: boolean }) {
  const [currentCategory, setCurrentCategory] = useState("");
  const barRef = useRef<HTMLDivElement>(null);
  const categoryKey = JSON.stringify(categories);

  useEffect(() => {
    const region = regionRef.current;
    const page = region?.closest<HTMLElement>(".menu-catalog-page");
    const header = document.querySelector<HTMLElement>(".brand-header");
    const bar = barRef.current;
    if (!region || !page || !bar) return;
    const media = window.matchMedia("(max-width: 767px)");
    const entries = JSON.parse(categoryKey) as Category[];
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!media.matches) return;
      const headerHeight = header?.getBoundingClientRect().height ?? 0;
      const edge = headerHeight + bar.getBoundingClientRect().height + 12;
      page.style.setProperty("--mobile-header-height", `${headerHeight}px`);
      page.style.setProperty("--mobile-menu-offset", `${edge}px`);
      let current = entries[0]?.id ?? "";
      for (const entry of entries) {
        const section = document.getElementById(`menu-${entry.id}`);
        if (section && section.getBoundingClientRect().top <= edge + 1) current = entry.id;
      }
      setCurrentCategory(current);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(region);
    observer.observe(bar);
    if (header) observer.observe(header);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    media.addEventListener("change", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      media.removeEventListener("change", schedule);
      page.style.removeProperty("--mobile-header-height");
      page.style.removeProperty("--mobile-menu-offset");
    };
  }, [categoryKey, regionRef]);

  useEffect(() => {
    const bar = barRef.current;
    const chip = bar?.querySelector<HTMLElement>("[aria-current]");
    if (!bar || !chip) return;
    const barRect = bar.getBoundingClientRect();
    const chipRect = chip.getBoundingClientRect();
    if (chipRect.left < barRect.left + 16) bar.scrollLeft += chipRect.left - barRect.left - 16;
    else if (chipRect.right > barRect.right - 16) bar.scrollLeft += chipRect.right - barRect.right + 16;
  }, [currentCategory]);

  return <div ref={barRef} className="mobile-category-bar">
    {categories.length > 0 && <nav aria-label="Menu categories">{categories.map(category => <a key={category.id} href={`#menu-${category.id}`} aria-current={currentCategory === category.id ? "location" : undefined} onClick={event => {
      event.preventDefault();
      const target = document.getElementById(`menu-${category.id}`);
      if (!target) return;
      const url = new URL(window.location.href);
      url.hash = `menu-${category.id}`;
      if (url.href !== window.location.href) window.history.pushState(null, "", url);
      target.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }}>{category.name}</a>)}</nav>}
    <Link className="mobile-category-switch" href={preorder ? "/menu" : "/menu?view=preorders"} scroll={false}>
      {preorder ? "4-inch pies" : "Pre-orders"} <ArrowRight size={14} aria-hidden />
    </Link>
  </div>;
}
