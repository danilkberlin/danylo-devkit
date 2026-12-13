"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import {
  HASH_ALGORITHMS,
  type HashAlgorithm,
  type HmacKey,
  KEY_ENCODINGS,
  type KeyEncoding,
} from "@devkit/tools-security";

import { Field } from "@/components/tool/field";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const ENCODING_LABELS = { text: "keyText", hex: "keyHex", base64: "keyBase64" } as const;

interface HashOptionsProps {
  algorithms: readonly HashAlgorithm[];
  onAlgorithmsChange: (algorithms: HashAlgorithm[]) => void;
  hmac: boolean;
  onHmacChange: (hmac: boolean) => void;
  hmacKey: HmacKey;
  onHmacKeyChange: (key: HmacKey) => void;
}

/** Which hashes to calculate, and the key for HMAC. */
export function HashOptionsForm({
  algorithms,
  onAlgorithmsChange,
  hmac,
  onHmacChange,
  hmacKey,
  onHmacKeyChange,
}: HashOptionsProps) {
  const t = useTranslations("hashGenerator");
  const id = useId();

  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("algorithms")}</legend>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
          {HASH_ALGORITHMS.map((algorithm) => (
            <div key={algorithm} className="flex items-center gap-2">
              <input
                type="checkbox"
                id={`${id}-${algorithm}`}
                checked={algorithms.includes(algorithm)}
                onChange={(event) => {
                  const { checked } = event.target;
                  onAlgorithmsChange(
                    HASH_ALGORITHMS.filter((option) =>
                      option === algorithm ? checked : algorithms.includes(option),
                    ),
                  );
                }}
                className="size-4 rounded-sm accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              <Label htmlFor={`${id}-${algorithm}`}>{algorithm}</Label>
            </div>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-2">
        <Switch id={`${id}-hmac`} checked={hmac} onCheckedChange={onHmacChange} />
        <Label htmlFor={`${id}-hmac`}>{t("hmac")}</Label>
      </div>
      {hmac && (
        <>
          <Field label={t("key")} hint={t("keyPrivacy")}>
            {(ids) => (
              <Textarea
                {...ids}
                value={hmacKey.text}
                onChange={(event) => {
                  onHmacKeyChange({ ...hmacKey, text: event.target.value });
                }}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                className="max-h-32 min-h-10 font-mono wrap-anywhere"
              />
            )}
          </Field>
          <Field label={t("keyEncoding")}>
            {(ids) => (
              <Select
                value={hmacKey.encoding}
                onValueChange={(encoding) => {
                  onHmacKeyChange({ ...hmacKey, encoding: encoding as KeyEncoding });
                }}
              >
                <SelectTrigger {...ids} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KEY_ENCODINGS.map((encoding) => (
                    <SelectItem key={encoding} value={encoding}>
                      {t(ENCODING_LABELS[encoding])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
        </>
      )}
    </div>
  );
}
