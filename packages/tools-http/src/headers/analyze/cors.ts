import { check, type HeaderCheck, type Headers, joined } from "./check";

const ORIGIN = "access-control-allow-origin";

/** Whether the CORS headers fit together. Not whether the right origins are allowed. */
export function corsChecks(headers: Headers): HeaderCheck[] {
  const area = "cors";
  const origin = joined(headers, ORIGIN)?.trim();
  const credentials = joined(headers, "access-control-allow-credentials")?.trim();
  if (origin === undefined || origin === null) {
    return [
      check(headers, ORIGIN, {
        id: "cors",
        area,
        status: "info",
        title: "The response has no CORS headers.",
        detail:
          "Only pages of the same origin can read it from a script. That is right unless other sites should use this API.",
      }),
    ];
  }

  const checks: HeaderCheck[] = [];
  const add = (
    key: string,
    id: string,
    status: HeaderCheck["status"],
    title: string,
    detail: string,
    penalty = 0,
  ) => {
    checks.push(check(headers, key, { id, area, status, title, detail, penalty }));
  };
  const withCredentials = credentials?.toLowerCase() === "true";

  if (origin.includes(",") || origin.includes(" ")) {
    add(
      ORIGIN,
      "cors-origin",
      "fail",
      "Access-Control-Allow-Origin has several origins.",
      "It may name only one origin, or *. To allow several, compare the Origin of the request with a list and send back the one that matches.",
      15,
    );
  } else if (origin.toLowerCase() === "null") {
    add(
      ORIGIN,
      "cors-origin",
      "fail",
      "Access-Control-Allow-Origin is “null”.",
      "Sandboxed frames and local files have the origin null, and any site can make one. Name the origin that may read the response.",
      20,
    );
  } else if (origin === "*") {
    if (withCredentials) {
      add(
        ORIGIN,
        "cors-origin",
        "fail",
        "Access-Control-Allow-Origin is * together with Allow-Credentials: true.",
        "Browsers refuse this combination, so requests with cookies fail. Send the origin of the request instead of *, and Vary: Origin.",
        10,
      );
    } else {
      add(
        ORIGIN,
        "cors-origin",
        "info",
        "Any site may read the response: Access-Control-Allow-Origin is *.",
        "That is fine for public data without cookies. Don't use it for anything that depends on who asks.",
      );
    }
  } else {
    add(
      ORIGIN,
      "cors-origin",
      "pass",
      `Only ${origin} may read the response from another site.`,
      withCredentials ? "Requests may carry cookies." : "Requests with cookies can't read it.",
    );
    const vary = joined(headers, "vary")?.toLowerCase() ?? "";
    if (!/(?:^|,)\s*(?:origin|\*)\s*(?:,|$)/.test(vary)) {
      add(
        "vary",
        "cors-vary",
        "warn",
        "Access-Control-Allow-Origin names an origin, but Vary doesn't include Origin.",
        "If the server picks the origin per request, a cache may give one site the answer meant for another. Add “Vary: Origin”.",
        5,
      );
    }
  }

  if (credentials !== undefined && credentials !== null && !withCredentials) {
    add(
      "access-control-allow-credentials",
      "cors-credentials",
      "warn",
      `Access-Control-Allow-Credentials is “${credentials}”.`,
      "Only “true” has a meaning. To refuse credentials, leave the header out.",
      3,
    );
  }
  if (withCredentials) {
    for (const key of [
      "access-control-allow-headers",
      "access-control-allow-methods",
      "access-control-expose-headers",
    ]) {
      const value = joined(headers, key);
      if (value?.split(",").some((part) => part.trim() === "*")) {
        const name = headers.get(key)?.name ?? key;
        add(
          key,
          "cors-wildcard",
          "warn",
          `${name} has *, but requests with credentials read it as the name “*”.`,
          "With Allow-Credentials: true, list the names.",
          3,
        );
      }
    }
  }
  return checks;
}
