# @devkit/tools-devops

Logic of the DevOps tools. Pure TypeScript that uses only web standards, so it runs in browsers, workers and Node. Functions that read user input return a `Result` from `@devkit/core`.

## Cron

```ts
const result = parseCron("0 9 * * 1-5", "unix"); // or "quartz"
if (result.ok) {
  describeCron(result.value); // At 09:00, Monday to Friday
  nextRuns(result.value, { timeZone: "Europe/Berlin", from: Date.now(), count: 5 }); // ms and kind
}
checkCronFields("61 5 * 13 *", "unix"); // every field with its own errors and warnings
```

- The dialect is always chosen, never guessed: `1` is Monday in `unix` and Sunday in `quartz`. In the parsed expression, Sunday is 0 for both.
- `unix` has 5 fields, or 6 with seconds first, and shortcuts such as `@daily`. `quartz` has 6 or 7 fields with `?`, `L`, `W` and `#`.
- Errors have a position and a stable `code`, e.g. `out-of-range`, `reversed-range`, `quartz-only`. `parseCron` returns the first one, `checkCronFields` those of all fields.
- Warnings are about expressions that work, but maybe not as expected: `either-day`, `never-runs`, `uneven-step`, `step-too-large`, `start-with-step`, `new-in-quartz`.

### When the clocks change

The two schedulers differ, and `nextRuns` follows the source code of each: [cronie](https://github.com/cronie-crond/cronie) and [Quartz](https://github.com/quartz-scheduler/quartz).

| Expression                        | Time is skipped            | Time happens twice   |
| --------------------------------- | -------------------------- | -------------------- |
| `unix`, fixed hours and minutes   | Runs right after (`moved`) | Runs the first time  |
| `unix`, hours or minutes with `*` | Doesn't run                | Runs both times      |
| `quartz`                          | Doesn't run                | Runs the second time |

Runs at a time that happens twice have the kind `repeated`. Several skipped runs of one expression are listed once. Other versions of cron can behave differently.

### Why no library

Parsers for cron return one error for the whole expression. The tool needs a position and a message for each field, and a model that a visual builder can read and write. With a library, the description would also need a second one with its own parser, which can disagree with the first.

### Limits

- Random values (`~` in cronie) and the time zone variable `CRON_TZ` aren't supported.
- The search ends 41 years after the last run. That is enough for every date that exists, e.g. February 29 on a Sunday.

## Environment files

```ts
const left = parseEnv(text); // entries with name, value, quotes, references and line
const right = parseEnv(otherText);
if (left.ok && right.ok) {
  left.value.duplicates; // [{ name: "PORT", lines: [2, 7] }]
  compareEnv(left.value, right.value); // missing, extra, different or same for every name
}
looksSecret("DB_PASSWORD", "x"); // true
```

- `parseEnv` returns the same values as [dotenv](https://github.com/motdotla/dotenv). The tests compare both on fixtures and on random text.
- dotenv ignores what it can't read. Here, that is a warning with a position: `ignored-line`, `open-quote`, `cut-by-comment` (`A=pass#word` is only `pass`) and `duplicate`. Messages never contain values.
- `${NAME}` is not replaced, as in dotenv. The names are in `references`, except for values in single quotes.
- When a name is set more than once, the last one counts, also in `compareEnv`.
- `looksSecret` goes by the name and by values such as a URL with a password. It is a guess, so the UI must not show a value only because it returns false.

`findHiddenParts` finds what must not be shown while values are masked, as ranges for the editor. Only names and comments stay readable: lines that can't be read and commented-out variables can contain secrets too.

dotenv itself returns only names and values: no lines, no duplicates and no problems. That is why this package has its own parser and uses dotenv only in tests.
