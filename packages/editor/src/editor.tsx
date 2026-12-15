"use client";

import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { bracketMatching, foldGutter, foldKeymap, indentOnInput } from "@codemirror/language";
import { lintGutter, lintKeymap, setDiagnostics } from "@codemirror/lint";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import {
  Compartment,
  EditorState,
  type Extension,
  StateEffect,
  StateField,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  placeholder as placeholderExtension,
  WidgetType,
} from "@codemirror/view";
import { type Ref, useEffect, useEffectEvent, useImperativeHandle, useRef } from "react";

import type { Position, Severity } from "@devkit/core";

import { type EditorLanguage, loadLanguage } from "./languages";
import { theme } from "./theme";

/**
 * Longer documents are shown without highlighting. Parsing them after every keystroke
 * would take typing below 30 fps.
 */
export const HIGHLIGHT_LIMIT = 2_000_000;

/**
 * While it is hidden, for example behind a tab, CodeMirror renders all of a text that
 * replaces the old one. With longer texts the editor starts afresh instead, which renders
 * only the first lines but forgets the undo history.
 */
const HIDDEN_UPDATE_LIMIT = 100_000;

export interface EditorDiagnostic {
  /** Start and end as string offsets into the value. Equal offsets mark a point. */
  from: number;
  to: number;
  severity: Severity;
  message: string;
}

/** A part of the text as string offsets into the value. */
export interface EditorRange {
  from: number;
  to: number;
}

/** A part of the text with its own style. */
export interface EditorMark {
  /** Start and end as string offsets into the value; the end must come after the start. */
  from: number;
  to: number;
  className: string;
}

export interface EditorHandle {
  focus: () => void;
  /** Replaces all markers; an empty list clears them. */
  setDiagnostics: (diagnostics: readonly EditorDiagnostic[]) => void;
  /**
   * Styles parts of the text, in any order, in place of the ones before. Unlike the `marks`
   * prop, they are not found again after a change of the text: set them again then.
   */
  setMarks: (marks: readonly EditorMark[]) => void;
  /**
   * Scrolls to a part of the text and frames it, or its line when the part is empty, until
   * the next call. `null` removes the frame. Doesn't move the cursor or the focus.
   */
  reveal: (part: { from: number; to: number } | null) => void;
  /** Moves the cursor to a position, scrolls it into view and focuses the editor. */
  goTo: (position: Position) => void;
}

export interface EditorProps {
  value: string;
  onChange?: (value: string) => void;
  language?: EditorLanguage;
  readOnly?: boolean;
  placeholder?: string;
  /** Breaks long lines instead of scrolling sideways. Only the first value counts. */
  wrap?: boolean;
  /**
   * Finds the parts of the text to style, in order. It runs after every change, so it must
   * be fast. Only the first function counts.
   */
  marks?: (text: string) => readonly EditorMark[];
  /**
   * Finds the parts of the text to show as dots, in order and each within one line. They are not
   * in the page at all, also not for screen readers. It runs after every change, so it must be
   * fast. Pass the same function each time, and `undefined` to show everything.
   */
  hide?: (text: string) => readonly EditorRange[];
  /** Names the editor for screen readers. */
  "aria-label": string;
  className?: string;
  ref?: Ref<EditorHandle>;
}

/** The parts of the editor that change after it was created. */
interface Compartments {
  language: Compartment;
  readOnly: Compartment;
  attributes: Compartment;
  hide: Compartment;
}

// Read-only editors stay focusable, so their text can be selected, searched and copied.
const readOnlyExtension = (readOnly: boolean) => EditorState.readOnly.of(readOnly);

const attributesExtension = (label: string, readOnly: boolean, placeholder: string) => [
  EditorView.contentAttributes.of({
    "aria-label": label,
    "aria-readonly": String(readOnly),
    // Editable text takes the focus anyway, but accessibility checkers look for this.
    tabindex: "0",
  }),
  placeholder ? placeholderExtension(placeholder) : [],
];

