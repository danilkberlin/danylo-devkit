# @devkit/editor

React code editor based on CodeMirror 6.

```tsx
const editor = useRef<EditorHandle>(null);

<Editor ref={editor} aria-label="JSON input" language="json" value={text} onChange={setText} />;

editor.current?.setDiagnostics([{ from: 4, to: 5, severity: "error", message: "Trailing comma" }]);
editor.current?.goTo({ line: 3, column: 7 });
```

- It fills its container: give the container a height.
- Languages: `json`, `sql`, `javascript`, `typescript`, `php`, `python`, `go`, `java`, `yaml`, `dotenv`, `plain`. Each is a separate chunk, loaded on first use.
- Documents over 2 million characters (`HIGHLIGHT_LIMIT`) are shown without highlighting, so typing stays fast.
- Colors come from the app's CSS variables, so it follows the theme. Syntax colors are the `--syntax-*` tokens in `apps/web/src/styles/tokens.css`.
- `wrap` breaks long lines. `marks` is a function that finds parts of the text to style with a class, such as the three parts of a JWT.
- `hide` is a function that finds parts of the text to show as dots, such as the values of a `.env` file. They stay in the value, but are not in the page.
- `setMarks` on the handle styles parts that come from elsewhere, such as the changes between two texts. `reveal` scrolls to a part and frames it, without moving the cursor or the focus.
- Tab moves focus and doesn't indent, so keyboard users are never stuck in the editor.
- `/dev/editor` in the web app has a live example.
