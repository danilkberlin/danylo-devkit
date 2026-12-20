"use client";

import { useRef, useState } from "react";

import type { Result } from "@devkit/core";
import {
  type Jwt,
  type SecretEncoding,
  type Verification,
  verifySignature,
} from "@devkit/tools-security";

interface Inputs {
  jwt: Jwt;
  key: string;
  encoding: SecretEncoding;
}

/**
 * The key and the outcome of the signature check. It is separate from decoding on purpose:
 * an outcome counts only for exactly the token and the key that were checked.
 */
export function useVerification(jwt: Jwt | null) {
  const [key, setKey] = useState("");
  const [encoding, setEncoding] = useState<SecretEncoding>("text");
  const [last, setLast] = useState<{ inputs: Inputs; result: Result<Verification> } | null>(null);
  const runs = useRef(0);

  const isCurrent =
    last !== null &&
    last.inputs.jwt === jwt &&
    last.inputs.key === key &&
    last.inputs.encoding === encoding;

  const verify = () => {
    if (!jwt) return;
    const run = ++runs.current;
    void verifySignature(jwt, { text: key, encoding }).then((result) => {
      if (run === runs.current) setLast({ inputs: { jwt, key, encoding }, result });
    });
  };

  return {
    key,
    setKey,
    encoding,
    setEncoding,
    verify,
    /** `null` until the current token was checked with the current key. */
    result: isCurrent ? last.result : null,
  };
}