function marksExtension(marks: NonNullable<EditorProps["marks"]>): Extension {
  const find = (state: EditorState) =>
    Decoration.set(
      marks(state.doc.toString()).map(({ from, to, className }) =>
        Decoration.mark({ class: className }).range(from, to),
      ),
    );
  return StateField.define({
    create: find,
    update: (found, { docChanged, state }) => (docChanged ? find(state) : found),
    provide: (field) => EditorView.decorations.from(field),
  });
}

/** Always the same number of dots, so that they don't tell how long the text is. */
class DotsWidget extends WidgetType {
  override eq() {
    return true;
  }
  override toDOM() {
    const dots = document.createElement("span");
    dots.className = "cm-hidden-text";
    dots.textContent = "••••••";
    return dots;
  }
}

const dots = Decoration.replace({ widget: new DotsWidget() });

function hideExtension(hide: EditorProps["hide"]): Extension {
  if (!hide) return [];
  const find = (state: EditorState) =>
    Decoration.set(
      hide(state.doc.toString())
        .filter(({ from, to }) => from < to)
        .map(({ from, to }) => dots.range(from, to)),
    );
  return StateField.define({
    create: find,
    update: (found, { docChanged, state }) => (docChanged ? find(state) : found),
    provide: (field) => [
      EditorView.decorations.from(field),
      // The cursor jumps over hidden text, and Backspace deletes it as a whole.
      EditorView.atomicRanges.of((view) => view.state.field(field)),
    ],
  });
}

const setMarksEffect = StateEffect.define<DecorationSet>();
const revealEffect = StateEffect.define<DecorationSet>();

/** Shows the decorations of the last effect, which move along when the text changes. */
const decorationsFrom = (effectType: typeof setMarksEffect): Extension =>
  StateField.define<DecorationSet>({
    create: () => Decoration.none,
    update: (decorations, { changes, effects }) =>
      effects.findLast((effect) => effect.is(effectType))?.value ?? decorations.map(changes),
    provide: (field) => EditorView.decorations.from(field),
  });

const revealedPart = Decoration.mark({ class: "cm-revealed" });
const revealedLine = Decoration.line({ class: "cm-revealed" });

/**
 * Code editor. Fills its container, so give the container a height. Tab moves focus to
 * the next control, as everywhere else on the page.
 */
