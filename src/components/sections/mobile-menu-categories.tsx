"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ThemeLink as Link } from "@/components/site-theme";
import { ArrowRight } from "lucide-react";

type Category = { id: string; name: string };
type Box = { left: number; right: number; height: number };
const gutter = 6;

function windUp(box: Box, direction: number, progress: number): Box {
  const shift = -direction * 4 * progress;
  return {
    left: box.left + shift + progress,
    right: box.right + shift - progress,
    height: box.height * (1 - 0.11 * progress),
  };
}

function anticipation(distance: number, sectionHeight: number) {
  const start = Math.min(180, sectionHeight * 0.4);
  if (start <= 0) return 0;
  const t = Math.max(0, Math.min(1, (start - distance) / (start * 0.6)));
  return t * t * (3 - 2 * t);
}

// Both layers have a gutter so even the outermost chip can pull back and overshoot.
function clip(box: Box, width: number, height: number) {
  const y = gutter + (height - box.height) / 2;
  return `inset(${y}px ${gutter + width - box.right}px ${y}px ${gutter + box.left}px round 999px)`;
}

function travelFrames(from: Box, to: Box, width: number, height: number, tap: boolean, start: string, redirect: boolean) {
  const direction = Math.sign(to.left - from.left);
  const center = (from.left + from.right + to.left + to.right) / 4;
  const span = Math.max(from.right, to.right) - Math.min(from.left, to.left);
  const half = Math.min(span * 0.4, Math.max(from.right - from.left, to.right - to.left) * 0.85);
  const stretch = { left: center - half, right: center + half, height: height * 0.92 };
  const overshoot = { ...to, left: to.left + direction * 2, right: to.right + direction * 2 };
  return [
    { clipPath: start, offset: 0, easing: redirect ? "ease-out" : tap ? "ease-in-out" : "ease-in" },
    ...(tap ? [{ clipPath: clip(windUp(from, direction, 1), width, height), offset: 0.2, easing: "ease-in" }] : []),
    ...(redirect ? [] : [{ clipPath: clip(stretch, width, height), offset: tap ? 0.51 : 0.4, easing: "cubic-bezier(.2,.7,.25,1)" }]),
    { clipPath: clip(overshoot, width, height), offset: 0.81, easing: "ease-in-out" },
    { clipPath: clip(to, width, height), offset: 1 },
  ];
}

