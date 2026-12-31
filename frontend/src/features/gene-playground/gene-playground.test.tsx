import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { GenePlayground } from "./gene-playground";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const wait = () => act(() => vi.advanceTimersByTime(2_800));

it("plays the examples once and ends where it began", () => {
  render(<GenePlayground />);
  expect(screen.getByText("Glutamate becomes valine")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Play examples" }));
  wait();
  expect(screen.getByText("Codon 3 of 148")).toBeVisible();
  expect(screen.getByText(/The protein stays the same/)).toBeVisible();
  wait();
  expect(screen.getByText(/would end after 39 of 147/)).toBeVisible();
  wait();
  expect(screen.getByText("Glutamate becomes valine")).toBeVisible();
  expect(screen.getByRole("button", { name: "Play examples" })).toBeVisible();
});

it("stops as soon as the visitor picks something", () => {
  render(<GenePlayground />);
  fireEvent.click(screen.getByRole("button", { name: "Play examples" }));
  fireEvent.click(screen.getByRole("button", { name: /^Codon 10,/ }));
  wait();
  wait();
  expect(screen.getByText("Codon 10 of 148")).toBeVisible();
});