export function Editor({
  value,
  onChange,
  language = "plain",
  readOnly = false,
  placeholder = "",
  wrap = false,
  marks,
  hide,
  "aria-label": label,
  className,
  ref,
}: EditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>(null);
  const compartmentsRef = useRef<Compartments>(null);
  // The document as last seen outside the editor. Comparing with it avoids building the
  // string of a large document again after every keystroke.
  const syncedValueRef = useRef(value);

  const emitChange = useEffectEvent((next: string) => {
    syncedValueRef.current = next;
    onChange?.(next);
  });

  const createState = useEffectEvent(
    (doc: string, compartments: Compartments, content: Record<keyof Compartments, Extension>) =>
      EditorState.create({
        doc,
        extensions: [
          lineNumbers(),
          foldGutter(),
          lintGutter(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          highlightSelectionMatches(),
          drawSelection(),
          history(),
          indentOnInput(),
          bracketMatching(),
          keymap.of([
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
            ...foldKeymap,
            ...lintKeymap,
          ]),
          theme,
          wrap ? EditorView.lineWrapping : [],
          marks ? marksExtension(marks) : [],
          decorationsFrom(setMarksEffect),
          decorationsFrom(revealEffect),
          compartments.language.of(content.language),
          compartments.readOnly.of(content.readOnly),
          compartments.attributes.of(content.attributes),
          compartments.hide.of(content.hide),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !update.transactions.some((tr) => tr.isUserEvent("sync"))) {
              emitChange(update.state.doc.toString());
            }
          }),
        ],
      }),
  );

  const createView = useEffectEvent((parent: HTMLElement) => {
    const compartments = {
      language: new Compartment(),
      readOnly: new Compartment(),
      attributes: new Compartment(),
      hide: new Compartment(),
    };
    compartmentsRef.current = compartments;
    syncedValueRef.current = value;
    return new EditorView({
      parent,
      state: createState(value, compartments, {
        language: [],
        readOnly: readOnlyExtension(readOnly),
        attributes: attributesExtension(label, readOnly, placeholder),
        hide: hideExtension(hide),
      }),
    });
  });

  useEffect(() => {
    if (!containerRef.current) return;
    const view = createView(containerRef.current);
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Before the effect for the value: a new text must never show up without its dots.
  useEffect(() => {
    const compartment = compartmentsRef.current?.hide;
    if (!compartment) return;
    viewRef.current?.dispatch({ effects: compartment.reconfigure(hideExtension(hide)) });
  }, [hide]);

  useEffect(() => {
    const view = viewRef.current;
    const compartments = compartmentsRef.current;
    if (!view || !compartments || value === syncedValueRef.current) return;
    syncedValueRef.current = value;
    if (!view.inView && value.length > HIDDEN_UPDATE_LIMIT) {
      const content = (compartment: Compartment) => compartment.get(view.state) ?? [];
      view.setState(
        createState(value, compartments, {
          language: content(compartments.language),
          readOnly: content(compartments.readOnly),
          attributes: content(compartments.attributes),
          hide: content(compartments.hide),
        }),
      );
      return;
    }
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
      userEvent: "sync",
    });
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    const compartments = compartmentsRef.current;
    if (!view || !compartments) return;
    view.dispatch({
      effects: [
        compartments.readOnly.reconfigure(readOnlyExtension(readOnly)),
        compartments.attributes.reconfigure(attributesExtension(label, readOnly, placeholder)),
      ],
    });
  }, [label, readOnly, placeholder]);

  const activeLanguage = value.length > HIGHLIGHT_LIMIT ? "plain" : language;

  useEffect(() => {
    let cancelled = false;
    loadLanguage(activeLanguage).then(
      (extension) => {
        const compartment = compartmentsRef.current?.language;
        if (cancelled || !compartment) return;
        viewRef.current?.dispatch({ effects: compartment.reconfigure(extension) });
      },
      () => {
        // Offline or a failed download: the editor still works, without highlighting.
      },
    );
    return () => {
      cancelled = true;
    };
  }, [activeLanguage]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        viewRef.current?.focus();
      },
      setDiagnostics: (diagnostics) => {
        const view = viewRef.current;
        if (!view) return;
        const clamp = (offset: number) => Math.min(Math.max(offset, 0), view.state.doc.length);
        view.dispatch(
          setDiagnostics(
            view.state,
            diagnostics.map(({ from, to, severity, message }) => ({
              from: clamp(from),
              to: Math.max(clamp(from), clamp(to)),
              severity,
              message,
            })),
          ),
        );
      },
      setMarks: (marks) => {
        const view = viewRef.current;
        if (!view) return;
        const { length } = view.state.doc;
        const ranges = marks
          .filter(({ from, to }) => from < to && to <= length)
          .map(({ from, to, className }) => Decoration.mark({ class: className }).range(from, to));
        view.dispatch({ effects: setMarksEffect.of(Decoration.set(ranges, true)) });
      },
      reveal: (part) => {
        const view = viewRef.current;
        if (!view) return;
        if (!part) {
          view.dispatch({ effects: revealEffect.of(Decoration.none) });
          return;
        }
        const { doc } = view.state;
        const from = Math.min(Math.max(part.from, 0), doc.length);
        const to = Math.min(Math.max(part.to, from), doc.length);
        const frame =
          from === to ? revealedLine.range(doc.lineAt(from).from) : revealedPart.range(from, to);
        view.dispatch({
          effects: [
            revealEffect.of(Decoration.set(frame)),
            EditorView.scrollIntoView(from, { y: "center" }),
          ],
        });
      },
      goTo: ({ line, column }) => {
        const view = viewRef.current;
        if (!view) return;
        const { doc } = view.state;
        const target = doc.line(Math.min(Math.max(line, 1), doc.lines));
        const anchor = Math.min(target.from + Math.max(column - 1, 0), target.to);
        view.dispatch({
          selection: { anchor },
          effects: EditorView.scrollIntoView(anchor, { y: "center" }),
        });
        view.focus();
      },
    }),
    [],
  );

  return <div ref={containerRef} className={className} />;
}
