import { useEffect, useRef, useState, type RefObject } from "react";

/** Whether the visitor's browser can show motion, and the visitor wants it. */
export function canAnimate(): boolean {
  return (
    "IntersectionObserver" in window &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type Options = {
  /** Milliseconds from one step to the next. */
  time: number;
  /** Shows the next step. Returns false when it was the last one. */
  advance: () => boolean;
};

/**
 * Plays something step by step. It starts by itself, once, when it comes into view, unless the
 * visitor was faster or prefers less motion.
 */
export function usePlayer(frame: RefObject<HTMLElement | null>, { time, advance }: Options) {
  const isTouched = useRef(false);
  const latest = useRef(advance);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    latest.current = advance;
  });

  useEffect(() => {
    if (!frame.current || !canAnimate()) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        if (!isTouched.current) play();
      },
      { threshold: 0.4 },
    );
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [frame]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      if (!latest.current()) setIsPlaying(false);
    }, time);
    return () => clearInterval(timer);
  }, [isPlaying, time]);

  function play() {
    isTouched.current = true;
    setIsPlaying(true);
  }
  function stop() {
    isTouched.current = true;
    setIsPlaying(false);
  }
  return { isPlaying, play, stop };
}
