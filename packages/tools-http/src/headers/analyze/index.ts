import { groupHeaders, type ParsedHeaders } from "../parse";
import type { HeaderCheck } from "./check";
import { cookieChecks } from "./cookies";
import { cspChecks } from "./csp";
import { securityChecks } from "./security";

export interface HeaderAnalysis {
  checks: HeaderCheck[];
  /**
   * From 0 to 100: 100 minus the penalties of the checks. It points at what to look at; it is not a security audit.
   */
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
}

/** Checks caching, CORS and security headers, and gives an indicative score. */
export function analyzeHeaders({ headers }: ParsedHeaders): HeaderAnalysis {
  const byKey = new Map(groupHeaders(headers).map((group) => [group.key, group]));
  const [hsts, ...security] = securityChecks(byKey);
  const checks = [
    ...(hsts ? [hsts] : []),
    ...cspChecks(byKey),
    ...security,
    ...cookieChecks(byKey),
  ];
  const penalties = checks.reduce((sum, { penalty }) => sum + penalty, 0);
  const score = Math.max(0, 100 - penalties);
  return { checks, score, grade: gradeOf(score) };
}

function gradeOf(score: number): HeaderAnalysis["grade"] {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 40) return "D";
  return "F";
}

export type { CheckArea, CheckStatus, HeaderCheck } from "./check";
