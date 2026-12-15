import type { useTranslations } from "next-intl";

import { type Comparison, isDifference, type Side, SIDES } from "./compare-files";

/** The differences as Markdown, to pass on. It has the names of variables, but never values. */
export function writeReport(
  { rows, duplicates }: Comparison,
  files: Record<Side, string>,
  t: ReturnType<typeof useTranslations<"envDiff">>,
): string {
  const namesOf = (status: string) =>
    rows.filter((row) => row.status === status).map(({ name }) => `\`${name}\``);
  const duplicatesOf = (side: Side) =>
    duplicates[side].map(({ name, lines }) =>
      t("reportDuplicate", { name: `\`${name}\``, lines: lines.join(", ") }),
    );

  const sections = [
    { title: t("reportMissing", { file: files.right }), items: namesOf("missing") },
    { title: t("reportExtra", { file: files.right }), items: namesOf("extra") },
    { title: t("reportDifferent"), items: namesOf("different") },
    ...SIDES.map((side) => ({
      title: t("reportDuplicates", { file: files[side] }),
      items: duplicatesOf(side),
    })),
  ].filter(({ items }) => items.length > 0);

  return [
    `# ${t("reportTitle")}`,
    t("reportFiles", { left: files.left, right: files.right }),
    ...sections.map(
      ({ title, items }) =>
        `## ${title} (${items.length})\n\n${items.map((item) => `- ${item}`).join("\n")}`,
    ),
    ...(rows.some(({ status }) => isDifference(status)) ? [] : [t("noNameDifferences")]),
  ]
    .join("\n\n")
    .concat("\n");
}
