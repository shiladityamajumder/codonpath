/** Draws letters as beads and the lines between them, with the near ones in front of the far ones. */

/** `near` goes from -1, behind, to 1, on the visitor's side. */
export type Point = { x: number; y: number; near: number };
export type Look = "usual" | "changed" | "partner" | "new";

type Colours = {
  background: string;
  near: string;
  nearText: string;
  far: string;
  farText: string;
  rung: string;
  crimson: string;
  fresh: string;
};

export function createPainter(element: HTMLCanvasElement, onNight: boolean) {
  const context = element.getContext("2d");
  if (!context) return null;
  const style = getComputedStyle(element);
  const color = (name: string) => style.getPropertyValue(`--color-${name}`);
  const colours: Colours = onNight
    ? {
        background: color("night"),
        near: color("on-night"),
        nearText: color("night"),
        far: "#4a4a48",
        farText: "#8b8b87",
        rung: "#6b6b67",
        crimson: color("crimson"),
        fresh: color("teal-light"),
      }
    : {
        background: color("paper"),
        near: color("ink"),
        nearText: "#fff",
        far: "#c9c9c4",
        farText: "#8c8c88",
        rung: "#8c8c88",
        crimson: color("crimson"),
        fresh: color("teal"),
      };
  let bead = 12;
  let parts: { near: number; draw: () => void }[] = [];

  const sizeOf = ({ near }: Point, scale: number) => bead * (0.82 + near * 0.18) * scale;

  /** From the edge of one bead to the edge of the next, so that no line crosses a letter. */
  function line(from: Point, to: Point, stroke: string, thickness: number, opacity: number) {
    const [across, down] = [to.x - from.x, to.y - from.y];
    const length = Math.hypot(across, down);
    const [start, end] = [sizeOf(from, 1) / length, 1 - sizeOf(to, 1) / length];
    if (start >= end) return;
    context!.globalAlpha = opacity;
    context!.strokeStyle = stroke;
    context!.lineWidth = thickness;
    context!.beginPath();
    context!.moveTo(from.x + across * start, from.y + down * start);
    context!.lineTo(from.x + across * end, from.y + down * end);
    context!.stroke();
    context!.globalAlpha = 1;
  }

  function drawBead(point: Point, text: string, look: Look, scale: number) {
    const size = sizeOf(point, scale);
    if (size < 1) return;
    const { x, y, near } = point;
    const isNear = near > 0;
    const { crimson, fresh } = colours;
    const [fill, outline, ink] = {
      changed: [crimson, crimson, "#fff"],
      partner: [colours.background, crimson, crimson],
      new: isNear ? [fresh, fresh, colours.nearText] : [colours.background, fresh, fresh],
      usual: isNear
        ? [colours.near, colours.near, colours.nearText]
        : [colours.background, colours.far, colours.farText],
    }[look];
    context!.beginPath();
    context!.arc(x, y, size, 0, 2 * Math.PI);
    context!.fillStyle = fill;
    context!.fill();
    context!.lineWidth = 1.5;
    context!.strokeStyle = outline;
    context!.stroke();
    context!.fillStyle = ink;
    context!.font = `500 ${(size * 1.15).toFixed(1)}px ${style.fontFamily}`;
    context!.fillText(text, x, y + size * 0.06);
  }

  return {
    /** Empties the canvas and fits it to its place on the page. */
    begin(beadSize: number) {
      const { clientWidth: width, clientHeight: height } = element;
      const density = Math.min(window.devicePixelRatio, 2);
      const [wide, high] = [Math.round(width * density), Math.round(height * density)];
      if (element.width !== wide || element.height !== high) {
        element.width = wide;
        element.height = high;
      }
      context.setTransform(density, 0, 0, density, 0, 0);
      context.clearRect(0, 0, width, height);
      context.textAlign = "center";
      context.textBaseline = "middle";
      bead = beadSize;
      parts = [];
    },
    /** A piece of a strand, between two letters that follow each other. */
    strand(from: Point, to: Point, look: Look = "usual", opacity = 1) {
      const near = (from.near + to.near) / 2;
      const stroke = look === "new" ? colours.fresh : near > 0 ? colours.near : colours.far;
      parts.push({ near: near - 0.2, draw: () => line(from, to, stroke, 2, opacity) });
    },
    /** The bond between the two letters of a pair. */
    bond(from: Point, to: Point, look: Look = "usual", opacity = 1) {
      const near = (from.near + to.near) / 2;
      const stroke = look === "changed" ? colours.crimson : near > 0 ? colours.rung : colours.far;
      parts.push({ near: near - 0.3, draw: () => line(from, to, stroke, 1.5, opacity) });
    },
    letter(point: Point, text: string, look: Look = "usual", scale = 1) {
      parts.push({ near: point.near, draw: () => drawBead(point, text, look, scale) });
    },
    finish() {
      for (const part of parts.sort((a, b) => a.near - b.near)) part.draw();
    },
  };
}

/** Calls `paint` for each frame while the canvas is on the screen, for as long as it returns true. */
export function animateCanvas(element: HTMLElement, paint: (now: number) => boolean) {
  let frame = 0;
  let isVisible = false;

  function request() {
    if (!isVisible || frame !== 0) return;
    frame = requestAnimationFrame((now) => {
      frame = 0;
      if (paint(now)) request();
    });
  }
  const visibility = new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
    request();
  });
  const size = new ResizeObserver(request);
  visibility.observe(element);
  size.observe(element);
  // The letters are drawn with the page's own font, which may still be loading.
  void document.fonts.ready.then(request);

  return {
    request,
    stop() {
      cancelAnimationFrame(frame);
      isVisible = false;
      visibility.disconnect();
      size.disconnect();
    },
  };
}
