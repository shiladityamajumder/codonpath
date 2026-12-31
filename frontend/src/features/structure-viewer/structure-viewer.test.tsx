import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StructureViewer } from "./structure-viewer";

const { createScene, scene } = vi.hoisted(() => {
  const scene = {
    aminoAcids: new Map([
      [6, { position: 6, short: "Pro", confidence: 80 }],
      [7, { position: 7, short: "Glu", confidence: 97 }],
    ]),
    mark: vi.fn(() => Promise.resolve()),
    show: vi.fn(),
    turn: vi.fn(),
    zoom: vi.fn(),
    spin: vi.fn(),
    dispose: vi.fn(),
  };
  return { scene, createScene: vi.fn() };
});
// Mol* needs a graphics card, so these tests check everything around it.
vi.mock("./scene", () => ({ createScene, NoGraphicsError: class extends Error {} }));

let comeNear: () => void;

beforeEach(() => {
  vi.clearAllMocks();
  createScene.mockResolvedValue(scene);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
        comeNear = () => act(() => notify([{ isIntersecting: true }]));
      }
      observe() {}
      disconnect() {}
    },
  );
});

const viewer = (expected: string) => (
  <StructureViewer modelUrl="/model" label="HBB in 3D." mark={{ from: 7, to: 7, expected }} />
);

describe("StructureViewer", () => {
  it("downloads nothing until the visitor gets near", async () => {
    render(viewer("Glu"));
    expect(createScene).not.toHaveBeenCalled();
    comeNear();
    expect(await screen.findByText("Glu 7")).toBeVisible();
    expect(scene.mark).toHaveBeenCalledWith({ from: 7, to: 7 });
    expect(scene.show).toHaveBeenCalledWith("whole");
  });

  it("marks nothing when the shape has another amino acid at that place", async () => {
    render(viewer("Val"));
    comeNear();
    expect(await screen.findByText(/a different amino acid at that place/)).toBeVisible();
    expect(scene.mark).toHaveBeenCalledWith(null);
    expect(screen.queryByRole("button", { name: "Close up" })).toBeNull();
  });

  it("can try again after a failed download", async () => {
    createScene.mockRejectedValueOnce(new Error("offline"));
    render(viewer("Glu"));
    comeNear();
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Glu 7")).toBeVisible();
  });

  it("turns with the arrow keys and cleans up when the visitor leaves", async () => {
    const { unmount } = render(viewer("Glu"));
    comeNear();
    await screen.findByText("Glu 7");
    screen.getByRole("group").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(scene.turn).toHaveBeenCalledWith(15, 0);
    unmount();
    expect(scene.dispose).toHaveBeenCalledOnce();
  });
});
