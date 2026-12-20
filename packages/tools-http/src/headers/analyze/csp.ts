import { check, type HeaderCheck, type Headers } from "./check";

/** A Content-Security-Policy as directives and their sources, names in lower case. */
export type Policy = Map<string, string[]>;

/** Reads one policy. Of repeated directives, the first counts, as in browsers. */
export function parsePolicy(value: string): Policy {
  const policy: Policy = new Map();
  for (const part of value.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (!name) continue;
    const key = name.toLowerCase();
    if (!policy.has(key)) policy.set(key, sources);
  }
  return policy;
}

const KEY = "content-security-policy";
const UNSAFE_HOSTS = new Set(["*", "http:", "https:", "data:", "blob:"]);

/** Whether a policy can be bypassed easily, by directive. Not a full audit of the policy. */
export function cspChecks(headers: Headers): HeaderCheck[] {
  const group = headers.get(KEY);
  const area = "security";
  if (!group) {
    const reportOnly = headers.has(`${KEY}-report-only`);
    return [
      check(headers, reportOnly ? `${KEY}-report-only` : KEY, {
        id: "csp",
        area,
        status: "fail",
        title: reportOnly
          ? "Content-Security-Policy is only reported, not enforced."
          : "Content-Security-Policy is missing.",
        detail: reportOnly
          ? "Report-Only shows what a policy would block, but blocks nothing. Send it as Content-Security-Policy once the reports are clean."
          : "A policy limits where scripts may come from, the main defense against cross-site scripting. Start with “default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'”.",
        penalty: 25,
      }),
    ];
  }

  const policy = parsePolicy(group.values[0] as string);
  const checks: HeaderCheck[] = [];
  const add = (
    id: string,
    status: HeaderCheck["status"],
    title: string,
    detail: string,
    penalty: number,
  ) => {
    checks.push(check(headers, KEY, { id, area, status, title, detail, penalty }));
  };
  if (group.values.length > 1) {
    add(
      "csp-several",
      "info",
      `There are ${group.values.length} policies. Each of them is enforced; this checks the first.`,
      "A resource loads only if every policy allows it.",
      0,
    );
  }

  const scripts = policy.get("script-src") ?? policy.get("default-src");
  const scriptsFrom = policy.has("script-src") ? "script-src" : "default-src";
  if (!scripts) {
    add(
      "csp-scripts",
      "fail",
      "The policy doesn't restrict scripts: it has neither script-src nor default-src.",
      "Scripts may then come from anywhere. Add “default-src 'self'” or a script-src.",
      15,
    );
  } else {
    const lower = scripts.map((source) => source.toLowerCase());
    const hasNonce = lower.some((source) => /^'(?:nonce|sha256|sha384|sha512)-/.test(source));
    const strict = lower.includes("'strict-dynamic'");
    if (lower.includes("'unsafe-inline'") && !hasNonce) {
      add(
        "csp-unsafe-inline",
        "warn",
        `${scriptsFrom} allows 'unsafe-inline'.`,
        "Any inline script runs, also one that an attacker injected, so the policy barely helps against cross-site scripting. Use nonces or hashes instead.",
        8,
      );
    }
    if (lower.includes("'unsafe-eval'")) {
      add(
        "csp-unsafe-eval",
        "warn",
        `${scriptsFrom} allows 'unsafe-eval'.`,
        "Scripts may turn text into code with eval() and similar functions. Remove it, unless a library really needs it.",
        4,
      );
    }
    const wide = lower.filter((source) => UNSAFE_HOSTS.has(source));
    if (wide.length > 0 && !strict) {
      add(
        "csp-wildcard",
        "fail",
        `${scriptsFrom} allows scripts from ${wide.map((source) => `“${source}”`).join(", ")}.`,
        "An attacker can host a script at such a source. Name the hosts, or use nonces with 'strict-dynamic'.",
        10,
      );
    }
    if (checks.every(({ status }) => status === "info")) {
      add(
        "csp-scripts",
        "pass",
        `${scriptsFrom} limits where scripts may come from.`,
        hasNonce
          ? "It uses nonces or hashes, the strongest form."
          : "Check that each allowed host serves only scripts that you trust.",
        0,
      );
    }
  }

  const objects = policy.get("object-src") ?? policy.get("default-src");
  if (!objects?.some((source) => source.toLowerCase() === "'none'")) {
    add(
      "csp-object-src",
      "warn",
      "The policy allows plugins: object-src is not 'none'.",
      "Plugin content such as <object> and <embed> can run scripts. Add “object-src 'none'”.",
      3,
    );
  }
  if (!policy.has("base-uri")) {
    add(
      "csp-base-uri",
      "warn",
      "The policy has no base-uri.",
      "An injected <base> tag could make relative script addresses point to another host, even with nonces. Add “base-uri 'self'” or “base-uri 'none'”.",
      3,
    );
  }
  return checks;
}
