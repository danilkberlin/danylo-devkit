import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { decodeJwt, toBase64Url } from "../index";

const encode = (text: string) => toBase64Url(new TextEncoder().encode(text));
const HS256 = '{"alg":"HS256","typ":"JWT"}';

function token(payload: string, header = HS256, signature = "c2ln"): string {
  return `${encode(header)}.${encode(payload)}.${signature}`;
}

function decode(input: string) {
  const result = decodeJwt(input);
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result;
}

function errorOf(input: string) {
  const result = decodeJwt(input);
  if (result.ok) throw new Error("expected an error");
  return result.error;
}

const warningsOf = (input: string) => decode(input).warnings.map(({ code }) => code);

describe("decodeJwt", () => {
  it("decodes the example of RFC 7519, section 3.1", () => {
    const { value, warnings } = decode(
      "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
    );
    expect(value.header.value).toEqual({ typ: "JWT", alg: "HS256" });
    expect(value.payload.value).toEqual({
      iss: "joe",
      exp: 1300819380,
      "http://example.com/is_root": true,
    });
    expect(value.signature).toBe("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
    expect(warnings).toEqual([]);
  });

  it("keeps numbers and text exactly", () => {
    const { payload } = decode(token('{"id":9007199254740993,"name":"Zoë 👋"}')).value;
    expect(payload.json).toBe('{\n  "id": 9007199254740993,\n  "name": "Zoë 👋"\n}');
  });

  it.each(["Bearer ", "bearer  ", "Authorization: Bearer ", "\n  ", "authorization:Bearer\t"])(
    "skips %j in front of the token",
    (prefix) => {
      expect(decode(`${prefix}${token('{"a":1}')}\n`).value.payload.value).toEqual({ a: 1 });
    },
  );

  it("reads any JSON object", () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.jsonValue()), (claims) => {
        const json = JSON.stringify(claims);
        expect(decode(token(json)).value.payload.value).toEqual(JSON.parse(json));
      }),
    );
  });

  it("never throws", () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), fc.string(), (a, b, c) => {
        decodeJwt(`${a}.${b}.${c}`);
        decodeJwt(`${encode(a)}.${encode(b)}.${encode(c)}`);
      }),
    );
  });
});

describe("malformed tokens", () => {
  const valid = token('{"a":1}');
  const header = encode(HS256);

  it.each([
    ["", "empty-input"],
    [" \n", "empty-input"],
    ["Bearer ", "empty-input"],
    ["abcdef", "not-a-jwt"],
    [`${header}.e30`, "missing-part"],
    ["a.b.c.d", "too-many-parts"],
    ["a.b.c.d.e.f", "too-many-parts"],
    [`${header}.a.b.c.d`, "encrypted-token"],
    [".e30.c2ln", "empty-part"],
    [`${header}..c2ln`, "empty-part"],
    [`${header}.e3 0.c2ln`, "whitespace"],
    [`${header}.e30=.c2ln`, "invalid-character"],
    [`${header}.e30.a+b/`, "invalid-character"],
    [`${header}.e30.ab👋`, "invalid-character"],
    [`${header}.e30aa.c2ln`, "incomplete-part"],
    [`${header}.e30.abcde`, "incomplete-part"],
    [`${header}._w.c2ln`, "not-text"],
    [token('{"a":1'), "invalid-json"],
    [token("{}", "hello"), "invalid-json"],
    [token("[1]"), "not-an-object"],
    [token("null"), "not-an-object"],
    [token("{}", '"HS256"'), "not-an-object"],
  ])("explains %j as %s", (input, code) => {
    const error = errorOf(input);
    expect(error.code).toBe(code);
    expect(error.hint).toBeTruthy();
  });

  it("gives the position in the whole input", () => {
    const column = "Bearer ".length + header.length + 1;
    expect(errorOf(`Bearer ${header}.e3*0.c2ln`)).toMatchObject({ line: 1, column: column + 3 });
    expect(errorOf(`\n${header}.e30.c2\nln`)).toMatchObject({
      line: 2,
      column: header.length + 5 + 3,
    });
    expect(errorOf(`Bearer ${token("[]")}`)).toMatchObject({ line: 1, column: column + 1 });
  });

  it("names the damaged part and the problem in its JSON", () => {
    expect(errorOf(token('{"a":1,}')).message).toBe(
      "The payload is not valid JSON. Trailing comma after the last item.",
    );
    expect(errorOf(`e30=.${valid}`.split(".").slice(0, 3).join(".")).message).toBe(
      "“=” is not allowed in the header.",
    );
  });
});

describe("warnings", () => {
  it.each(["none", "None", "NONE"])("warns about alg %s", (alg) => {
    expect(warningsOf(token("{}", `{"alg":"${alg}"}`, ""))).toEqual(["unsigned-token"]);
  });

  it("warns about missing algorithms and signatures", () => {
    expect(warningsOf(token("{}", "{}"))).toEqual(["missing-alg"]);
    expect(warningsOf(token("{}", '{"alg":256}'))).toEqual(["missing-alg"]);
    expect(warningsOf(token("{}", HS256, ""))).toEqual(["missing-signature"]);
  });

  it("warns about duplicate keys, without a position in the token", () => {
    const { warnings } = decode(token('{"sub":"a","sub":"b"}'));
    expect(warnings).toMatchObject([
      { code: "duplicate-key", message: 'Payload: Duplicate key "sub".' },
    ]);
    expect(warnings[0]).not.toHaveProperty("line");
  });

  it("warns about times that are text or milliseconds", () => {
    expect(warningsOf(token('{"exp":"1300819380","iat":null}'))).toEqual([
      "invalid-time",
      "invalid-time",
    ]);
    expect(warningsOf(token('{"exp":1300819380000}'))).toEqual(["time-in-milliseconds"]);
    expect(warningsOf(token('{"exp":1300819380.5}'))).toEqual([]);
  });
});
