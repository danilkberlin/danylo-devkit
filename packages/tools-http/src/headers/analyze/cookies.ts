import { directives, type HeaderCheck, type Headers } from "./check";

/** Secure, HttpOnly and SameSite of each cookie. */
export function cookieChecks(headers: Headers): HeaderCheck[] {
  const group = headers.get("set-cookie");
  if (!group) return [];
  return group.values.map((value, i) => {
    const [pair = "", ...rest] = value.split(";");
    const name = pair.split("=")[0]?.trim() || "(no name)";
    const attributes = directives(rest.join(";"), ";");
    const secure = attributes.has("secure");
    const httpOnly = attributes.has("httponly");
    const sameSite = attributes.get("samesite")?.toLowerCase();
    const missing = [
      !secure && "Secure",
      !httpOnly && "HttpOnly",
      sameSite === undefined && "SameSite",
    ].filter((item): item is string => typeof item === "string");

    const base = {
      id: "cookie",
      area: "security" as const,
      header: group.name,
      line: group.lines[i] ?? null,
    };
    if (sameSite === "none" && !secure) {
      return {
        ...base,
        status: "fail" as const,
        title: `Cookie “${name}” has SameSite=None without Secure.`,
        detail: "Browsers refuse such a cookie. Add Secure.",
        penalty: 10,
      };
    }
    if (missing.length === 0) {
      return {
        ...base,
        status: "pass" as const,
        title: `Cookie “${name}” is Secure and HttpOnly, with SameSite=${sameSite}.`,
        detail: "Scripts can't read it, and it is sent only over HTTPS.",
        penalty: 0,
      };
    }
    const serious = !secure || !httpOnly;
    return {
      ...base,
      status: serious ? ("warn" as const) : ("info" as const),
      title: `Cookie “${name}” has no ${missing.join(", ")}.`,
      detail: [
        !secure && "Without Secure, it is also sent over plain HTTP.",
        !httpOnly &&
          "Without HttpOnly, scripts can read it, also injected ones; leave it out only if your own scripts need the cookie.",
        sameSite === undefined &&
          "Without SameSite, browsers use Lax; set it to say what you mean.",
      ]
        .filter(Boolean)
        .join(" "),
      penalty: serious ? 5 : 0,
    };
  });
}
