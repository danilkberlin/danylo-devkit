import type { HttpRequest } from "../model";
import { generateFetch } from "./fetch";
import { generatePython } from "./python";

const GENERATORS = {
  fetch: generateFetch,
  python: generatePython,
} as const satisfies Record<string, (request: HttpRequest) => string>;

/** The languages to write code in. */
export const CODE_TARGETS = Object.keys(GENERATORS) as CodeTarget[];
export type CodeTarget = keyof typeof GENERATORS;

/** Writes code that sends the request. */
export function generateCode(request: HttpRequest, target: CodeTarget): string {
  return GENERATORS[target](request);
}
