"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "light", Icon: SunIcon },
  { value: "dark", Icon: MoonIcon },
  { value: "system", Icon: MonitorIcon },
] as const satisfies readonly { value: Theme; Icon: unknown }[];

/** Light / dark / system switch. */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("theme");
  const [theme, setTheme] = useTheme();

  return (
    <div
      role="group"
      aria-label={t("label")}
      className={cn("inline-flex items-center gap-0.5 rounded-lg border p-0.5", className)}
    >
      {OPTIONS.map(({ value, Icon }) => (
        <Button
          key={value}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t(value)}
          aria-pressed={theme === value}
          title={t(value)}
          onClick={() => {
            setTheme(value);
          }}
          className="text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
        >
          <Icon aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
}