export function MobileMenuCategories({ categories, regionRef, preorder }: { categories: Category[]; regionRef: RefObject<HTMLDivElement | null>; preorder: boolean }) {
  const [currentCategory, setCurrentCategory] = useState("");
  const barRef = useRef<HTMLDivElement>(null);
  const select = useRef<(index: number) => void>(() => {});
  const categoryKey = JSON.stringify(categories);

  useEffect(() => {
    const region = regionRef.current;
    const page = region?.closest<HTMLElement>(".menu-catalog-page");
    const header = document.querySelector<HTMLElement>(".brand-header");
    const bar = barRef.current;
    const nav = bar?.querySelector("nav");
    const fill = nav?.querySelector<HTMLElement>(".mobile-category-pill");
    const labels = nav?.querySelector<HTMLElement>(".mobile-category-labels");
    const backing = fill?.parentElement;
    if (!region || !page || !bar || !nav || !fill || !labels || !backing) return;

    const entries: Category[] = JSON.parse(categoryKey);
    const chips = Array.from(nav.querySelectorAll("a"));
    const mobile = window.matchMedia("(max-width: 767px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const forced = window.matchMedia("(forced-colors: active)");
    const supported = CSS.supports("clip-path", "inset(0 round 999px)") && typeof fill.animate === "function";
    let boxes: Box[] = [];
    let sections: { top: number; height: number }[] = [];
    let width = 0, height = 0, edge = 0, maxY = 0;
    let active = -1, locked = -1, aim = 0, anchor = 0;
    let frame = 0, timer = 0;
    let animations: Animation[] = [];
    let lastClip = "";
    let dirty = true;
    let viewportWidth = window.innerWidth;

    // A collapsing phone toolbar changes height without moving the chip targets.
    function resize() {
      if (window.innerWidth !== viewportWidth) {
        viewportWidth = window.innerWidth;
        invalidate();
      } else {
        maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        schedule();
      }
    }

    function cancelTravel() {
      animations.forEach(animation => animation.cancel());
      animations = [];
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function invalidate() {
      dirty = true;
      schedule();
    }

    const measure = () => {
      // The header tucks its top edge out of view once it sticks.
      const headerHeight = header ? header.getBoundingClientRect().height + (parseFloat(getComputedStyle(header).top) || 0) : 0;
      edge = headerHeight + bar.offsetHeight + 12;
      const bounds = nav.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      boxes = chips.map(chip => {
        const rect = chip.getBoundingClientRect();
        return { left: rect.left - bounds.left, right: rect.right - bounds.left, height: rect.height };
      });
      sections = entries.map(entry => {
        const rect = document.getElementById("menu-" + entry.id)?.getBoundingClientRect();
        return rect ? { top: rect.top + window.scrollY, height: rect.height } : { top: Infinity, height: 0 };
      });
      maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      page.style.setProperty("--mobile-header-height", headerHeight + "px");
      page.style.setProperty("--mobile-menu-offset", edge + "px");
      nav.toggleAttribute("data-animated", supported && !forced.matches);
      dirty = false;
    };

    const paint = (shape: string) => {
      if (lastClip === shape) return;
      fill.style.clipPath = labels.style.clipPath = lastClip = shape;
    };

    const move = (index: number, instant: boolean) => {
      const from = boxes[active], to = boxes[index];
      const redirect = animations.length > 0;
      const tap = locked === index && !redirect && !aim;
      const start = redirect ? getComputedStyle(fill).clipPath : lastClip;
      const blur = redirect ? getComputedStyle(backing).filter : "none";
      cancelTravel();
      paint(clip(to, width, height));
      if (from && index !== active && !instant && start) {
        const frames = travelFrames(from, to, width, height, tap, start, redirect);
        const duration = redirect ? 260 : tap ? 460 : 360;
        // Only soften the backing. Both copies of the text remain sharp.
        animations = [fill.animate(frames, duration), labels.animate(frames, duration), backing.animate([
          { filter: blur === "none" ? "blur(0px)" : blur },
          { filter: "blur(1.5px)", offset: tap ? 0.51 : 0.4 },
          { filter: "blur(0px)", offset: 0.81 },
          { filter: "blur(0px)" },
        ], duration)];
        const current = animations[0];
        current.onfinish = () => {
          if (animations[0] !== current) return;
          animations = [];
          schedule();
        };
      }
      active = index;
      setCurrentCategory(entries[index].id);
      const left = to.left - bar.scrollLeft;
      const right = to.right - bar.scrollLeft - (bar.clientWidth - 32);
      if (left < 0 || right > 0) bar.scrollBy({ left: left < 0 ? left : right, behavior: instant ? "instant" : "smooth" });
    };

    function update() {
      frame = 0;
      if (!mobile.matches) return;
      const resized = dirty;
      if (dirty) measure();
      const y = Math.max(0, Math.min(maxY, window.scrollY));
      const instant = resized || reduced.matches || forced.matches || !supported;
      let index = 0;
      sections.forEach((section, i) => { if (section.top <= y + edge + 1) index = i; });
      if (locked >= 0) index = locked;
      if (index !== active || resized) {
        move(index, instant);
        anchor = y;
        aim = 0;
        return;
      }
      if (locked >= 0 || instant) {
        anchor = y;
        return;
      }

      const distance = (dir: number) => Math.abs((sections[index + (dir > 0 ? 1 : 0)]?.top ?? Infinity) - y - edge);
      const amount = (dir: number) => index + dir < 0 || index + dir >= boxes.length
        ? 0 : anticipation(distance(dir), sections[index].height);
      if (aim && !amount(aim)) aim = 0;
      if (Math.abs(y - anchor) >= 6) {
        const direction = Math.sign(y - anchor);
        if (!aim && amount(direction)) aim = direction;
        anchor = y;
      }
      if (!animations.length) paint(clip(aim ? windUp(boxes[index], aim, amount(aim)) : boxes[index], width, height));
    }

    function release() {
      if (locked < 0) return;
      window.clearTimeout(timer);
      locked = -1;
      anchor = window.scrollY;
      schedule();
    }
    function scroll() {
      if (locked >= 0) {
        window.clearTimeout(timer);
        timer = window.setTimeout(release, 140);
      }
      schedule();
    }
    function key(event: KeyboardEvent) {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) release();
    }
    select.current = index => {
      locked = index;
      if (index === active && !animations.length) {
        aim = 0;
        paint(clip(boxes[index], width, height));
      }
      scroll();
    };
    const observer = new ResizeObserver(invalidate);
    [region, page, bar, nav, ...chips].forEach(node => observer.observe(node));
    if (header) observer.observe(header);
    const changes = new MutationObserver(invalidate);
    changes.observe(region, { childList: true, subtree: true });
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    window.addEventListener("scroll", scroll, options);
    document.addEventListener("scrollend", release, options);
    window.addEventListener("touchmove", release, options);
    window.addEventListener("wheel", release, options);
    window.addEventListener("keydown", key, options);
    window.addEventListener("resize", resize, options);
    for (const query of [mobile, reduced, forced]) query.addEventListener("change", invalidate, options);
    schedule();
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      cancelTravel();
      observer.disconnect();
      changes.disconnect();
      select.current = () => {};
      page.style.removeProperty("--mobile-header-height");
      page.style.removeProperty("--mobile-menu-offset");
    };
  }, [categoryKey, regionRef]);

  return <div ref={barRef} className="mobile-category-bar">
    {categories.length > 0 && <nav aria-label="Menu categories" style={{ "--pill-gutter": gutter + "px" } as React.CSSProperties}>
      {categories.map((category, index) => <a key={category.id} href={`#menu-${category.id}`} aria-current={currentCategory === category.id ? "location" : undefined} onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const target = document.getElementById("menu-" + category.id);
        if (!target) return;
        event.preventDefault();
        select.current(index);
        const url = new URL(window.location.href);
        url.hash = target.id;
        if (url.href !== window.location.href) window.history.pushState(null, "", url);
        target.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
        // Moving down hides the header, so the section can stop right below the chips.
        const bar = barRef.current;
        const below = target.getBoundingClientRect().top > window.innerHeight / 2;
        target.style.scrollMarginTop = bar && below ? `${bar.offsetHeight + 12}px` : "";
        target.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }}>{category.name}</a>)}
      <span className="mobile-category-backing" aria-hidden="true"><span className="mobile-category-pill" /></span>
      <span className="mobile-category-labels" aria-hidden="true">
        {categories.map(category => <span key={category.id}>{category.name}</span>)}
      </span>
    </nav>}
    <Link className="mobile-category-switch" href={preorder ? "/menu" : "/menu?view=preorders"} scroll={false}>
      {preorder ? "4-inch pies" : "Pre-orders"} <ArrowRight size={14} aria-hidden />
    </Link>
  </div>;
}
