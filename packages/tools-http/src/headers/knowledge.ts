export const HEADER_CATEGORIES = [
  "caching",
  "cors",
  "security",
  "content",
  "cookies",
  "connection",
  "info",
] as const;
export type HeaderCategory = (typeof HEADER_CATEGORIES)[number];

/**
 * How a header may be repeated: `list` joins its lines with commas, `each` keeps them apart (as
 * `Set-Cookie`), `once` must not be repeated.
 */
export type HeaderRepeat = "list" | "each" | "once";

export interface HeaderInfo {
  /** The usual spelling. */
  name: string;
  category: HeaderCategory;
  /** What it does, in one or two sentences. */
  description: string;
  repeat: HeaderRepeat;
  /** The page on MDN, or the specification where MDN has none. */
  link: string;
}

const mdn = (name: string) =>
  `https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/${name}`;

type Entry = [name: string, repeat: HeaderRepeat, description: string, link?: string];

const ENTRIES: Record<HeaderCategory, Entry[]> = {
  caching: [
    [
      "Cache-Control",
      "list",
      "Says who may store the response, for how long, and when it has to be checked with the server again.",
    ],
    [
      "Expires",
      "once",
      "The date after which the response is out of date. Cache-Control: max-age takes precedence.",
    ],
    [
      "ETag",
      "once",
      "An identifier of this version of the resource. Clients send it back in If-None-Match to get a short 304 Not Modified if nothing changed.",
    ],
    [
      "Last-Modified",
      "once",
      "When the resource last changed. Clients send it back in If-Modified-Since to check whether their copy is still current.",
    ],
    ["Age", "once", "How many seconds the response has been in a cache, such as a CDN."],
    [
      "Vary",
      "list",
      "The request headers that change the response. Caches keep a separate copy for each combination of their values.",
    ],
    [
      "Pragma",
      "list",
      "An HTTP/1.0 header. Pragma: no-cache is the old form of Cache-Control: no-cache, needed only for very old clients.",
    ],
    [
      "Surrogate-Control",
      "list",
      "Like Cache-Control, but only for CDNs and reverse proxies, which remove it before the response reaches the browser.",
      "https://www.w3.org/TR/edge-arch/",
    ],
    [
      "CDN-Cache-Control",
      "list",
      "Like Cache-Control, but only for CDNs. Browsers ignore it.",
      "https://www.rfc-editor.org/rfc/rfc9213",
    ],
  ],
  cors: [
    [
      "Access-Control-Allow-Origin",
      "once",
      "Which origin may read the response from a script on another site: one origin, or * for any.",
    ],
    [
      "Access-Control-Allow-Credentials",
      "once",
      "Whether scripts on another site may read the response when the request carries cookies or other credentials. Only true is valid.",
    ],
    [
      "Access-Control-Allow-Headers",
      "list",
      "Which request headers a script on another site may send, in the answer to a preflight request.",
    ],
    [
      "Access-Control-Allow-Methods",
      "list",
      "Which methods a script on another site may use, in the answer to a preflight request.",
    ],
    [
      "Access-Control-Expose-Headers",
      "list",
      "Which response headers a script on another site may read, besides the few that are always allowed.",
    ],
    [
      "Access-Control-Max-Age",
      "once",
      "How many seconds the browser may remember the answer to a preflight request.",
    ],
    [
      "Access-Control-Allow-Private-Network",
      "once",
      "Allows a public website to send requests to this server in a private network, after a preflight request.",
      "https://wicg.github.io/private-network-access/",
    ],
    [
      "Timing-Allow-Origin",
      "list",
      "Which origins may see the detailed timing of this resource in the Resource Timing API.",
    ],
  ],
  security: [
    [
      "Strict-Transport-Security",
      "once",
      "Tells browsers to use only HTTPS for this host for a time (HSTS), so that nobody can downgrade a connection to HTTP.",
    ],
    [
      "Content-Security-Policy",
      "each",
      "Restricts where the page may load scripts, styles, images and other resources from. The main defense against cross-site scripting.",
    ],
    [
      "Content-Security-Policy-Report-Only",
      "each",
      "A Content-Security-Policy that is only reported, not enforced, to test a policy before using it.",
    ],
    [
      "X-Content-Type-Options",
      "once",
      "With nosniff, browsers use the Content-Type as it is and don't guess another type, which could turn a file into a script.",
    ],
    [
      "X-Frame-Options",
      "once",
      "Whether other sites may show the page in a frame. The old way to prevent clickjacking; CSP frame-ancestors replaces it.",
    ],
    [
      "Referrer-Policy",
      "list",
      "How much of the page's address the browser sends in the Referer header to other pages and sites.",
    ],
    [
      "Permissions-Policy",
      "list",
      "Which browser features, such as the camera, geolocation or payment, the page and its frames may use.",
    ],
    [
      "Cross-Origin-Opener-Policy",
      "once",
      "Whether pages from other origins that open this page, or that it opens, share a browsing context group with it. Needed for cross-origin isolation.",
    ],
    [
      "Cross-Origin-Embedder-Policy",
      "once",
      "Lets the page load resources from other origins only if they allow it. Needed for cross-origin isolation.",
    ],
    [
      "Cross-Origin-Resource-Policy",
      "once",
      "Which sites may embed this resource, such as an image or a script: the same site, the same origin, or any.",
    ],
    [
      "X-XSS-Protection",
      "once",
      "Controlled an old filter for cross-site scripting that browsers have removed. Only 0, to turn it off, is still advised.",
    ],
    [
      "Clear-Site-Data",
      "list",
      "Tells the browser to delete the cookies, storage or cache of this site, for example after a logout.",
    ],
    [
      "Origin-Agent-Cluster",
      "once",
      "Asks the browser to keep the page in a process of its own origin instead of sharing it with its whole site.",
    ],
    [
      "X-Permitted-Cross-Domain-Policies",
      "once",
      "Whether Adobe Flash and PDF clients may load data from this site. Only matters for old clients.",
      "https://owasp.org/www-project-secure-headers/#x-permitted-cross-domain-policies",
    ],
    [
      "Reporting-Endpoints",
      "list",
      "Names the addresses where the browser sends reports, for example about violations of the Content-Security-Policy.",
    ],
    [
      "NEL",
      "once",
      "Network Error Logging: asks the browser to report failed connections to an address from Report-To.",
      "https://www.w3.org/TR/network-error-logging/",
    ],
  ],
  content: [
    [
      "Content-Type",
      "once",
      "The media type of the body, such as text/html or application/json, often with its character set.",
    ],
    ["Content-Length", "once", "The size of the body in bytes."],
    [
      "Content-Encoding",
      "list",
      "How the body is compressed, such as gzip, br or zstd. The client decompresses it.",
    ],
    ["Content-Language", "list", "The language of the content, for the people who read it."],
    [
      "Content-Disposition",
      "once",
      "Whether the browser shows the body or downloads it as a file, and the name of that file.",
    ],
    [
      "Content-Range",
      "once",
      "Which part of the resource the body is, in a 206 Partial Content response.",
    ],
    ["Content-Location", "once", "Another address of the content in the body."],
    [
      "Accept-Ranges",
      "list",
      "Whether the server can send parts of the resource, so that downloads can resume: bytes or none.",
    ],
    [
      "Transfer-Encoding",
      "list",
      "How the body is sent in HTTP/1.1, such as chunked when its size is not known in advance.",
    ],
    [
      "Location",
      "once",
      "Where to go instead: the target of a redirect, or the address of a resource that was just created.",
    ],
    [
      "Link",
      "list",
      "Links to related resources, such as the next page of results, or resources to preload.",
    ],
    [
      "Allow",
      "list",
      "The methods that the resource supports. Required in a 405 Method Not Allowed response.",
    ],
    [
      "Retry-After",
      "once",
      "How long to wait before trying again, after a 503 Service Unavailable or 429 Too Many Requests.",
    ],
  ],
  cookies: [
    [
      "Set-Cookie",
      "each",
      "Stores a cookie in the browser. Its attributes say for how long, for which paths, and whether scripts and other sites may use it.",
    ],
  ],
  connection: [
    [
      "Connection",
      "list",
      "Options for this HTTP/1.1 connection, such as keep-alive or close. HTTP/2 and HTTP/3 forbid it.",
    ],
    [
      "Keep-Alive",
      "list",
      "How long an idle HTTP/1.1 connection stays open, and how many requests it may carry.",
    ],
    [
      "Alt-Svc",
      "list",
      "Another way to reach the same server, such as HTTP/3 on a UDP port. Browsers switch to it for later requests.",
    ],
    [
      "Upgrade",
      "list",
      "The protocol to switch to on this connection, such as websocket, with the status 101 Switching Protocols.",
    ],
    ["Date", "once", "When the server made the response."],
  ],
  info: [
    [
      "Server",
      "once",
      "The software of the server. Product names and versions help attackers find known weaknesses.",
    ],
    [
      "X-Powered-By",
      "once",
      "The framework or language of the application. Like Server, it tells attackers what to try, and can be removed.",
    ],
    ["Via", "list", "The proxies and CDNs that the response passed on its way."],
    [
      "Server-Timing",
      "list",
      "How long parts of the server's work took, such as database queries. Browsers show it in their developer tools.",
    ],
    [
      "X-Request-Id",
      "once",
      "An identifier of the request, to find it in the server's logs.",
      "https://http.dev/x-request-id",
    ],
    [
      "WWW-Authenticate",
      "each",
      "How to authenticate, sent with 401 Unauthorized, such as Basic or Bearer.",
    ],
    [
      "X-Robots-Tag",
      "list",
      "Tells search engines whether to index the resource and follow its links, like a robots meta tag.",
    ],
    [
      "Accept-CH",
      "list",
      "The client hints, such as the device memory or the platform, that the browser should send in later requests.",
    ],
    [
      "Report-To",
      "list",
      "The older way to name the addresses for reports, replaced by Reporting-Endpoints.",
    ],
  ],
};

/** All known headers, by their name in lower case. */
export const HEADER_INFO: ReadonlyMap<string, HeaderInfo> = new Map(
  Object.entries(ENTRIES).flatMap(([category, entries]) =>
    entries.map(([name, repeat, description, link]): [string, HeaderInfo] => [
      name.toLowerCase(),
      { name, category: category as HeaderCategory, description, repeat, link: link ?? mdn(name) },
    ]),
  ),
);

/** What is known about a header, by its name in any case. */
export function findHeaderInfo(name: string): HeaderInfo | null {
  return HEADER_INFO.get(name.toLowerCase()) ?? null;
}
