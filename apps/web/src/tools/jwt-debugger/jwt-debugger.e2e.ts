import { expect, type Page, test } from "@playwright/test";

const PATH = "/tools/jwt-debugger";
const token = (page: Page) => page.getByRole("textbox", { name: "JWT", exact: true });
const result = (page: Page) => page.getByRole("tabpanel", { name: /^(Decode|Verify)$/ });

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const makeToken = (payload: object, header: object = { alg: "HS256" }, signature = "c2ln") =>
  `${encode(header)}.${encode(payload)}.${signature}`;

/** On small screens, the token and the result are behind tabs. */
async function showPane(page: Page, name: "Token" | "Result"): Promise<void> {
  const tab = page.getByRole("tab", { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

async function enter(page: Page, text: string): Promise<void> {
  await showPane(page, "Token");
  await token(page).fill(text);
  // `fill` returns before the editor has told the app about the text.
  await expect(page.getByRole("button", { name: "Reset" })).toBeEnabled();
  await showPane(page, "Result");
}

/** A token signed by the browser itself, with its public key. */
function signInBrowser(page: Page, alg: "RS256" | "ES256") {
  return page.evaluate(async (name) => {
    const toBase64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
    const toBase64Url = (base64: string) =>
      base64.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
    const pair =
      name === "ES256"
        ? await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
            "sign",
            "verify",
          ])
        : await crypto.subtle.generateKey(
            {
              name: "RSASSA-PKCS1-v1_5",
              hash: "SHA-256",
              modulusLength: 2048,
              publicExponent: new Uint8Array([1, 0, 1]),
            },
            true,
            ["sign", "verify"],
          );
    const content = [{ alg: name }, { sub: "1" }]
      .map((part) => toBase64Url(btoa(JSON.stringify(part))))
      .join(".");
    const signature = await crypto.subtle.sign(
      name === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5",
      pair.privateKey,
      new TextEncoder().encode(content),
    );
    const spki = toBase64(await crypto.subtle.exportKey("spki", pair.publicKey));
    return {
      token: `${content}.${toBase64Url(toBase64(signature))}`,
      pem: `-----BEGIN PUBLIC KEY-----\n${spki}\n-----END PUBLIC KEY-----`,
      jwk: JSON.stringify(await crypto.subtle.exportKey("jwk", pair.publicKey)),
    };
  }, alg);
}

test.beforeEach(async ({ page }) => {
  await page.goto(PATH);
});

test("decodes a token without calling it verified", async ({ page }) => {
  await expect(page).toHaveTitle("JWT Debugger · Danylo DevKit");
  await enter(page, `Bearer ${makeToken({ sub: "user-1", exp: 1_300_819_380 })}`);

  await expect(result(page).getByText("Expired", { exact: true })).toBeVisible();
  await expect(result(page).getByText(/^Expired .*ago$/)).toBeVisible();
  await expect(result(page).getByRole("row", { name: /^sub/ })).toContainText("user-1");
  await expect(result(page).getByText(/^Decoded, not verified\./)).toBeVisible();
  await expect(page.getByText("The signature matches")).toBeHidden();
});

test("verifies the sample with the keyboard, and only exactly that token", async ({ page }) => {
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(result(page).getByText("Not expired")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByText("The signature matches")).toBeVisible();

  await page.getByRole("textbox", { name: "Shared secret" }).fill("wrong");
  await expect(page.getByText("The signature matches")).toBeHidden();
  await page.getByRole("button", { name: "Verify signature" }).click();
  await expect(page.getByText("The signature does not match")).toBeVisible();
  await expect(page.getByText(/^Warning: The secret is too short for HS256/)).toBeVisible();

  await enter(page, makeToken({ sub: "someone-else" }));
  await expect(page.getByText("The signature does not match")).toBeHidden();
});

for (const alg of ["RS256", "ES256"] as const) {
  test(`verifies ${alg} with PEM and JWK`, async ({ page }) => {
    const signed = await signInBrowser(page, alg);
    await enter(page, signed.token);
    await page.getByRole("tab", { name: "Verify" }).click();

    for (const key of [signed.pem, signed.jwk]) {
      await page.getByRole("textbox", { name: "Public key" }).fill(key);
      await expect(page.getByText("The signature matches")).toBeHidden();
      await page.getByRole("button", { name: "Verify signature" }).click();
      await expect(page.getByText("The signature matches")).toBeVisible();
    }
  });
}

test("explains a damaged token and jumps to the problem", async ({ page }) => {
  await enter(page, "eyJhbGciOiJIUzI1NiJ9.e30=.c2ln");
  await expect(page.getByText("“=” is not allowed in the payload.")).toBeVisible();
  await expect(result(page)).toContainText("The decoded token appears here.");

  await page.getByRole("button", { name: "Line 1, column 25" }).click();
  await expect(token(page)).toBeFocused();
  await page.keyboard.press("Delete");
  await expect(page.getByText("“=” is not allowed in the payload.")).toBeHidden();
});

test("warns about unsigned tokens", async ({ page }) => {
  await enter(page, makeToken({ admin: true }, { alg: "none" }, ""));
  await expect(page.getByText("This token is not signed (alg: none).")).toBeVisible();

  await page.getByRole("tab", { name: "Verify" }).click();
  await page.getByRole("button", { name: "Verify signature" }).click();
  await expect(page.getByText(/there is nothing to verify/)).toBeVisible();
});

test("sends and saves neither the token nor the key", async ({ page }) => {
  const marker = "dk-marker-5f1c";
  const jwt = makeToken({ sub: marker });
  const requests: string[] = [];
  page.on("request", (request) => {
    const headers = JSON.stringify(request.headers());
    requests.push(`${request.url()}\n${headers}\n${request.postData() ?? ""}`);
  });

  await enter(page, jwt);
  await page.getByRole("tab", { name: "Verify" }).click();
  await page.getByRole("textbox", { name: "Shared secret" }).fill(`secret-${marker}`);
  await page.getByRole("button", { name: "Verify signature" }).click();
  await expect(page.getByText("The signature does not match")).toBeVisible();

  const saved = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  for (const text of [...requests, saved, page.url()]) {
    expect(text).not.toContain(marker);
    expect(text).not.toContain(jwt);
  }

  await page.reload();
  await expect(token(page)).toContainText("Paste a token.");
});

test("remembers the time zone", async ({ page }) => {
  await enter(page, makeToken({ iat: 1_300_819_380 }));
  await page.getByRole("combobox", { name: "Time zone" }).click();
  await page.getByRole("option", { name: "UTC", exact: true }).click();
  await expect(result(page).getByText("22 Mar 2011, 18:43:00 UTC")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("combobox", { name: "Time zone" })).toHaveText("UTC");
});

test("fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(result(page).getByText("Not expired")).toBeVisible();
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await overflow()).toBe(0);

  await page.getByRole("tab", { name: "Verify" }).click();
  await page.getByRole("button", { name: "Verify signature" }).click();
  await expect(page.getByText("The signature matches")).toBeVisible();
  expect(await overflow()).toBe(0);
});
