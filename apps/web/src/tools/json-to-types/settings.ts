import type { JavaOptions, NamingConvention, TypeScriptOptions } from "@devkit/tools-json";

import { createToolSettings } from "@/lib/tool-settings";

export const TARGETS = ["typescript", "zod", "python", "php", "java"] as const;
export type Target = (typeof TARGETS)[number];

export const DECLARATIONS = ["interface", "type"] as const;

export const JAVA_STYLES = ["record", "class"] as const;

/** For languages in which properties can have other names than the keys. */
export const NAMINGS = ["snake", "camel"] as const satisfies readonly NamingConvention[];
export type Naming = (typeof NAMINGS)[number];

export interface Settings extends Required<TypeScriptOptions> {
  target: Target;
  nullAsMissing: boolean;
  /** One for each language, because each has its own usual style. */
  pythonNaming: Naming;
  phpNaming: Naming;
  javaStyle: Required<JavaOptions>["style"];
  jackson: boolean;
}

const isNaming = (value: unknown) => NAMINGS.some((naming) => naming === value);

/** The name of the root type is not saved: it can say something about the user's data. */
export const settingsStore = createToolSettings<Settings>(
  "json-to-types",
  {
    target: "typescript",
    declaration: "interface",
    exported: true,
    nullAsMissing: false,
    pythonNaming: "snake",
    phpNaming: "camel",
    javaStyle: "record",
    jackson: true,
  },
  {
    target: (value) => TARGETS.some((target) => target === value),
    declaration: (value) => DECLARATIONS.some((declaration) => declaration === value),
    exported: (value) => typeof value === "boolean",
    nullAsMissing: (value) => typeof value === "boolean",
    pythonNaming: isNaming,
    phpNaming: isNaming,
    javaStyle: (value) => JAVA_STYLES.some((style) => style === value),
    jackson: (value) => typeof value === "boolean",
  },
);
