"use client";

import { useTranslations } from "next-intl";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LOCAL_TIME } from "@/lib/time-zone";

const TIME_ZONES = [LOCAL_TIME, "UTC", ...Intl.supportedValuesOf("timeZone")].filter(
  (zone, index, all) => all.indexOf(zone) === index,
);

/** Chooses `local` or the name of a time zone; `resolveTimeZone` gives the name of both. */
export function TimeZoneSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (timeZone: string) => void;
}) {
  const t = useTranslations("timeZone");

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={t("label")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {TIME_ZONES.map((zone) => (
          <SelectItem key={zone} value={zone}>
            {zone === LOCAL_TIME ? t("local") : zone}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
