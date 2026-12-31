"use client";

import { useEffect, useRef, type HTMLAttributes, type RefObject } from "react";

type Props = HTMLAttributes<HTMLElement> & {
  as?: "div" | "ul" | "dl";
  /** The children appear one after another, not all together. */
  each?: boolean;
};

const STAGGER = 70;
const MOST_STAGGERED = 7;

/**
 * Lets its content rise into place when the visitor reaches it. Drawings inside start again then,
 * so nobody misses them. Only content below the screen is ever hidden, and only once this runs:
 * without JavaScript, on paper and with reduced motion, everything is simply there.
 */
export function Reveal({ as = "div", each = false, children, ...rest }: Props) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!canAnimate() || !root.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const arrived = entries.filter(({ isIntersecting }) => isIntersecting);
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          const element = target as HTMLElement;
          if (!isIntersecting) {
            if (boundingClientRect.top >= window.innerHeight) element.dataset.reveal = "waiting";
            continue;
          }
          observer.unobserve(element);
          if (element.dataset.reveal === "waiting") {
            show(element, arrived.findIndex((entry) => entry.target === target) * STAGGER);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const parts = each ? [...root.current.children] : [root.current];
    for (const part of parts) {
      if ((part as HTMLElement).dataset.reveal !== "shown") observer.observe(part);
    }
    return () => observer.disconnect();
  }, [each]);

  const Tag = as as "div";
  return (
    <Tag ref={root as RefObject<HTMLDivElement>} {...rest}>
      {children}
    </Tag>
  );
}

function show(element: HTMLElement, delay: number) {
  element.style.setProperty("--delay", `${Math.min(delay, MOST_STAGGERED * STAGGER)}ms`);
  element.dataset.reveal = "shown";
  for (const animation of element.getAnimations({ subtree: true })) animation.currentTime = 0;
}

/** Whether the visitor's browser can show motion, and the visitor wants it. */
export function canAnimate(): boolean {
  return (
    "IntersectionObserver" in window &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
