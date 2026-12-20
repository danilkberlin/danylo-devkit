import { check, directives, type HeaderCheck, type Headers, joined } from "./check";

const HALF_YEAR = 15_768_000;

/** HSTS, MIME sniffing, framing, referrers, browser features and what the server tells about itself. */
export function securityChecks(headers: Headers): HeaderCheck[] {
  return [
    hsts(headers),
    contentTypeOptions(headers),
    framing(headers),
    referrerPolicy(headers),
    permissionsPolicy(headers),
    ...xssProtection(headers),
    ...disclosure(headers),
  ];
}

function hsts(headers: Headers): HeaderCheck {
  const key = "strict-transport-security";
  const area = "security";
  const value = headers.get(key)?.values[0];
  if (value === undefined) {
    return check(headers, key, {
      id: "hsts",
      area,
      status: "fail",
      title: "Strict-Transport-Security is missing.",
      detail:
        "Without HSTS, a first visit over HTTP can be intercepted and kept on HTTP. Send “Strict-Transport-Security: max-age=31536000; includeSubDomains” over HTTPS.",
      penalty: 20,
    });
  }
  const parts = directives(value, ";");
  const maxAge = parts.get("max-age");
  if (maxAge === undefined || !/^\d+$/.test(maxAge)) {
    return check(headers, key, {
      id: "hsts",
      area,
      status: "fail",
      title: "Strict-Transport-Security has no valid max-age.",
      detail: "Browsers ignore HSTS without a max-age in seconds, such as max-age=31536000.",
      penalty: 20,
    });
  }
  const seconds = Number(maxAge);
  if (seconds === 0) {
    return check(headers, key, {
      id: "hsts",
      area,
      status: "warn",
      title: "Strict-Transport-Security has max-age=0, which turns HSTS off.",
      detail: "Browsers forget the HSTS of this host. Use this only to undo HSTS on purpose.",
      penalty: 15,
    });
  }
  if (seconds < HALF_YEAR) {
    return check(headers, key, {
      id: "hsts",
      area,
      status: "warn",
      title: `Strict-Transport-Security lasts only ${describeSeconds(seconds)}.`,
      detail:
        "Short times leave a gap after each period. Six months or more is usual, and a year is needed for the preload list.",
      penalty: 8,
    });
  }
  const subdomains = parts.has("includesubdomains");
  return check(headers, key, {
    id: "hsts",
    area,
    status: subdomains ? "pass" : "warn",
    title: subdomains
      ? `Strict-Transport-Security is set for ${describeSeconds(seconds)}, with subdomains.`
      : `Strict-Transport-Security is set for ${describeSeconds(seconds)}, but not for subdomains.`,
    detail: subdomains
      ? parts.has("preload")
        ? "It also asks to be on the preload list of browsers."
        : "Add preload, and submit the host to hstspreload.org, to protect even the first visit."
      : "Add includeSubDomains, so that a subdomain over HTTP can't set cookies for this host.",
    penalty: subdomains ? 0 : 3,
  });
}

function contentTypeOptions(headers: Headers): HeaderCheck {
  const key = "x-content-type-options";
  const value = joined(headers, key);
  const ok = value?.trim().toLowerCase() === "nosniff";
  return check(headers, key, {
    id: "content-type-options",
    area: "security",
    status: ok ? "pass" : "fail",
    title: ok
      ? "X-Content-Type-Options is nosniff."
      : value === null
        ? "X-Content-Type-Options is missing."
        : `X-Content-Type-Options is “${value}”, but only nosniff is valid.`,
    detail: ok
      ? "Browsers use the Content-Type as it is."
      : "Without nosniff, browsers may guess the type of a file, and run an uploaded text as a script. Send “X-Content-Type-Options: nosniff”.",
    penalty: ok ? 0 : 10,
  });
}

function framing(headers: Headers): HeaderCheck {
  const csp = joined(headers, "content-security-policy");
  const ancestors = csp && /(?:^|;)\s*frame-ancestors\s+([^;]*)/i.exec(csp)?.[1]?.trim();
  if (ancestors) {
    return check(headers, "content-security-policy", {
      id: "framing",
      area: "security",
      status: "pass",
      title: `Content-Security-Policy says who may frame the page: frame-ancestors ${ancestors}.`,
      detail: "This protects against clickjacking, and takes precedence over X-Frame-Options.",
    });
  }
  const key = "x-frame-options";
  const value = joined(headers, key)?.trim().toUpperCase();
  if (value === "DENY" || value === "SAMEORIGIN") {
    return check(headers, key, {
      id: "framing",
      area: "security",
      status: "pass",
      title: `X-Frame-Options is ${value}.`,
      detail:
        "This protects against clickjacking. The newer way is the CSP directive frame-ancestors.",
    });
  }
  return check(headers, key, {
    id: "framing",
    area: "security",
    status: value?.startsWith("ALLOW-FROM") ? "warn" : "fail",
    title:
      value === undefined
        ? "Nothing says who may show the page in a frame."
        : `X-Frame-Options is “${value}”, which browsers ignore.`,
    detail:
      "Other sites can show the page in an invisible frame and trick users into clicking (clickjacking). Send “Content-Security-Policy: frame-ancestors 'self'” or “X-Frame-Options: DENY”.",
    penalty: value?.startsWith("ALLOW-FROM") ? 8 : 15,
  });
}

