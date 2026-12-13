import { buildTree, copyableValue, keyOf } from "@devkit/tools-json";

import { type JwtPart, TIME_CLAIMS } from "./decode";

export interface Claim {
  name: string;
  /** The exact value: text without quotes, or JSON. */
  text: string;
  /** Seconds since 1970, for claims that are times. */
  time?: number;
  /** What the claim means. Missing for claims that aren't standardized. */
  explanation?: string;
}

/** RFC 7519, OpenID Connect Core and RFC 8693/9068. */
const PAYLOAD: Readonly<Record<string, string>> = {
  iss: "Issuer: who created and signed the token.",
  sub: "Subject: who or what the token is about, often a user id.",
  aud: "Audience: who the token is for. Other recipients must reject it.",
  exp: "Expiration time: the token must not be accepted from then on.",
  nbf: "Not before: the token must not be accepted earlier.",
  iat: "Issued at: when the token was created.",
  jti: "JWT ID: unique id of the token. It can be used to reject a token that is used twice.",
  auth_time: "When the user logged in.",
  nonce: "Value from the login request. It connects the token to that request.",
  acr: "Authentication context: how strong the login was.",
  amr: "Authentication methods, such as a password or a one-time code.",
  azp: "Authorized party: the client that the token was issued to.",
  at_hash: "Hash of the access token that was issued together with this token.",
  c_hash: "Hash of the authorization code that was issued together with this token.",
  sid: "Session ID: the login session at the issuer.",
  scope: "Scopes: what the token allows, separated by spaces.",
  client_id: "The client that requested the token.",
  act: "Actor: who acts on behalf of the subject.",
  cnf: "Confirmation: the key that the sender must prove to have.",
  roles: "Roles of the subject.",
  groups: "Groups that the subject belongs to.",
  name: "Full name of the user.",
  given_name: "First name of the user.",
  family_name: "Last name of the user.",
  preferred_username: "Name that the user wants to be called. It is not a reliable id.",
  email: "Email address of the user.",
  email_verified: "Whether the issuer checked that the email address belongs to the user.",
  picture: "Address of a picture of the user.",
  locale: "Language and region of the user.",
  zoneinfo: "Time zone of the user.",
  updated_at: "When the user's data was last changed.",
};

/** RFC 7515 and RFC 7519. */
const HEADER: Readonly<Record<string, string>> = {
  alg: "Algorithm of the signature.",
  typ: "Type of the token, usually JWT.",
  cty: "Content type. “JWT” means that there is another token inside.",
  kid: "Key ID: which of the issuer's keys signed the token.",
  jku: "Address of the issuer's keys. Use it only if you trust the address.",
  jwk: "The public key itself. Never trust it without checking whose key it is.",
  x5u: "Address of the certificate. Use it only if you trust the address.",
  x5c: "The certificate with the public key, and its chain.",
  x5t: "SHA-1 fingerprint of the certificate.",
  "x5t#S256": "SHA-256 fingerprint of the certificate.",
  crit: "Extensions that the recipient must understand, or else reject the token.",
};

/** The fields of a token's part in their original order, with explanations. */
export function listClaims(part: JwtPart, kind: "header" | "payload"): Claim[] {
  const explanations = kind === "header" ? HEADER : PAYLOAD;
  const tree = buildTree(part.json);
  if (!tree) return [];

  const claims: Claim[] = [];
  for (let node = 1; node < tree.types.length; node = tree.nexts[node] ?? Infinity) {
    const name = keyOf(tree, node) ?? "";
    const text = copyableValue(tree, node);
    const claim: Claim = { name, text };
    if (Object.hasOwn(explanations, name)) claim.explanation = explanations[name];
    if (kind === "payload" && TIME_CLAIMS.includes(name) && tree.types[node] === "number") {
      claim.time = Number(text);
    }
    claims.push(claim);
  }
  return claims;
}
