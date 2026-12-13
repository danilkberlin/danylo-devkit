import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";
import { formatJson } from "@devkit/tools-json";

import { fromBase64Url } from "../encoding/base64url";

/** The header or the payload. */
export interface JwtPart {
  /** As it is in the token, in base64url. */
  encoded: string;
  /** Formatted JSON, with all numbers and strings exactly as in the token. */
  json: string;
  value: Readonly<Record<string, unknown>>;
}

export interface Jwt {
  header: JwtPart;
  payload: JwtPart;
  /** In base64url. Empty when the token isn't signed. */
  signature: string;
}

type PartName = "header" | "payload" | "signature";

/** Claims and header fields that are times, in seconds since 1970. */
export const TIME_CLAIMS: readonly string[] = ["exp", "nbf", "iat", "auth_time", "updated_at"];

/** Times after this, in the year 5138, are more likely to be milliseconds. */
const MAX_PLAUSIBLE_SECONDS = 100_000_000_000;

/**
 * Reads a JWT. It does not check the signature: anyone can write a token that decodes.
 * A leading `Bearer` or `Authorization: Bearer` is skipped.
 */
export function decodeJwt(input: string): Result<Jwt> {
  const start = /^\s*(?:authorization:\s*)?(?:bearer\s+)?/i.exec(input)?.[0].length ?? 0;
  const token = input.slice(start).trimEnd();
  if (token === "") {
    return err({
      code: "empty-input",
      message: "There is no token to read.",
      hint: "Paste a JWT first. It has three parts separated by dots.",
    });
  }

  const parts = token.split(".");
  const [header = "", payload = "", signature = ""] = parts;
  if (parts.length !== 3) return wrongPartCount(parts);

  const payloadStart = start + header.length + 1;
  const checked =
    checkEncoding(input, "header", header, start) ??
    checkEncoding(input, "payload", payload, payloadStart) ??
    checkEncoding(input, "signature", signature, payloadStart + payload.length + 1);
  if (checked) return err(checked);

  const decodedHeader = decodePart("header", header, positionAt(input, start));
  if (!decodedHeader.ok) return decodedHeader;
  const decodedPayload = decodePart("payload", payload, positionAt(input, payloadStart));
  if (!decodedPayload.ok) return decodedPayload;

  return ok({ header: decodedHeader.value, payload: decodedPayload.value, signature }, [
    ...decodedHeader.warnings,
    ...decodedPayload.warnings,
    ...signatureWarnings(decodedHeader.value.value, signature),
    ...timeWarnings(decodedPayload.value.value),
  ]);
}

function wrongPartCount(parts: readonly string[]): Result<never> {
  if (parts.length === 5) {
    return err({
      code: "encrypted-token",
      message: "This is an encrypted token (JWE), not a signed one.",
      hint: "Its content can only be read with the key of the recipient. This tool reads signed tokens.",
    });
  }
  if (parts.length === 2) {
    return err({
      code: "missing-part",
      message: "The token has two parts instead of three.",
      hint: "The signature is missing. A token without a signature still ends with a dot.",
    });
  }
  if (parts.length === 1) {
    return err({
      code: "not-a-jwt",
      message: "This is not a JWT: it has no dots.",
      hint: "A JWT has three parts separated by dots. Opaque access tokens can't be decoded.",
    });
  }
  return err({
    code: "too-many-parts",
    message: `The token has ${parts.length} parts instead of three.`,
    hint: "Check that you copied exactly one token.",
  });
}

