"use client";

import { useTranslations } from "next-intl";

import type { RegexMatches, Span, Split } from "@devkit/tools-utils";

/** More rows would make typing slow. The text shows all matches. */
export const SHOWN_ROWS = 200;
/** Longer texts are cut in the table. */
const SHOWN_CHARACTERS = 120;

const cut = (text: string) =>
  text.length > SHOWN_CHARACTERS ? `${text.slice(0, SHOWN_CHARACTERS)}…` : text;

/** A text that may be empty, so that an empty match can be seen. */
function Value({ text }: { text: string | null }) {
  const t = useTranslations("regexTester");
  if (text === null) return <span className="text-muted-foreground italic">{t("noGroup")}</span>;
  if (text === "") return <span className="text-muted-foreground italic">{t("empty")}</span>;
  return <code className="break-all whitespace-pre-wrap">{cut(text)}</code>;
}

interface MatchListProps {
  text: string;
  found: RegexMatches;
  /** Shows a match in the text. */
  onSelect: (span: Span) => void;
}

/** The matches and their groups, as a table. */
export function MatchList({ text, found, onSelect }: MatchListProps) {
  const t = useTranslations("regexTester");
  const { groups, matches, total } = found;
  const rows = matches.slice(0, SHOWN_ROWS);

  return (
    <div className="flex flex-col gap-2">
      <p data-testid="match-count" className="text-sm font-medium">
        {t("matchCount", { count: total })}
      </p>
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table aria-label={t("matches")} className="w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="py-1 pr-3 font-medium">
                  #
                </th>
                <th scope="col" className="py-1 pr-3 font-medium">
                  {t("match")}
                </th>
                {groups.map((name, i) => (
                  <th key={i} scope="col" className="py-1 pr-3 font-medium">
                    {name === null ? t("group", { number: i + 1 }) : `${i + 1}: ${name}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((match, row) => (
                <tr key={row} className="border-b align-top last:border-0">
                  <td className="py-1 pr-3">
                    <button
                      type="button"
                      className="text-primary underline-offset-2 hover:underline"
                      aria-label={t("showMatch", { number: row + 1 })}
                      onClick={() => {
                        onSelect(match);
                      }}
                    >
                      {row + 1}
                    </button>
                  </td>
                  <td className="py-1 pr-3">
                    <Value text={text.slice(match.start, match.end)} />
                  </td>
                  {match.groups.map((group, i) => (
                    <td key={i} className="py-1 pr-3">
                      <Value text={group && text.slice(group.start, group.end)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > rows.length && (
        <p className="text-sm text-muted-foreground">
          {t("moreRows", { shown: rows.length, count: total })}
        </p>
      )}
    </div>
  );
}

/** The parts of a split text, in order. Groups are parts too. */
export function PartList({ split }: { split: Split }) {
  const t = useTranslations("regexTester");
  const rows = split.parts.slice(0, SHOWN_ROWS);

  return (
    <div className="flex flex-col gap-2">
      <p data-testid="part-count" className="text-sm font-medium">
        {t("partCount", { count: split.totalParts })}
      </p>
      <ol className="flex flex-col gap-1 text-sm">
        {rows.map((part, i) => (
          <li key={i} className="flex gap-3 border-b pb-1 last:border-0">
            <span className="w-8 shrink-0 text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <Value text={part.text} />
            </span>
            {part.group !== null && (
              <span className="shrink-0 text-muted-foreground">
                {t("group", { number: part.group })}
              </span>
            )}
          </li>
        ))}
      </ol>
      {split.totalParts > rows.length && (
        <p className="text-sm text-muted-foreground">
          {t("moreParts", { shown: rows.length, count: split.totalParts })}
        </p>
      )}
    </div>
  );
}
