# ADR-012: Own type inference for JSON to Types

- Status: accepted
- Date: 2026-12-14
- Refines: ADR-003 (tool logic in pure TypeScript packages)

## Context

JSON to Types turns sample JSON into TypeScript and Zod first, then Pydantic v2, PHP 8.3 readonly DTOs and Java records. `quicktype-core` already does much of this. The question was whether to use it or to write our own model and emitters.

Compared: `quicktype-core` 26.0.0 and a prototype of about 60 lines that infers a model and emits TypeScript and Zod.

### Bundle size

Bundled with esbuild 0.28 for the browser, minified, ES2022:

| Bundle                                                       | Minified |   gzip |
| ------------------------------------------------------------ | -------: | -----: |
| `quicktype-core`, normal import                              |   997 KB | 306 KB |
| Deep imports of the runner, TypeScript and Zod               |   843 KB | 258 KB |
| The same, language list replaced at build time (2 languages) |   348 KB | 143 KB |
| The same with TypeScript, Zod, Python, PHP and Java          |   491 KB | 184 KB |
| Prototype, TypeScript and Zod                                |   1.6 KB | 0.9 KB |

Deep imports don't help much: the runner imports a list of all languages. Replacing that list means patching an internal file on every update. For comparison, the SQL Formatter, our largest tool dependency so far, adds about 79 KB (gzip).

The prototype has no options and few special cases, so its size is a lower bound, not a forecast.

### Output

Four samples: an order with nested objects, objects with similar keys, mixed date strings, and an array at the top level. Code from both passes `tsc --strict`.

| Topic                         | `quicktype-core`                                                                                               | Prototype                 |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Array items, optional, `null` | Merged, correct in TypeScript and Zod                                                                          | Same                      |
| Type names                    | Better: `BillingAddress`, `ShippingAddress`                                                                    | `Address`, `Address2`     |
| Equal types                   | Merged into one                                                                                                | Repeated                  |
| Array at the top level        | Zod has a schema for the items only, which rejects the sample                                                  | Has a schema for the list |
| Dates                         | `Date` in TypeScript by default, although `JSON.parse` returns a string. Can be turned off                     | `string`                  |
| Pydantic                      | `"zip": "1"` becomes `int` by default; `first-name` becomes `first_name` without an alias, so it can't be read | Not written yet           |
| PHP                           | Classes with validation, conversion and sample methods. No `readonly`                                          | Not written yet           |
| Java                          | Classes with getters and setters. No records                                                                   | Not written yet           |

### Other points

- **Customisability:** options cover details such as `readonly` or the Python version. Readonly DTOs, records and aliases need our own renderer, a subclass of internal classes. We would still write most of the emitters.
- **Speed:** 2.7 MB of JSON took 120–200 ms with `quicktype-core` and 20–40 ms with the prototype, in Node.js. Neither is a problem.
- **License:** Apache-2.0. It can be used in an MIT project, if we ship its license text. Not a reason against it.
- **Maintenance:** active, with 13 direct dependencies, among them lodash, `readable-stream` and `urijs`, which we don't need.

## Decision

Write our own engine in `packages/tools-json`: one model of types, and one emitter per language that only reads the model. Don't add `quicktype-core`.

The comparison showed what the engine has to do beyond the prototype:

- Name types after their parent when names collide: `BillingAddress`, not `Address2`.
- Merge types with the same fields.
- Emit a type or schema for the whole sample, also when it is an array or a primitive.
- Keep "optional" and "nullable" apart in the model, so that every emitter can decide what to do.
- Keep strings as strings. Recognizing dates or numbers in them is an option, never the default.

## Consequences

- The tool stays small and loads fast, and its output is ours to shape.
- We write and test every emitter. Tests compile the generated code and parse the original sample with it.
- Languages beyond the planned five cost work, while `quicktype-core` has more than 20.
- Look at this again if we want many more languages, or if `quicktype-core` lets us import single languages.