/** The first character or length that base64url doesn't allow. */
function checkEncoding(
  input: string,
  name: PartName,
  part: string,
  start: number,
): Omit<ToolError, "severity"> | undefined {
  if (part === "" && name !== "signature") {
    return {
      code: "empty-part",
      message: `The ${name} is empty.`,
      hint: "Check that you copied the whole token.",
      ...positionAt(input, start),
    };
  }

  const offset = part.search(/[^\w-]/);
  if (offset !== -1) {
    const position = positionAt(input, start + offset);
    const char = String.fromCodePoint(part.codePointAt(offset) ?? 0xfffd);
    if (/\s/.test(char)) {
      return {
        code: "whitespace",
        message: `There is a space or line break in the ${name}.`,
        hint: "Remove it. It often comes from copying out of a terminal or an email.",
        ...position,
      };
    }
    return {
      code: "invalid-character",
      message: `“${char}” is not allowed in the ${name}.`,
      hint: "+/=".includes(char)
        ? "Tokens use base64url: - instead of +, _ instead of /, and no = at the end."
        : "Tokens only contain letters, digits, - and _, and dots between the parts.",
      ...position,
    };
  }

  if (part.length % 4 === 1) {
    return {
      code: "incomplete-part",
      message: `The ${name} has an impossible length.`,
      hint: "At least one character is missing or too many. Copy the token again.",
      ...positionAt(input, start),
    };
  }
  return undefined;
}

function decodePart(
  name: "header" | "payload",
  encoded: string,
  position: { line: number; column: number },
): Result<JwtPart> {
  let text: string;
  try {
    // `ignoreBOM` keeps a byte order mark, so that the JSON reader decides about it.
    const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    text = decoder.decode(fromBase64Url(encoded) ?? undefined);
  } catch {
    return err({
      code: "not-text",
      message: `The ${name} doesn't contain text.`,
      hint: "It must be JSON in UTF-8. Check that this is a JWT and that it was copied completely.",
      ...position,
    });
  }

  const formatted = formatJson(text);
  if (!formatted.ok) {
    return err({
      code: "invalid-json",
      message: `The ${name} is not valid JSON. ${formatted.error.message}`,
      hint: "The token is damaged, or the program that made it has a bug.",
      ...position,
    });
  }
  const value: unknown = JSON.parse(formatted.value);
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return err({
      code: "not-an-object",
      message: `The ${name} is JSON, but not an object.`,
      hint: 'A JWT contains objects such as {"sub":"123"}.',
      ...position,
    });
  }
  return ok(
    { encoded, json: formatted.value, value: value as Record<string, unknown> },
    // Their positions are in the JSON, not in the token.
    formatted.warnings.map(({ code, message, severity }) => ({
      code,
      message: `${name === "header" ? "Header" : "Payload"}: ${message}`,
      hint: "Programs may disagree about which of the two values counts.",
      severity,
    })),
  );
}

function signatureWarnings(header: JwtPart["value"], signature: string): ToolError[] {
  const { alg } = header;
  if (typeof alg !== "string" || alg === "") {
    return [
      {
        code: "missing-alg",
        message: "The header doesn't name the signature algorithm.",
        hint: "Every JWT needs “alg” in its header. Most libraries reject this token.",
        severity: "warning",
      },
    ];
  }
  // Attackers also try spellings such as “None”.
  if (alg.toLowerCase() === "none") {
    return [
      {
        code: "unsigned-token",
        message: "This token is not signed (alg: none).",
        hint: "Anyone can write or change it. Servers must not accept it.",
        severity: "warning",
      },
    ];
  }
  if (signature === "") {
    return [
      {
        code: "missing-signature",
        message: `The header promises a signature (${alg}), but there is none.`,
        hint: "It was removed or not copied. Servers must not accept this token.",
        severity: "warning",
      },
    ];
  }
  return [];
}

function timeWarnings(payload: JwtPart["value"]): ToolError[] {
  return TIME_CLAIMS.flatMap((name): ToolError[] => {
    const value = Object.hasOwn(payload, name) ? payload[name] : undefined;
    if (value === undefined) return [];
    if (typeof value !== "number") {
      return [
        {
          code: "invalid-time",
          message: `“${name}” is not a number.`,
          hint: "Times in a JWT are numbers: seconds since 1970, without quotes.",
          severity: "warning",
        },
      ];
    }
    if (Math.abs(value) > MAX_PLAUSIBLE_SECONDS) {
      return [
        {
          code: "time-in-milliseconds",
          message: `“${name}” seems to be in milliseconds.`,
          hint: "Times in a JWT are in seconds. Read as seconds, this one is thousands of years away.",
          severity: "warning",
        },
      ];
    }
    return [];
  });
}
