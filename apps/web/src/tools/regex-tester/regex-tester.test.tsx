import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { err } from "@devkit/core";
import { regexTasks } from "@devkit/tools-utils";
import { WORKER_ERRORS } from "@devkit/worker";

import { render } from "@/test/render";

import RegexTester from "./regex-tester";

const timesOut = vi.hoisted(() => ({ value: false }));

// jsdom has no workers. The e2e tests use the real one.
vi.mock("@/hooks/use-task-runner", () => ({
  useTaskRunner: () => ({
    run: (name: keyof typeof regexTasks, request: Parameters<typeof regexTasks.replace>[0]) =>
      Promise.resolve({
        result: timesOut.value
          ? err({ code: WORKER_ERRORS.timeout, message: "Stopped after 2 seconds." })
          : regexTasks[name](request),
        durationMs: 1,
      }),
    cancel: () => undefined,
    progress: null,
  }),
}));

const pattern = () => screen.getByRole("textbox", { name: "Regular expression" });
const text = () =>
  screen.getByRole("textbox", { name: "Text to test the pattern on", hidden: true });
const flag = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}:`) });

function typeText(value: string) {
  fireEvent.paste(text(), { clipboardData: { getData: () => value } });
}

afterEach(() => {
  localStorage.clear();
  timesOut.value = false;
});

describe("RegexTester", () => {
  it("lists the matches and their groups while typing", async () => {
    render(<RegexTester />);
    typeText("a1 b22 c333");
    await userEvent.click(pattern());
    await userEvent.paste("(?<letter>[a-z])(\\d+)");

    await waitFor(() => {
      expect(screen.getByTestId("match-count")).toHaveTextContent("3 matches");
    });
    const table = screen.getByRole("table", { name: "Matches" });
    expect(within(table).getByRole("columnheader", { name: "1: letter" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Group 2" })).toBeVisible();
    const cells = within(table).getAllByRole("row")[3]?.textContent;
    expect(cells).toBe("3c333c333");
  });

  it("finds only the first match without the flag g", async () => {
    render(<RegexTester />);
    typeText("aaa");
    await userEvent.type(pattern(), "a");
    expect(await screen.findByTestId("match-count")).toHaveTextContent("3 matches");

    await userEvent.click(flag("g"));
    expect(flag("g")).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => {
      expect(screen.getByTestId("match-count")).toHaveTextContent("1 match");
    });
  });

  it("replaces and warns about groups that don't exist", async () => {
    render(<RegexTester />);
    await userEvent.click(screen.getByRole("button", { name: "Load sample" }));
    await userEvent.click(screen.getByRole("tab", { name: "Replace" }));
    const output = screen.getByRole("textbox", {
      name: "Text after the replacement",
      hidden: true,
    });
    await waitFor(() => {
      expect(output).toHaveTextContent("Release 1.0 shipped on 14.03.2026");
    });
    expect(screen.getByTestId("match-count")).toHaveTextContent("3 matches replaced");

    const replacement = screen.getByRole("textbox", { name: "Replacement" });
    await userEvent.clear(replacement);
    await userEvent.type(replacement, "$9");
    expect(
      await screen.findByText("The pattern has no group 9, so “$9” stays as it is."),
    ).toBeVisible();
  });

  it("splits the text", async () => {
    render(<RegexTester />);
    typeText("a, b,c");
    await userEvent.click(screen.getByRole("tab", { name: "Split" }));
    await userEvent.type(pattern(), ", ?");
    await waitFor(() => {
      expect(screen.getByTestId("part-count")).toHaveTextContent("3 parts");
    });
  });

  it("explains each part of the pattern", async () => {
    render(<RegexTester />);
    await userEvent.type(pattern(), "^\\d+");
    const explanation = screen.getByTestId("explanation");
    expect(
      within(explanation)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "^The start of the text.",
      "\\dA digit, 0–9.",
      "+Repeats the part before it one or more times, as many as possible.",
    ]);
  });

  it("points at a mistake in the pattern", async () => {
    render(<RegexTester />);
    await userEvent.type(pattern(), "(a");
    expect(await screen.findByText("The “(” has no closing “)”.")).toBeVisible();
    expect(pattern()).toHaveAttribute("aria-invalid", "true");
  });

  it("explains why a slow pattern was stopped", async () => {
    render(<RegexTester />);
    timesOut.value = true;
    await userEvent.type(pattern(), "(a+)+$");
    expect(
      await screen.findByText(
        "Stopped after 2 seconds: the pattern needs too many steps for this text.",
      ),
    ).toBeVisible();
  });

  it("remembers the flags and the mode, but not the input", async () => {
    render(<RegexTester />);
    await userEvent.click(flag("i"));
    await userEvent.click(screen.getByRole("tab", { name: "Split" }));
    await userEvent.type(pattern(), "secret");
    const stored = Object.values(localStorage).join();
    expect(stored).toContain("gi");
    expect(stored).toContain("split");
    expect(stored).not.toContain("secret");
  });
});
