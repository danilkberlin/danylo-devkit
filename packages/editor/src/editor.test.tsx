import { forEachDiagnostic } from "@codemirror/lint";
import { EditorView } from "@codemirror/view";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Editor, type EditorHandle, type EditorProps, HIGHLIGHT_LIMIT } from "./index";

afterEach(cleanup);

function setup(props: Partial<EditorProps> = {}) {
  const ref = createRef<EditorHandle>();
  const all: EditorProps = { value: "", "aria-label": "Source", ref, ...props };
  const { rerender, unmount } = render(<Editor {...all} />);
  const textbox = screen.getByRole("textbox", { name: "Source" });
  const view = EditorView.findFromDOM(textbox);
  if (!view || !ref.current) throw new Error("editor not mounted");
  return {
    view,
    handle: ref.current,
    textbox,
    unmount,
    update: (next: Partial<EditorProps>) => {
      rerender(<Editor {...all} {...next} />);
    },
  };
}

function diagnosticsOf(view: EditorView) {
  const found: [from: number, to: number, severity: string, message: string][] = [];
  forEachDiagnostic(view.state, (d, from, to) => found.push([from, to, d.severity, d.message]));
  return found;
}

describe("Editor", () => {
  it("shows the value and reports edits", () => {
    const onChange = vi.fn();
    const { view } = setup({ value: "abc", onChange });

    view.dispatch({ changes: { from: 3, insert: "d" } });

    expect(onChange).toHaveBeenCalledExactlyOnceWith("abcd");
  });

  it("styles the marked parts and follows edits", () => {
    const marks = (text: string) =>
      [...text.matchAll(/\d+/g)].map((match) => ({
        from: match.index,
        to: match.index + match[0].length,
        className: "digits",
      }));
    const { view, textbox, update } = setup({ value: "ab 12 cd 3", marks, wrap: true });
    const marked = () => [...textbox.querySelectorAll(".digits")].map((node) => node.textContent);

    expect(marked()).toEqual(["12", "3"]);
    expect(textbox.classList).toContain("cm-lineWrapping");
    view.dispatch({ changes: { from: 4, to: 10 } });
    expect(marked()).toEqual(["1"]);
    update({ value: "7", marks });
    expect(marked()).toEqual(["7"]);
  });

  it("keeps hidden parts out of the page, but in the value", () => {
    const hide = (text: string) =>
      [...text.matchAll(/(?<==).*/g)].map(({ 0: part, index }) => ({
        from: index,
        to: index + part.length,
      }));
    const onChange = vi.fn();
    const { view, textbox, update } = setup({ value: "A=secret\nB=", hide, onChange });
    const lines = () => [...textbox.querySelectorAll(".cm-line")].map((line) => line.textContent);

    expect(lines()).toEqual(["A=••••••", "B="]);
    view.dispatch({ changes: { from: 11, insert: "new" } });
    expect(lines()).toEqual(["A=••••••", "B=••••••"]);
    expect(onChange).toHaveBeenLastCalledWith("A=secret\nB=new");

    update({ value: "A=secret\nB=new", hide: undefined });
    expect(lines()).toEqual(["A=secret", "B=new"]);
    update({ value: "C=other", hide });
    expect(lines()).toEqual(["C=••••••"]);
  });

  it("takes a new value without reporting it as an edit", () => {
    const onChange = vi.fn();
    const { view, update } = setup({ value: "abc", onChange });

    update({ value: "xyz", onChange });

    expect(view.state.doc.toString()).toBe("xyz");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("renders only the start of a long text that arrives while it is hidden", async () => {
    const onChange = vi.fn();
    const { view, textbox, update } = setup({ value: "abc", readOnly: true, onChange });
    // Nothing has a size in jsdom, so the editor finds out that it can't be seen.
    await waitFor(() => {
      expect(view.inView).toBe(false);
    });

    const value = "line\n".repeat(50_000);
    update({ value, readOnly: true, onChange });

    expect(view.state.doc.toString()).toBe(value);
    expect(textbox.querySelectorAll(".cm-line").length).toBeLessThan(500);
    expect(view.state.readOnly).toBe(true);
    expect(textbox.getAttribute("aria-label")).toBe("Source");
    expect(onChange).not.toHaveBeenCalled();
    view.dispatch({ changes: { from: 0, insert: "!" } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(`!${value}`);
  });

  it("restores the old value when the parent rejects an edit", () => {
    const { view, update } = setup({ value: "abc" });

    view.dispatch({ changes: { from: 0, insert: "!" } });
    update({ value: "" });
    update({ value: "abc" });

    expect(view.state.doc.toString()).toBe("abc");
  });

  it("keeps the cursor when its own edit comes back as the value", () => {
    const { view, update } = setup({ value: "abc" });
    view.dispatch({ changes: { from: 1, insert: "X" }, selection: { anchor: 2 } });

    update({ value: "aXbc" });

    expect(view.state.selection.main.head).toBe(2);
  });

  it("switches read-only mode, label and placeholder", () => {
    const { view, textbox, update } = setup();
    expect(view.state.readOnly).toBe(false);

    update({ readOnly: true, "aria-label": "Result", placeholder: "Nothing yet" });

    expect(view.state.readOnly).toBe(true);
    expect(textbox.getAttribute("aria-readonly")).toBe("true");
    expect(textbox.getAttribute("aria-label")).toBe("Result");
    expect(screen.getByText("Nothing yet")).toBeTruthy();
  });

  it("marks, replaces and clears diagnostics, clamped to the document", () => {
    const { view, handle } = setup({ value: "{oops}" });

    handle.setDiagnostics([{ from: 1, to: 5, severity: "error", message: "Unquoted key" }]);
    expect(diagnosticsOf(view)).toEqual([[1, 5, "error", "Unquoted key"]]);

    handle.setDiagnostics([{ from: 4, to: 99, severity: "warning", message: "Long" }]);
    expect(diagnosticsOf(view)).toEqual([[4, 6, "warning", "Long"]]);

    handle.setDiagnostics([]);
    expect(diagnosticsOf(view)).toEqual([]);
  });

  it("moves the cursor to a line and column", () => {
    const { view, handle } = setup({ value: "one\ntwo\nthree" });

    handle.goTo({ line: 2, column: 3 });
    expect(view.state.selection.main.head).toBe(6);
    expect(view.hasFocus).toBe(true);

    handle.goTo({ line: 99, column: 99 });
    expect(view.state.selection.main.head).toBe(13);
  });

  it("styles parts on request, which move along with edits", () => {
    const { view, handle, textbox } = setup({ value: "one two three" });
    const marked = () => [...textbox.querySelectorAll(".new")].map((node) => node.textContent);

    handle.setMarks([
      { from: 8, to: 13, className: "new" },
      { from: 0, to: 3, className: "new" },
      { from: 4, to: 4, className: "new" },
      { from: 12, to: 99, className: "new" },
    ]);
    expect(marked()).toEqual(["one", "three"]);

    view.dispatch({ changes: { from: 0, insert: "zero " } });
    expect(marked()).toEqual(["one", "three"]);

    handle.setMarks([]);
    expect(marked()).toEqual([]);
  });

  it("frames a part or a line without taking the cursor or the focus", () => {
    const { view, handle, textbox } = setup({ value: "one\ntwo\nthree" });
    const framed = () =>
      [...textbox.querySelectorAll(".cm-revealed")].map((node) => node.textContent);

    handle.reveal({ from: 4, to: 6 });
    expect(framed()).toEqual(["tw"]);
    handle.reveal({ from: 99, to: 99 });
    expect(framed()).toEqual(["three"]);
    expect(view.state.selection.main.head).toBe(0);
    expect(view.hasFocus).toBe(false);

    handle.reveal(null);
    expect(framed()).toEqual([]);
  });

  // Brackets next to the cursor are marked in every language.
  const highlighted = (view: EditorView) =>
    view.contentDOM.querySelector(".cm-line span:not(.cm-matchingBracket)");

  it("highlights once the language has loaded", async () => {
    const { view, update } = setup({ value: '{"a": 1}', language: "json" });

    await waitFor(() => {
      expect(highlighted(view)).toBeTruthy();
    });

    update({ value: '{"a": 1}', language: "plain" });
    await waitFor(() => {
      expect(highlighted(view)).toBeNull();
    });
  });

  it("stops highlighting above the size limit", async () => {
    const { view, update } = setup({ value: '{"a": 1}', language: "json" });
    await waitFor(() => {
      expect(highlighted(view)).toBeTruthy();
    });

    update({ value: `{"a": 1}${" ".repeat(HIGHLIGHT_LIMIT)}`, language: "json" });

    await waitFor(() => {
      expect(highlighted(view)).toBeNull();
    });
  });

  it("can be removed while a language is loading", async () => {
    const { unmount, handle } = setup({ language: "sql" });

    unmount();
    await act(async () => {
      await import("@codemirror/lang-sql");
    });

    expect(() => {
      handle.focus();
      handle.goTo({ line: 1, column: 1 });
      handle.setDiagnostics([]);
      handle.setMarks([]);
      handle.reveal(null);
    }).not.toThrow();
  });
});
