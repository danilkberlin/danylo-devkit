import type { Page, Request } from "@playwright/test";

/** Unlikely to appear by accident, and the same after percent-encoding. */
export const MARKER = "dkmarker7f3a9c";

/**
 * The parts of the marker's Base64 that are the same whatever is around it: a character
 * of Base64 depends on up to three bytes, so there is one form for each position.
 */
function base64Forms(text: string): string[] {
  return [0, 1, 2].map((before) => {
    const encoded = Buffer.from(" ".repeat(before) + text).toString("base64");
    const bytes = before + text.length;
    return encoded.slice(Math.ceil((before * 8) / 6), Math.floor((bytes * 8) / 6));
  });
}

const FORMS = [...base64Forms(MARKER), ...base64Forms(MARKER.toUpperCase())];
const HEX = Buffer.from(MARKER).toString("hex");

/** Whether the text contains the marker: plain, percent-encoded, in hex or in Base64. */
export function containsMarker(text: string): boolean {
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    // Not percent-encoded.
  }
  return [text, decoded].some((version) => {
    const lower = version.toLowerCase();
    return (
      lower.includes(MARKER) || lower.includes(HEX) || FORMS.some((form) => version.includes(form))
    );
  });
}

/** Watches everything the page sends, also from workers. Start it before opening the page. */
export function watchNetwork(page: Page): () => Promise<string[]> {
  const requests: Request[] = [];
  const problems: string[] = [];

  page.context().on("request", (request) => requests.push(request));
  page.on("websocket", (socket) => problems.push(`opens a WebSocket: ${socket.url()}`));

  /** What a tool that runs in the browser must not do. Empty when all is well. */
  return async () => {
    const { origin } = new URL(page.url());
    for (const request of requests) {
      const name = `${request.method()} ${request.url()}`;
      // Data and blob URLs stay in the browser.
      if (!/^https?:/.test(request.url())) continue;
      const headers = await request.allHeaders().catch(() => request.headers());
      const body = request.postDataBuffer()?.toString("latin1") ?? "";

      if ([request.url(), JSON.stringify(headers), body].some(containsMarker)) {
        problems.push(`sends the input: ${name}`);
      }
      if (new URL(request.url()).origin !== origin) problems.push(`calls another site: ${name}`);
      // Next.js prefetches pages with HEAD. Neither has a body.
      if (!["GET", "HEAD"].includes(request.method())) problems.push(`sends data: ${name}`);
    }
    return problems;
  };
}
