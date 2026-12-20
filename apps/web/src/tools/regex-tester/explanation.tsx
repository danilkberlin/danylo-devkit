"use client";

import { useTranslations } from "next-intl";

import type { RegexToken } from "@devkit/tools-utils";

/** Common syntax, by the key of its explanation. */
const CHEAT_SHEET = [
  [".", "any"],
  ["\\d \\w \\s", "classes"],
  ["\\D \\W \\S", "notClasses"],
  ["[abc] [a-z]", "set"],
  ["[^abc]", "notSet"],
  ["^ $", "anchors"],
  ["\\b", "boundary"],
  ["* + ?", "repeat"],
  ["{2} {2,} {2,5}", "count"],
  ["*? +? ??", "lazy"],
  ["(…)", "groupCapture"],
  ["(?<name>…)", "namedGroup"],
  ["(?:…)", "nonCapturing"],
  ["a|b", "or"],
  ["\\1 \\k<name>", "backreference"],
  ["(?=…) (?!…)", "lookahead"],
  ["(?<=…) (?<!…)", "lookbehind"],
  ["\\p{L}", "property"],
] as const;

const DIFFERENCES = [
  "possessive",
  "flags",
  "anchors",
  "lookbehind",
  "unicode",
  "replacement",
] as const;

interface ExplanationProps {
  tokens: readonly RegexToken[];
  /** Shows a part in the pattern. */
  onSelect: (token: RegexToken) => void;
}

/** What each part of the pattern means, then a short reference. */
export function Explanation({ tokens, onSelect }: ExplanationProps) {
  const t = useTranslations("regexTester");

  return (
    <section aria-labelledby="regex-explanation" className="flex flex-col gap-3">
      <h2 id="regex-explanation" className="text-sm font-medium">
        {t("explanation")}
      </h2>
      {tokens.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("explanationEmpty")}</p>
      ) : (
        <ol data-testid="explanation" className="flex flex-col gap-1 text-sm">
          {tokens.map((token) => (
            <li
              key={token.start}
              className="flex gap-3"
              style={{ paddingInlineStart: `${token.depth * 1.25}rem` }}
            >
              <button
                type="button"
                className="shrink-0 rounded bg-muted px-1.5 font-mono hover:bg-accent"
                aria-label={t("showPart", { part: token.text })}
                onClick={() => {
                  onSelect(token);
                }}
              >
                {token.text}
              </button>
              <span className={token.kind === "unknown" ? "text-destructive" : undefined}>
                {token.description}
              </span>
            </li>
          ))}
        </ol>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">{t("cheatSheet")}</summary>
        <table className="mt-2 w-full text-left">
          <tbody>
            {CHEAT_SHEET.map(([syntax, key]) => (
              <tr key={key} className="border-b align-top last:border-0">
                <td className="py-1 pr-3 whitespace-nowrap">
                  <code>{syntax}</code>
                </td>
                <td className="py-1">{t(`cheat.${key}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">{t("differences")}</summary>
        <ul className="mt-2 flex list-disc flex-col gap-1 ps-5">
          {DIFFERENCES.map((key) => (
            <li key={key}>{t(`difference.${key}`)}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
