import { CodeIcon, LockIcon, UserRoundXIcon, ZapIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { HomeSection } from "@/components/home/home-section";

const REASONS = [
  { key: "private", Icon: LockIcon },
  { key: "noAccount", Icon: UserRoundXIcon },
  { key: "openSource", Icon: CodeIcon },
  { key: "fast", Icon: ZapIcon },
] as const;

export function WhyDevKit() {
  const t = useTranslations("home");

  return (
    <HomeSection id="why" title={t("why")}>
      <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {REASONS.map(({ key, Icon }) => (
          <li key={key} className="flex flex-col gap-1.5">
            <Icon className="mb-1 size-5" aria-hidden="true" />
            <h3 className="font-medium">{t(key)}</h3>
            <p className="text-sm text-muted-foreground">{t(`${key}Text`)}</p>
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}