const LEAKY_REFERRERS = new Set(["unsafe-url", "no-referrer-when-downgrade"]);
const REFERRER_POLICIES = new Set([
  "no-referrer",
  "no-referrer-when-downgrade",
  "origin",
  "origin-when-cross-origin",
  "same-origin",
  "strict-origin",
  "strict-origin-when-cross-origin",
  "unsafe-url",
]);

function referrerPolicy(headers: Headers): HeaderCheck {
  const key = "referrer-policy";
  const value = joined(headers, key);
  // The last policy that the browser knows counts.
  const policy = value
    ?.split(",")
    .map((part) => part.trim().toLowerCase())
    .findLast((part) => REFERRER_POLICIES.has(part));
  if (value === null) {
    return check(headers, key, {
      id: "referrer-policy",
      area: "security",
      status: "info",
      title: "Referrer-Policy is missing.",
      detail:
        "Browsers then use strict-origin-when-cross-origin, which is a good default. Set it to be sure, also in older browsers.",
    });
  }
  if (policy === undefined) {
    return check(headers, key, {
      id: "referrer-policy",
      area: "security",
      status: "warn",
      title: `Referrer-Policy “${value}” is not a policy that browsers know.`,
      detail: "Browsers ignore it. Use strict-origin-when-cross-origin, or no-referrer.",
      penalty: 5,
    });
  }
  const leaky = LEAKY_REFERRERS.has(policy);
  return check(headers, key, {
    id: "referrer-policy",
    area: "security",
    status: leaky ? "warn" : "pass",
    title: `Referrer-Policy is ${policy}.`,
    detail: leaky
      ? "Other sites get the full address of the page, which can contain tokens or personal data. Use strict-origin-when-cross-origin."
      : "Other sites get at most the origin of the page.",
    penalty: leaky ? 5 : 0,
  });
}

function permissionsPolicy(headers: Headers): HeaderCheck {
  const key = "permissions-policy";
  const value = joined(headers, key);
  if (value === null) {
    return check(headers, key, {
      id: "permissions-policy",
      area: "security",
      status: "warn",
      title: "Permissions-Policy is missing.",
      detail:
        "The page and its frames may ask for the camera, the microphone, the location and other features. Turn off what the site doesn't use, such as “camera=(), microphone=(), geolocation=()”.",
      penalty: 5,
    });
  }
  // The old Feature-Policy syntax, such as `camera 'none'`, has no `=`.
  const valid = value.split(",").every((part) => /^\s*[a-z-]+=(?:\*|\(.*\)|self)\s*$/i.test(part));
  return check(headers, key, {
    id: "permissions-policy",
    area: "security",
    status: valid ? "pass" : "warn",
    title: valid
      ? "Permissions-Policy restricts browser features."
      : "Permissions-Policy has entries that browsers can't read.",
    detail: valid
      ? "Check that it turns off every feature that the site doesn't need."
      : "Each entry is a feature, “=” and a list, such as “camera=()” or “geolocation=(self)”. The syntax of the old Feature-Policy, such as “camera 'none'”, doesn't work here.",
    penalty: valid ? 0 : 5,
  });
}

function xssProtection(headers: Headers): HeaderCheck[] {
  const key = "x-xss-protection";
  const value = joined(headers, key)?.trim();
  if (value === undefined || value === null) return [];
  const off = value === "0";
  return [
    check(headers, key, {
      id: "xss-protection",
      area: "security",
      status: off ? "pass" : "warn",
      title: off ? "X-XSS-Protection turns the old filter off." : `X-XSS-Protection is “${value}”.`,
      detail: off
        ? "This is the advised value: the old filter caused leaks of its own. Browsers have removed it."
        : "The old filter that this turns on could be abused to leak data, and browsers have removed it. Send “0”, or leave the header out, and use a Content-Security-Policy.",
      penalty: off ? 0 : 3,
    }),
  ];
}

function disclosure(headers: Headers): HeaderCheck[] {
  const server = joined(headers, "server");
  const poweredBy = joined(headers, "x-powered-by");
  const checks: HeaderCheck[] = [];
  if (server !== null && /\d/.test(server)) {
    checks.push(
      check(headers, "server", {
        id: "server-version",
        area: "security",
        status: "warn",
        title: `Server tells its version: “${server}”.`,
        detail:
          "Versions help attackers find known weaknesses. Configure the server to send only its name, or nothing.",
        penalty: 3,
      }),
    );
  }
  if (poweredBy !== null) {
    checks.push(
      check(headers, "x-powered-by", {
        id: "powered-by",
        area: "security",
        status: "warn",
        title: `X-Powered-By tells the technology: “${poweredBy}”.`,
        detail:
          "It is not needed, and tells attackers what to try. Most frameworks can turn it off.",
        penalty: 3,
      }),
    );
  }
  return checks;
}

/** Such as “1 year” or “10 minutes”. */
export function describeSeconds(seconds: number): string {
  const units: [number, string][] = [
    [31_536_000, "year"],
    [2_592_000, "month"],
    [86_400, "day"],
    [3_600, "hour"],
    [60, "minute"],
  ];
  for (const [size, unit] of units) {
    if (seconds >= size) {
      const count = Math.floor(seconds / size);
      return `${count} ${unit}${count === 1 ? "" : "s"}`;
    }
  }
  return `${seconds} second${seconds === 1 ? "" : "s"}`;
}
