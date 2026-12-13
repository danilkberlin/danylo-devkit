# packages

Shared workspace packages, named under the `@devkit/*` scope:

- `config-typescript`, `config-eslint`: shared tooling config
- `core`: `Result` / `ToolError` model and shared utilities
- `editor`: CodeMirror 6 wrapper
- `worker`: Web Worker runner (Comlink, cancel, timeouts, progress)
- `tools-*`: pure TypeScript tool logic, with no DOM or React
