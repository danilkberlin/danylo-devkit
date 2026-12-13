import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { toBase64Url } from "@devkit/tools-security";

import { render } from "@/test/render";

import JwtDebugger from "./jwt-debugger";
import { SAMPLE_TOKEN } from "./sample";

const encode = (value: object) => toBase64Url(new TextEncoder().encode(JSON.stringify(value)));
const token = (payload: object, header: object = { alg: "HS256" }, signature = "c2ln") =>
  `${encode(header)}.${encode(payload)}.${signature}`;

const editor = () => screen.getByRole("textbox", { name: "JWT", hidden: true });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const openTab = (name: string) => userEvent.click(screen.getByRole("tab", { name }));

/** Pastes text at the start of the token. */
function enter(text: string) {
  fireEvent.paste(editor(), { clipboardData: { getData: () => text } });
}

const now = () => Math.floor(Date.now() / 1000);

beforeEach(() => {
  render(<JwtDebugger />);
});

afterEach(() => {
  localStorage.clear();
});

describe("decoding", () => {
  it("shows both parts, explains claims and says that nothing is verified", async () => {
    await press("Load sample");

    const payload = within(screen.getByRole("region", { name: "Payload" }));
    expect(payload.getByRole("row", { name: /^iss/ })).toHaveTextContent("Issuer:");
    expect(screen.getByRole("region", { name: "Header" })).toHaveTextContent('"alg": "HS256"');
    expect(screen.getByText(/^Decoded, not verified/)).toBeInTheDocument();
    expect(screen.getByText("Not expired")).toBeInTheDocument();
    expect(screen.queryByText("The signature matches")).not.toBeInTheDocument();
  });

  it("colors the three parts in the input", async () => {
    enter(`Bearer ${SAMPLE_TOKEN}`);
    const parts = SAMPLE_TOKEN.split(".");
    await waitFor(() => {
      expect(
        ["property", "keyword", "type"].map(
          (color) => editor().querySelector(`.text-syntax-${color}`)?.textContent,
        ),
      ).toEqual(parts);
    });
  });

  it.each([
    [{ exp: now() - 3600 }, "Expired", "Expired 1 hour ago"],
    [{ exp: now() + 7300 }, "Not expired", "Expires in 2 hours"],
    [{ nbf: now() + 7300 }, "Not valid yet", "Valid in 2 hours"],
    [{}, "Never expires", "The token has no “exp” claim."],
    [{ exp: "soon" }, "Expiry unknown", "“exp” or “nbf” is not a number."],
    [{ exp: -1e300 }, "Expired", "Expired"],
  ])("describes the validity of %j", async (payload, label, details) => {
    enter(token(payload));
    expect((await screen.findAllByText(label)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(details).length).toBeGreaterThan(0);
  });

  it("allows for clock skew and shows times in the chosen zone", async () => {
    enter(token({ exp: now() - 10, iat: 1_300_819_380 }));
    await screen.findByText("Expired");

    await userEvent.click(screen.getByRole("combobox", { name: "Clock skew" }));
    await userEvent.click(screen.getByRole("option", { name: "1 min clock skew" }));
    expect(screen.getByText("Not expired")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Time zone" }));
    await userEvent.click(screen.getByRole("option", { name: "Asia/Tokyo" }));
    expect(screen.getByText(/^23 Mar 2011, 03:43:00/)).toBeInTheDocument();
    expect(Object.values(localStorage)).toEqual(['{"timeZone":"Asia/Tokyo","clockSkew":60}']);
  });

  it("marks a damaged token and jumps to the problem", async () => {
    enter("eyJhbGciOiJIUzI1NiJ9.e30=.c2ln");

    expect(await screen.findByText(/“=” is not allowed in the payload\./)).toBeInTheDocument();
    expect(editor().querySelector(".cm-lintRange-error")).toHaveTextContent(/^=$/);
    await press("Line 1, column 25");
    expect(editor()).toHaveFocus();
  });
});

describe("verifying", () => {
  it("verifies the sample, and forgets the outcome when the key or token changes", async () => {
    await press("Load sample");
    await openTab("Verify");
    expect(screen.queryByText("The signature matches")).not.toBeInTheDocument();
    await press("Verify signature");
    expect(await screen.findByText("The signature matches")).toBeInTheDocument();

    const secret = screen.getByRole("textbox", { name: "Shared secret" });
    await userEvent.type(secret, "x");
    expect(screen.queryByText("The signature matches")).not.toBeInTheDocument();
    await press("Verify signature");
    expect(await screen.findByText("The signature does not match")).toBeInTheDocument();

    enter(token({ sub: "other" }));
    await waitFor(() => {
      expect(screen.queryByText("The signature does not match")).not.toBeInTheDocument();
    });
  });

  it("runs with the keyboard, and asks for the right kind of key", async () => {
    enter(token({}, { alg: "RS256" }));
    await screen.findByText(/^Decoded, not verified/);
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    expect(await screen.findByText(/The public key is missing\./)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Public key" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Secret format" })).not.toBeInTheDocument();
  });

  it("explains unsigned tokens", async () => {
    enter(token({}, { alg: "none" }, ""));
    await openTab("Verify");
    await press("Verify signature");
    expect(await screen.findByText(/there is nothing to verify/)).toBeInTheDocument();
  });

  it("never saves the token or the key", async () => {
    await press("Load sample");
    await openTab("Verify");
    await press("Verify signature");
    await screen.findByText("The signature matches");

    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });

  it("clears everything on reset", async () => {
    await press("Load sample");
    await openTab("Verify");
    await press("Reset");

    expect(screen.getByText("The decoded token appears here.")).toBeInTheDocument();
    await openTab("Verify");
    expect(screen.getByText("Add a token that can be decoded first.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });
});
