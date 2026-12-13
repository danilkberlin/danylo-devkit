import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { Change } from "@devkit/tools-json";

import { render } from "@/test/render";

import { ChangeList, MAX_ROWS } from "./change-list";

it("limits the rows but counts all changes", () => {
  const place = { path: "$[0]", key: -1, start: 1, end: 2 };
  const change: Change = { type: "added", left: null, right: place, gap: 1 };
  const count = MAX_ROWS + 1;
  render(
    <ChangeList
      diff={{
        changes: Array.from({ length: count }, () => change),
        counts: { added: count, removed: 0, changed: 0, "type-changed": 0, moved: 0 },
      }}
      left="[]"
      right="[1]"
      selected={null}
      onSelect={vi.fn()}
    />,
  );

  expect(screen.getByText("200,001 added")).toBeInTheDocument();
  expect(screen.getByText("The list shows the first 200,000 changes.")).toBeInTheDocument();
  expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-setsize", "200000");
});
