import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import HeadersAnalyzer from "./headers-analyzer";

const editor = () =>
  screen.getByRole("textbox", { name: "Response headers to analyze", hidden: true });
const paste = (text: string) => {
  fireEvent.paste(editor(), { clipboardData: { getData: () => text } });
};
const section = (name: string) => screen.getByRole("region", { name, hidden: true });

beforeEach(() => {
  userEvent.setup();
  render(<HeadersAnalyzer />);
});

afterEach(() => {
  localStorage.clear();
});

describe("HeadersAnalyzer", () => {
  it("asks for headers until some are pasted", () => {
    expect(screen.getByText("The analysis of the headers appears here.")).toBeInTheDocument();
  });

  it("grades the security headers with the disclaimer next to the score", async () => {
    paste("HTTP/1.1 200 OK\nContent-Type: text/html\nServer: Apache/2.4.1\n");

    expect(await screen.findByTestId("score")).toHaveTextContent(/Indicative score: [D-F]/);
    expect(screen.getByText(/It is not a security audit/)).toBeInTheDocument();
    const security = within(section("Security"));
    expect(security.getAllByText(/Strict-Transport-Security/).length).toBeGreaterThan(0);
    expect(security.getAllByText("Problem:").length).toBeGreaterThan(0);
    expect(security.getByText(/Apache\/2\.4\.1/)).toBeInTheDocument();
  });

  it("explains each header by category and links to its reference", async () => {
    paste("Content-Type: text/html\nCache-Control: no-store\nX-Custom: 1\nX-Custom: 2\n");

    const headers = within(await screen.findByRole("region", { name: "3 headers", hidden: true }));
    expect(headers.getByText("Caching")).toBeInTheDocument();
    expect(headers.getByText("Other")).toBeInTheDocument();
    expect(headers.getByText("2 times")).toBeInTheDocument();
    expect(
      headers.getByRole("link", { name: "More about Cache-Control", hidden: true }),
    ).toHaveAttribute("href", expect.stringMatching(/^https:\/\/developer\.mozilla\.org\//));
    expect(headers.getByText(/doesn't know this header/)).toBeInTheDocument();
  });

  it("says what the CORS headers allow", async () => {
    paste("Content-Type: text/plain\n");
    await screen.findByTestId("score");
    expect(section("CORS")).toHaveTextContent("The response has no CORS headers.");

    paste("Access-Control-Allow-Origin: *\nAccess-Control-Allow-Credentials: true\n");
    expect(await within(section("CORS")).findAllByText("Problem:")).not.toHaveLength(0);
  });

  it("loads the sample and clears it", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Load sample" }));
    expect(await screen.findByTestId("score")).toBeInTheDocument();
    expect(section("Caching")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByText("The analysis of the headers appears here.")).toBeInTheDocument();
  });
});
