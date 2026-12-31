import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import { HBB_CODING_SEQUENCE } from "@/features/gene-playground/hbb";
import { splitCodons, translate } from "@/lib/science/genetic-code";
import { Quiz } from "../quiz";
import { IN_RODS, SPREAD } from "./cell-shapes";
import { QUESTIONS } from "./content";
import { GeneLetters } from "./gene-letters";
import { Sickling } from "./sickling";

test("the letters are HBB with only the sickle cell change", () => {
  const { container } = render(<GeneLetters />);
  const shown = container.querySelector("p")!.textContent;
  const changed = [...shown].flatMap((letter, index) =>
    letter === HBB_CODING_SEQUENCE[index] ? [] : [index + 1],
  );
  expect(shown).toHaveLength(HBB_CODING_SEQUENCE.length);
  expect(changed).toEqual([20]);
  expect(translate(splitCodons(HBB_CODING_SEQUENCE)[6])).toBe("E");
  expect(translate(splitCodons(shown)[6])).toBe("V");
});

test("the cell bends only with sickle hemoglobin and little oxygen", async () => {
  const user = userEvent.setup();
  render(<Sickling />);
  const press = (name: string) => user.click(screen.getByRole("button", { name }));
  const cell = () => screen.getByRole("img").getAttribute("aria-label");

  expect(cell()).toMatch(/round/);
  await press("Little");
  expect(cell()).toMatch(/sickle/);
  expect(screen.getByText(/stick together/)).toBeVisible();
  await press("Usual");
  expect(cell()).toMatch(/round/);
  await press("Sickle");
  await press("Plenty");
  expect(cell()).toMatch(/round/);
});

test("every hemoglobin has a place of its own in both shapes", () => {
  for (const places of [IN_RODS, SPREAD]) {
    const gaps = places.flatMap(([x, y], index) =>
      places.slice(index + 1).map(([x2, y2]) => Math.hypot(x - x2, y - y2)),
    );
    expect(Math.min(...gaps)).toBeGreaterThan(11);
  }
  expect(SPREAD).toHaveLength(IN_RODS.length);
});

test("each question has one right answer and explains every answer", async () => {
  const user = userEvent.setup();
  render(<Quiz questions={QUESTIONS} />);
  for (const { answers } of QUESTIONS) {
    expect(answers.filter(({ isRight }) => isRight)).toHaveLength(1);
    for (const { text, reply, isRight } of answers) {
      await user.click(screen.getByRole("button", { name: text }));
      const shown = screen.getByText(reply).parentElement;
      expect(shown).toHaveTextContent(isRight ? "Right." : "Not quite.");
    }
  }
});
