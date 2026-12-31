import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { Reveal } from "./reveal";

type Seen = { target: Element; isIntersecting: boolean; top: number };
let report: (seen: Seen[]) => void;
let prefersReducedMotion = false;

beforeEach(() => {
  prefersReducedMotion = false;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: unknown[]) => void) {
        report = (seen) =>
          act(() =>
            callback(seen.map((entry) => ({ ...entry, boundingClientRect: { top: entry.top } }))),
          );
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal("matchMedia", () => ({ matches: prefersReducedMotion }));
  Element.prototype.getAnimations = () => [];
});
afterEach(() => vi.unstubAllGlobals());

const BELOW = window.innerHeight + 200;

function renderList() {
  render(
    <Reveal as="ul" each>
      <li>one</li>
      <li>two</li>
    </Reveal>,
  );
  return screen.getAllByRole("listitem");
}

it("hides what is below the screen, and shows it one after another when it is reached", () => {
  const items = renderList();
  report(items.map((target) => ({ target, isIntersecting: false, top: BELOW })));
  expect(items.map((item) => item.dataset.reveal)).toEqual(["waiting", "waiting"]);

  report(items.map((target) => ({ target, isIntersecting: true, top: 400 })));
  expect(items.map((item) => item.dataset.reveal)).toEqual(["shown", "shown"]);
  expect(items.map((item) => item.style.getPropertyValue("--delay"))).toEqual(["0ms", "70ms"]);
});

it("never touches what is already on the screen or above it", () => {
  const items = renderList();
  report([
    { target: items[0], isIntersecting: true, top: 100 },
    { target: items[1], isIntersecting: false, top: -300 },
  ]);
  expect(items.map((item) => item.dataset.reveal)).toEqual([undefined, undefined]);
});

it("does nothing for people who prefer reduced motion", () => {
  prefersReducedMotion = true;
  report = vi.fn();
  renderList();
  expect(vi.isMockFunction(report)).toBe(true);
});
