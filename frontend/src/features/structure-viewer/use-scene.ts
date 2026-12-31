import { useEffect, useEffectEvent, useRef, useState } from "react";

export type Status = "waiting" | "asking" | "loading" | "ready" | "no-graphics" | "failed";

/** What the buttons and keys below a drawing need from it. */
export type Movable = {
  turn: (right: number, down: number) => void;
  zoom: (factor: number) => void;
  spin: (on: boolean) => void;
  dispose: () => void;
};

/**
 * Makes a 3D drawing inside `frame` when the visitor gets near it. Nothing is downloaded before.
 * A new `url` replaces the drawing. If there is more to do before visitors may see it, `isFinished`
 * is false, and the caller sets the status to "ready".
 */
export function useScene<S extends Movable>(
  url: string,
  create: (element: HTMLElement, animate: boolean) => Promise<S>,
  { isFinished }: { isFinished: boolean },
) {
  const frame = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>("waiting");
  const [scene, setScene] = useState<S | null>(null);
  const createLatest = useEffectEvent(create);

  useEffect(() => {
    if (status !== "waiting") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setStatus(savesData() ? "asking" : "loading");
      },
      { rootMargin: "400px" },
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, [status]);

  const isWanted = status === "loading" || status === "ready";
  useEffect(() => {
    if (!isWanted) return;
    let isGone = false;
    let created: S | undefined;
    // Mol* gets an element of its own, because it keeps what it was given.
    const element = document.createElement("div");
    element.className = "absolute inset-0";
    frame.current!.append(element);
    const animate = !matchMedia("(prefers-reduced-motion: reduce)").matches;

    createLatest(element, animate).then(
      (made) => {
        created = made;
        if (isGone) return made.dispose();
        setScene(made);
        if (isFinished) setStatus("ready");
      },
      (error: unknown) => {
        if (isGone) return;
        const hasNoGraphics = error instanceof Error && error.name === "NoGraphicsError";
        setStatus(hasNoGraphics ? "no-graphics" : "failed");
      },
    );

    return () => {
      isGone = true;
      created?.dispose();
      element.remove();
      setScene(null);
    };
  }, [isWanted, url, isFinished]);

  return { frame, status, setStatus, scene };
}

function savesData(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}
