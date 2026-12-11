# @devkit/core

Types and helpers shared by all tools. Pure TypeScript, no DOM.

- `Result<T>`: what every tool function returns. Build it with `ok(value, warnings?)` or `err({ code, message, hint, line, column })`. Bad user input is an `Err`, never an exception.
- `ToolError`: a problem with a stable `code`, a message, a fix hint and a position. In the web app, `StatusPanel` shows it and links to the position.
- `positionAt(text, offset)` and `offsetAt(text, position)`: convert between string indexes and 1-based lines and columns.
