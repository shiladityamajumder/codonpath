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

test("goes straight to the page when the meaning is clear", async () => {
  apiReturns(200, {
    query: "rs334",
    interpretations: [{ kind: "rsid", identifier: "rs334" }],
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
  });
  await searchFor("P2RY12");

  expect(await screen.findByRole("link", { name: "Gene P2RY12" })).toHaveAttribute(
    "href",
    "/gene/P2RY12",
  );
  expect(screen.getByRole("link", { name: "Protein P2RY12" })).toBeVisible();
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
