import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { SearchBox } from "./search-box";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function apiReturns(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(body, { status })),
  );
}

async function searchFor(text: string) {
  render(<SearchBox />);
  await userEvent.type(screen.getByLabelText(/search a gene/i), `${text}{Enter}`);
}

beforeEach(() => push.mockClear());

function suggestion(kind: string, identifier: string, title = identifier, extra = {}) {
  return { kind, identifier, title, context: null, note: null, ...extra };
}

test("goes straight to the page when the meaning is clear", async () => {
  apiReturns(200, {
    query: "rs334",
    interpretations: [{ kind: "rsid", identifier: "rs334" }],
    suggestions: [
      suggestion("variant", "11-5227002-T-A", "HBB p.Glu7Val"),
      suggestion("variant", "11-5227002-T-G", "HBB p.Glu7Ala"),
    ],
    message: null,
  });
  await searchFor("rs334");

  expect(push).toHaveBeenCalledWith("/variant/rs334");
});

test("lets the user choose when the text has two meanings", async () => {
  apiReturns(200, {
    query: "P2RY12",
    interpretations: [
      { kind: "protein", identifier: "P2RY12" },
      { kind: "gene", identifier: "P2RY12" },
    ],
    suggestions: [suggestion("protein", "P2RY12"), suggestion("gene", "P2RY12")],
    message: null,
  });
  await searchFor("P2RY12");

  expect(await screen.findByRole("link", { name: "Gene P2RY12" })).toHaveAttribute(
    "href",
    "/gene/P2RY12",
  );
  expect(screen.getByRole("link", { name: "Protein P2RY12" })).toBeVisible();
  expect(push).not.toHaveBeenCalled();
});

test("opens the only variant behind a protein change", async () => {
  apiReturns(200, {
    query: "HBB E6V",
    interpretations: [{ kind: "protein_change", identifier: "HBB p.Glu7Val" }],
    suggestions: [suggestion("variant", "11-5227002-T-A", "HBB p.Glu7Val")],
    message: null,
  });
  await searchFor("HBB E6V");

  expect(push).toHaveBeenCalledWith("/variant/11-5227002-T-A");
});

test("lists diseases, with the genes they are reported in", async () => {
  apiReturns(200, {
    query: "sickle cell",
    interpretations: [],
    suggestions: [
      suggestion("condition", "C0002895", "Sickle cell-hemoglobin SS disease", {
        context: "Variants reported in HBB",
      }),
    ],
    message: null,
  });
  await searchFor("sickle cell");

  expect(await screen.findByText("Sickle cell-hemoglobin SS disease")).toBeVisible();
  expect(screen.getByText("Variants reported in HBB")).toBeVisible();
});

test("says why nothing was found", async () => {
  const message = "Position 7 of HBB is glutamate (Glu), not alanine (Ala).";
  apiReturns(200, { query: "HBB A7V", interpretations: [], suggestions: [], message });
  await searchFor("HBB A7V");

  expect(await screen.findByText(message)).toBeVisible();
  expect(push).not.toHaveBeenCalled();
});

test("shows the server's explanation when the text is not recognised", async () => {
  apiReturns(422, { detail: "Try a gene (HBB).", code: "unrecognised_search" });
  await searchFor("??");

  expect(await screen.findByText("Try a gene (HBB).")).toBeVisible();
  expect(screen.getByRole("button", { name: "Search" })).toBeEnabled();
});

test("explains when the server cannot be reached", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  await searchFor("HBB");

  expect(await screen.findByText(/could not reach the server/i)).toBeVisible();
});

test("does nothing for empty text", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await searchFor("   ");

  expect(fetch).not.toHaveBeenCalled();
});

test("suggests while typing, and opens a disease with the keyboard", async () => {
  apiReturns(200, {
    query: "sickle",
    interpretations: [],
    suggestions: [suggestion("condition", "C0002895", "Sickle cell-hemoglobin SS disease")],
    message: "Nothing is called “sickle”.",
  });
  render(<SearchBox />);
  await userEvent.type(screen.getByLabelText(/search a gene/i), "sickle");

  const link = await screen.findByRole("link", { name: /Condition Sickle cell/ });
  expect(link).toHaveAttribute("href", "/condition/C0002895");
  expect(screen.queryByText(/Nothing is called/)).toBeNull();

  await userEvent.keyboard("{ArrowDown}");
  expect(link).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  expect(screen.getByLabelText(/search a gene/i)).toHaveFocus();
  expect(screen.queryByRole("link")).toBeNull();
});

test("opens the variant behind a DNA name", async () => {
  apiReturns(200, {
    query: "HBB c.20A>T",
    interpretations: [{ kind: "dna_change", identifier: "HBB c.20A>T" }],
    suggestions: [suggestion("variant", "11-5227002-T-A", "HBB c.20A>T")],
    message: null,
  });
  await searchFor("HBB c.20A>T");

  expect(push).toHaveBeenCalledWith("/variant/11-5227002-T-A");
});
